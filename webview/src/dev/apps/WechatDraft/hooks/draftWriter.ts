/**
 * 草稿的写入编排（不碰界面状态，界面侧的 hook 给它一个上下文）。
 *
 * - 整篇更新：以接口返回的原始篇对象为底，盖上改过的信息 / 正文 / 封面。
 * - 重建：把编排稿里的每个位置解成写入用的篇对象，新建一条草稿，再删掉被取代的旧草稿。
 *   移出的篇各新建一条单篇草稿。顺序永远是「先新建、后删除」：新建失败时旧草稿一根毫毛没动；
 *   新建到一半失败，就把这一次新建出来的全删掉，旧草稿照旧不动，直接重试即可。
 * - 删除：整条草稿，不可撤销。
 *
 * 封面只认素材库的素材 id：草稿里已有的篇沿用读出来的 id；换封面、给本地文章配封面，
 * 用的都是「配置封面图」弹窗里从素材库选出来的那条素材。这里不传图，所以也没有补传与回收。
 * 真碰上没有封面素材的图文（微信要求图文必须带封面），在动微信之前就拦下。
 */
import { isNil, isNotNil, isString } from 'es-toolkit/predicate'
import type { I_WechatApiAccount } from '@apps/WechatSettings/store/configStore'
import {
  NO_COVER,
  createDraft,
  deleteDraft,
  toDraftArticlePayload,
  toDraftCoverInfo,
  updateDraftArticle,
  type I_DraftArticle,
  type I_WechatApiFailure,
  type T_ApiCall,
  type T_DraftArticlePayload,
} from '@dev/wechatApi'
import type { I_ArticleEdit, I_SlotCover, T_DraftSlot } from '../store/useWechatDraftStore'

/** 写入需要的上下文：由页面级 hook 提供（取数、留快照、本地文章转换都由它接） */
export interface I_WriteContext {
  account: I_WechatApiAccount
  /** 取某条草稿带正文的篇（缓存里有就用，没有拉一次） */
  loadArticles: (mediaId: string) => Promise<T_ApiCall<I_DraftArticle[]>>
  /** 本地文章 → 写入用的篇对象；封面是从素材库选的那条素材（带两档裁剪） */
  buildLocalArticle: (props: { viewKey: string; cover?: I_SlotCover }) => Promise<T_ApiCall<T_DraftArticlePayload>>
  /** 写之前留快照：这些草稿的篇会被覆盖或整条删除 */
  snapshot: (mediaIds: string[]) => void
}

export interface I_RebuildResult {
  /** 新草稿的 id */
  mediaId: string
  /** 移出的篇各自新建出来的草稿 id，顺序与移出的篇一致 */
  movedOutMediaIds: string[]
  /** 新草稿已建好、但没删掉的旧草稿及其原因（它们成了内容重复的草稿） */
  undeleted: Array<{ mediaId: string; hint: string }>
}

/** 篇在草稿里对不上了（列表与详情之间草稿被改过） */
const ARTICLE_MISSING: I_WechatApiFailure = { hint: '草稿里的篇对不上了，刷新一下再试', ips: [], raw: '' }

/** 图文的封面落定了没有：素材 id 是非空的字符串才算（空串等于没有封面） */
function isCoverSettled(payload: T_DraftArticlePayload): boolean {
  return isString(payload.thumb_media_id) && payload.thumb_media_id !== ''
}

/** 整篇更新：标题与正文必填，整篇覆盖 */
export async function writeArticle(props: {
  ctx: I_WriteContext
  mediaId: string
  index: number
  article: I_DraftArticle
  edit: I_ArticleEdit
}): Promise<T_ApiCall<true>> {
  const { account } = props.ctx
  const pending = props.edit.cover
  const payload = toDraftArticlePayload({
    article: props.article,
    fields: props.edit.fields,
    content: isNil(props.edit.content) ? undefined : props.edit.content.html,
    cover: isNil(pending) ? undefined : { thumbMediaId: pending.thumbMediaId, crops: pending.crops },
  })
  // 只改了裁剪（没换封面）：封面素材沿用原稿，把新坐标盖上去
  if (isNil(pending) && isNotNil(props.edit.coverCrops) && props.article.articleType !== 'newspic') {
    payload.cover_info = toDraftCoverInfo(props.edit.coverCrops)
  }
  // 图文必须带封面素材：换了封面用新选的素材 id，没换就只能是原稿自己的
  if (props.article.articleType !== 'newspic' && !isCoverSettled(payload)) return { error: NO_COVER }
  props.ctx.snapshot([props.mediaId])
  return updateDraftArticle({ account, mediaId: props.mediaId, index: props.index, article: payload })
}

/** 重建的结果：成功 = 新草稿 id + 没删掉的旧草稿；失败 = 结构化原因 */
export async function rebuildPush(props: {
  ctx: I_WriteContext
  slots: T_DraftSlot[]
  /** 移出的篇：同步后每一篇单独成为一条草稿 */
  movedOut: T_DraftSlot[]
  /** 被取代的旧草稿：这次推送原来那条 + 整条并进来的其他草稿 */
  consumedMediaIds: string[]
}): Promise<T_ApiCall<I_RebuildResult>> {
  const { account } = props.ctx
  // 1. 逐个位置解出写入用的篇对象（移出的篇也在这里解；有一个解不出来就不动微信）
  const articles: T_DraftArticlePayload[] = []
  for (const slot of props.slots) {
    const one = await resolveSlot({ ctx: props.ctx, slot })
    if ('error' in one) return one
    articles.push(one.value)
  }
  const movedOutArticles: T_DraftArticlePayload[] = []
  for (const slot of props.movedOut) {
    const one = await resolveSlot({ ctx: props.ctx, slot })
    if ('error' in one) return one
    movedOutArticles.push(one.value)
  }
  // 2. 留快照、新建：先建这条，再给移出的篇逐篇建。
  //    旧草稿删掉之前必须全部建好——移出的篇此刻只在旧草稿里，建不出来就删旧草稿，这一篇就丢了
  props.ctx.snapshot(props.consumedMediaIds)
  const createdMediaIds: string[] = []
  const created = await createDraft({ account, articles })
  if ('error' in created) return created
  createdMediaIds.push(created.value)
  for (const article of movedOutArticles) {
    const one = await createDraft({ account, articles: [article] })
    if ('error' in one) {
      const isRolledBack = await discardCreated({ account, mediaIds: createdMediaIds })
      return { error: isRolledBack ? one.error : { ...one.error, hint: `${one.error.hint}（刚新建的草稿没删掉，草稿箱里会多出重复的）` } }
    }
    createdMediaIds.push(one.value)
  }
  // 3. 删旧（新建已经成功，删失败只是留下重复草稿）
  const undeleted: I_RebuildResult['undeleted'] = []
  for (const mediaId of props.consumedMediaIds) {
    const removed = await deleteDraft({ account, mediaId })
    if ('error' in removed) undeleted.push({ mediaId, hint: removed.error.hint })
  }
  return { value: { mediaId: created.value, movedOutMediaIds: createdMediaIds.slice(1), undeleted } }
}

/** 新建到一半失败：把这一次新建出来的草稿删掉，旧草稿不动。删干净了返回 true */
async function discardCreated(props: { account: I_WechatApiAccount; mediaIds: string[] }): Promise<boolean> {
  for (const mediaId of props.mediaIds) {
    const removed = await deleteDraft({ account: props.account, mediaId })
    if ('error' in removed) return false
  }
  return true
}

/** 一个编排位置 → 写入用的篇对象 */
async function resolveSlot(props: { ctx: I_WriteContext; slot: T_DraftSlot }): Promise<T_ApiCall<T_DraftArticlePayload>> {
  if (props.slot.source === 'local') return props.ctx.buildLocalArticle({ viewKey: props.slot.viewKey, cover: props.slot.cover })
  const loaded = await props.ctx.loadArticles(props.slot.mediaId)
  if ('error' in loaded) return loaded
  const article = loaded.value[props.slot.index]
  if (isNil(article)) return { error: ARTICLE_MISSING }
  // 草稿里已有的篇原样带走，封面素材 id 也是它自己的
  const payload = toDraftArticlePayload({ article })
  if (article.articleType !== 'newspic' && !isCoverSettled(payload)) return { error: NO_COVER }
  return { value: payload }
}

/** 删除整条草稿 */
export async function removeDraft(props: { ctx: I_WriteContext; mediaId: string }): Promise<T_ApiCall<true>> {
  props.ctx.snapshot([props.mediaId])
  return deleteDraft({ account: props.ctx.account, mediaId: props.mediaId })
}
