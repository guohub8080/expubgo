/**
 * 草稿的写入编排（不碰界面状态，界面侧的 hook 给它一个上下文）。
 *
 * - 整篇更新：以接口返回的原始篇对象为底，盖上改过的信息 / 正文 / 封面。
 * - 重建：把编排稿里的每个位置解成写入用的篇对象，新建一条草稿，再删掉被取代的旧草稿。
 *   顺序永远是「先新建、后删除」：新建失败时旧草稿一根毫毛没动。
 * - 删除：整条草稿，不可撤销。
 *
 * 封面素材：编辑器建的草稿读出来的封面素材 id 是空串，写入前按封面地址补传一份；
 * 补传的结果有落盘缓存，缓存里的素材如果已经在后台被删，接口会报「素材无效」——
 * 那就作废缓存重传一次再试。
 */
import { isNil, isNotNil, isString } from 'es-toolkit/predicate'
import type { I_WechatApiAccount } from '@apps/WechatSettings/store/configStore'
import {
  WECHAT_INVALID_MEDIA_CODES,
  createDraft,
  deleteDraft,
  deletePermanentImage,
  ensureThumbMediaId,
  forgetCoverUpload,
  isWechatFailureCode,
  toDraftArticlePayload,
  updateDraftArticle,
  type I_DraftArticle,
  type I_DraftCover,
  type I_WechatApiFailure,
  type T_ApiCall,
  type T_DraftArticlePayload,
  type I_UploadedCover,
} from '@dev/wechatApi'
import type { I_ArticleEdit, T_DraftSlot } from '../store/useWechatDraftStore'

/** 写入需要的上下文：由页面级 hook 提供（取数、留快照、本地文章转换都由它接） */
export interface I_WriteContext {
  account: I_WechatApiAccount
  /** 取某条草稿带正文的篇（缓存里有就用，没有拉一次） */
  loadArticles: (mediaId: string) => Promise<T_ApiCall<I_DraftArticle[]>>
  /** 本地文章 → 写入用的篇对象 */
  buildLocalArticle: (props: { viewKey: string; uploaded: I_UploadedCover[] }) => Promise<T_ApiCall<T_DraftArticlePayload>>
  /** 写之前留快照：这些草稿的篇会被覆盖或整条删除 */
  snapshot: (mediaIds: string[]) => void
}

export interface I_RebuildResult {
  /** 新草稿的 id */
  mediaId: string
  /** 新草稿已建好、但没删掉的旧草稿及其原因（它们成了内容重复的草稿） */
  undeleted: Array<{ mediaId: string; hint: string }>
}

/** 篇在草稿里对不上了（列表与详情之间草稿被改过） */
const ARTICLE_MISSING: I_WechatApiFailure = { hint: '草稿里的篇对不上了，刷新一下再试', ips: [], raw: '' }

/** 这次写入里新传的封面素材没用上：删掉，缓存里也别留 */
async function releaseUploaded(props: { account: I_WechatApiAccount; uploaded: I_UploadedCover[] }): Promise<void> {
  for (const cover of props.uploaded) {
    forgetCoverUpload({ account: props.account, url: cover.url })
    await deletePermanentImage({ account: props.account, mediaId: cover.mediaId })
  }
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
  props.ctx.snapshot([props.mediaId])
  for (let attempt = 0; attempt < 2; attempt += 1) {
    const uploaded: I_UploadedCover[] = []
    const cover: I_DraftCover | undefined = isNil(props.edit.cover) ? undefined : { thumbMediaId: props.edit.cover.thumbMediaId, crops: props.edit.cover.crops }
    const payload = toDraftArticlePayload({
      article: props.article,
      fields: props.edit.fields,
      content: isNil(props.edit.content) ? undefined : props.edit.content.html,
      cover,
    })
    // 图文必须带封面素材：原稿没给（编辑器里建的草稿）就按封面地址补传一份
    if (props.article.articleType !== 'newspic' && !isString(payload.thumb_media_id)) {
      const thumb = await ensureThumbMediaId({ account, article: props.article, uploaded })
      if ('error' in thumb) {
        await releaseUploaded({ account, uploaded })
        return thumb
      }
      payload.thumb_media_id = thumb.value
    }
    const result = await updateDraftArticle({ account, mediaId: props.mediaId, index: props.index, article: payload })
    if ('value' in result) return result
    const isRetry = attempt === 0 && uploaded.length > 0 && isWechatFailureCode(result.error, WECHAT_INVALID_MEDIA_CODES)
    if (isRetry) {
      for (const cover2 of uploaded) forgetCoverUpload({ account, url: cover2.url })
      continue
    }
    await releaseUploaded({ account, uploaded })
    return result
  }
  return { error: { hint: '保存失败', ips: [], raw: '' } }
}

/** 重建的结果：成功 = 新草稿 id + 没删掉的旧草稿；失败 = 结构化原因 */
export async function rebuildPush(props: {
  ctx: I_WriteContext
  slots: T_DraftSlot[]
  /** 被取代的旧草稿：这次推送原来那条 + 整条并进来的其他草稿 */
  consumedMediaIds: string[]
}): Promise<T_ApiCall<I_RebuildResult>> {
  const { account } = props.ctx
  props.ctx.snapshot(props.consumedMediaIds)
  for (let attempt = 0; attempt < 2; attempt += 1) {
    const uploaded: I_UploadedCover[] = []
    // 1. 逐个位置解出写入用的篇对象
    const articles: T_DraftArticlePayload[] = []
    let failure: { error: I_WechatApiFailure } | null = null
    for (const slot of props.slots) {
      const one = await resolveSlot({ ctx: props.ctx, slot, uploaded })
      if ('error' in one) {
        failure = one
        break
      }
      articles.push(one.value)
    }
    if (isNotNil(failure)) {
      await releaseUploaded({ account, uploaded })
      return failure
    }
    // 2. 新建
    const created = await createDraft({ account, articles })
    if ('error' in created) {
      const isRetry = attempt === 0 && uploaded.length > 0 && isWechatFailureCode(created.error, WECHAT_INVALID_MEDIA_CODES)
      if (isRetry) {
        for (const cover of uploaded) forgetCoverUpload({ account, url: cover.url })
        continue
      }
      await releaseUploaded({ account, uploaded })
      return created
    }
    // 3. 删旧（新建已经成功，删失败只是留下重复草稿）
    const undeleted: I_RebuildResult['undeleted'] = []
    for (const mediaId of props.consumedMediaIds) {
      const removed = await deleteDraft({ account, mediaId })
      if ('error' in removed) undeleted.push({ mediaId, hint: removed.error.hint })
    }
    return { value: { mediaId: created.value, undeleted } }
  }
  return { error: { hint: '保存失败', ips: [], raw: '' } }
}

/** 一个编排位置 → 写入用的篇对象 */
async function resolveSlot(props: { ctx: I_WriteContext; slot: T_DraftSlot; uploaded: I_UploadedCover[] }): Promise<T_ApiCall<T_DraftArticlePayload>> {
  if (props.slot.source === 'local') return props.ctx.buildLocalArticle({ viewKey: props.slot.viewKey, uploaded: props.uploaded })
  const loaded = await props.ctx.loadArticles(props.slot.mediaId)
  if ('error' in loaded) return loaded
  const article = loaded.value[props.slot.index]
  if (isNil(article)) return { error: ARTICLE_MISSING }
  const payload = toDraftArticlePayload({ article })
  if (article.articleType !== 'newspic' && !isString(payload.thumb_media_id)) {
    const thumb = await ensureThumbMediaId({ account: props.ctx.account, article, uploaded: props.uploaded })
    if ('error' in thumb) return thumb
    payload.thumb_media_id = thumb.value
  }
  return { value: payload }
}

/** 删除整条草稿 */
export async function removeDraft(props: { ctx: I_WriteContext; mediaId: string }): Promise<T_ApiCall<true>> {
  props.ctx.snapshot([props.mediaId])
  return deleteDraft({ account: props.ctx.account, mediaId: props.mediaId })
}
