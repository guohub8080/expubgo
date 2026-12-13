/**
 * 草稿箱接口（官方 draft 族，出处见工具库 devDocs/WECHAT_API.md 第 3 节）。
 * 列表每页最多 20 条且默认带全文正文（单篇正文可达 200KB），所以列表按「不带正文」拉，
 * 点开某篇再用详情接口取正文。官方字段是下划线命名，这里整理成页面用的驼峰形状。
 *
 * 一条草稿就是一次推送的单位：里面的篇按顺序发出去，第 1 篇是头条、其余是次条。
 * 写入只有三种粒度——整条新建（draft/add）、按篇整篇覆盖（draft/update）、整条删除（draft/delete）；
 * 加一篇、删一篇、换顺序都没有直接接口，只能新建一条再把旧的删掉（草稿 id 会变）。
 */
import { has, isArray, pick } from 'es-toolkit/compat'
import { isNotNil, isNumber, isPlainObject, isString } from 'es-toolkit/predicate'
import type { I_WechatApiAccount } from '@apps/WechatSettings/store/configStore'
import { callWechatApi, type T_ApiCall } from './client'

/** 列表接口单页上限（官方规定 1–20） */
export const WECHAT_DRAFT_PAGE_SIZE = 20

/** 封面的一档裁剪（坐标 0–1，相对封面原图左上角） */
export interface I_DraftCrop {
  ratio: string
  x1: string
  y1: string
  x2: string
  y2: string
}

/** 草稿里的一篇文章（图文消息或图片消息）。列表结果里 content 为空串，详情结果里才有正文 */
export interface I_DraftArticle {
  /** news = 图文消息，newspic = 图片消息 */
  articleType: string
  title: string
  author: string
  digest: string
  /** 正文：图文消息是富文本 HTML，图片消息是纯文本（换行分隔）；列表结果里为空串 */
  content: string
  /** 点「阅读原文」去的地址 */
  contentSourceUrl: string
  /** 封面的永久素材 id——就是素材库「图片」里那条素材的 id（真账号实测：编辑器里建的草稿也带）；图文必须有 */
  thumbMediaId: string
  /** 封面图地址（官方文档未列，接口实际返回） */
  thumbUrl: string
  isShowCoverPic: boolean
  needOpenComment: boolean
  onlyFansCanComment: boolean
  /** 草稿的临时链接（有时效） */
  tempUrl: string
  /** 图片消息的图片素材 id 列表（首张即封面） */
  imageMediaIds: string[]
  crops: I_DraftCrop[]
  /** 接口返回的这一篇的原始对象：写入时以它为底，界面不认识的字段原样带回去不丢 */
  raw: Record<string, unknown>
}

/** 界面上可改的篇信息（正文与封面另算） */
export interface I_DraftArticleFields {
  title: string
  author: string
  digest: string
  contentSourceUrl: string
  needOpenComment: boolean
  onlyFansCanComment: boolean
}

/** 待写入的封面：永久素材 id + 两档裁剪 */
export interface I_DraftCover {
  thumbMediaId: string
  crops: I_DraftCrop[]
}

/** 待写入的一篇（写入接口的请求体形状） */
export type T_DraftArticlePayload = Record<string, unknown>

/** 列表里的一条草稿（一个草稿可含多篇图文） */
export interface I_DraftSummary {
  mediaId: string
  /** 更新时间（Unix 秒） */
  updateTime: number
  articles: I_DraftArticle[]
}

export interface I_DraftListPage {
  totalCount: number
  itemCount: number
  items: I_DraftSummary[]
}

export interface I_DraftDetail {
  articles: I_DraftArticle[]
}

const asString = (value: unknown): string => (isString(value) ? value : '')

function parseArticles(value: unknown): I_DraftArticle[] {
  if (!isArray(value)) return []
  return value
    .filter(isPlainObject)
    .map((raw): I_DraftArticle => {
      const imageList = isPlainObject(raw.image_info) && isArray(raw.image_info.image_list) ? raw.image_info.image_list : []
      const cropSource = isPlainObject(raw.cover_info) ? raw.cover_info.crop_percent_list : []
      // 类型缺省即图文消息
      const articleType = asString(raw.article_type)
      return {
        articleType: articleType === '' ? 'news' : articleType,
        title: asString(raw.title),
        author: asString(raw.author),
        digest: asString(raw.digest),
        content: asString(raw.content),
        contentSourceUrl: asString(raw.content_source_url),
        thumbMediaId: asString(raw.thumb_media_id),
        thumbUrl: asString(raw.thumb_url),
        isShowCoverPic: raw.show_cover_pic === 1,
        needOpenComment: raw.need_open_comment === 1,
        onlyFansCanComment: raw.only_fans_can_comment === 1,
        tempUrl: asString(raw.url),
        imageMediaIds: imageList.filter(isPlainObject).map((image) => asString(image.image_media_id)).filter((id) => id !== ''),
        crops: isArray(cropSource)
          ? cropSource.filter(isPlainObject).map((crop) => ({ ratio: asString(crop.ratio), x1: asString(crop.x1), y1: asString(crop.y1), x2: asString(crop.x2), y2: asString(crop.y2) }))
          : [],
        raw,
      }
    })
}

function parseSummary(raw: unknown): I_DraftSummary | null {
  if (!isPlainObject(raw) || asString(raw.media_id) === '') return null
  return {
    mediaId: asString(raw.media_id),
    updateTime: isNumber(raw.update_time) ? raw.update_time : 0,
    articles: isPlainObject(raw.content) ? parseArticles(raw.content.news_item) : [],
  }
}

function normalizeList(raw: unknown): I_DraftListPage {
  const items = isPlainObject(raw) && isArray(raw.item) ? raw.item.map(parseSummary).filter(isNotNil) : []
  return {
    totalCount: isPlainObject(raw) && isNumber(raw.total_count) ? raw.total_count : items.length,
    itemCount: items.length,
    items,
  }
}

function normalizeDetail(raw: unknown): I_DraftDetail {
  return { articles: isPlainObject(raw) ? parseArticles(raw.news_item) : [] }
}

/** 草稿总数（官方标注 GET、无请求体；返回 { total_count }） */
export function fetchDraftCount(props: { account: I_WechatApiAccount }): Promise<T_ApiCall<number>> {
  return callWechatApi({
    account: props.account,
    path: '/cgi-bin/draft/count',
    body: {},
    method: 'GET',
    normalize: (raw) => (isPlainObject(raw) && isNumber(raw.total_count) ? raw.total_count : 0),
  })
}

/** 草稿列表（最新在前）：从第 offset 条起取一页，不带正文 */
export function fetchDraftList(props: { account: I_WechatApiAccount; offset: number }): Promise<T_ApiCall<I_DraftListPage>> {
  return callWechatApi({
    account: props.account,
    path: '/cgi-bin/draft/batchget',
    body: { offset: props.offset, count: WECHAT_DRAFT_PAGE_SIZE, no_content: 1 },
    normalize: normalizeList,
  })
}

/** 草稿详情：带正文 */
export function fetchDraftDetail(props: { account: I_WechatApiAccount; mediaId: string }): Promise<T_ApiCall<I_DraftDetail>> {
  return callWechatApi({ account: props.account, path: '/cgi-bin/draft/get', body: { media_id: props.mediaId }, normalize: normalizeDetail })
}

// ────── 写入 ──────

/** 写入接口认的篇字段。读取结果里的 url / show_cover_pic / thumb_url 是只读的，不回传 */
const WRITABLE_ARTICLE_KEYS = [
  'article_type',
  'title',
  'author',
  'digest',
  'content',
  'content_source_url',
  'thumb_media_id',
  'need_open_comment',
  'only_fans_can_comment',
  'image_info',
  'cover_info',
  'product_info',
] as const

/** 篇信息字段 → 官方字段名；留言两个开关在接口里是 0 / 1 */
const FIELD_WRITERS: Record<keyof I_DraftArticleFields, (value: string | boolean) => [string, string | number]> = {
  title: (value) => ['title', String(value)],
  author: (value) => ['author', String(value)],
  digest: (value) => ['digest', String(value)],
  contentSourceUrl: (value) => ['content_source_url', String(value)],
  needOpenComment: (value) => ['need_open_comment', value ? 1 : 0],
  onlyFansCanComment: (value) => ['only_fans_can_comment', value ? 1 : 0],
}

/** 两档裁剪 → 官方封面信息（图文消息只认 2.35:1 与 1:1 两档）；换封面与「只改裁剪」都走这一份 */
export function toDraftCoverInfo(crops: I_DraftCrop[]): Record<string, unknown> {
  return {
    crop_percent_list: crops.map((crop) => ({ ratio: crop.ratio, x1: crop.x1, y1: crop.y1, x2: crop.x2, y2: crop.y2 })),
  }
}

/**
 * 造写入用的篇对象：以接口返回的原始对象为底（没被界面认识的字段原样保留），
 * 盖上改过的篇信息、正文、封面。封面的素材 id 为空时这个字段整个不带（更新接口里它可缺省）。
 * 换了封面就按新封面算：裁过就写新坐标，没裁过就不带裁剪信息——原稿里旧封面的坐标不能留到新封面上。
 */
export function toDraftArticlePayload(props: {
  article: I_DraftArticle
  fields?: Partial<I_DraftArticleFields>
  content?: string
  cover?: I_DraftCover
}): T_DraftArticlePayload {
  const payload: Record<string, unknown> = pick(props.article.raw, WRITABLE_ARTICLE_KEYS)
  if (payload.thumb_media_id === '') delete payload.thumb_media_id
  if (isNotNil(props.fields)) {
    for (const key of Object.keys(FIELD_WRITERS) as Array<keyof I_DraftArticleFields>) {
      if (!has(props.fields, key)) continue
      const [name, value] = FIELD_WRITERS[key](props.fields[key])
      payload[name] = value
    }
  }
  if (isNotNil(props.content)) payload.content = props.content
  if (isNotNil(props.cover)) {
    payload.thumb_media_id = props.cover.thumbMediaId
    if (props.cover.crops.length === 0) delete payload.cover_info
    else payload.cover_info = toDraftCoverInfo(props.cover.crops)
  }
  return payload
}

/** 整篇更新：mediaId + 第几篇（头条为 0），整篇覆盖（标题与正文必填） */
export function updateDraftArticle(props: {
  account: I_WechatApiAccount
  mediaId: string
  index: number
  article: T_DraftArticlePayload
}): Promise<T_ApiCall<true>> {
  return callWechatApi({
    account: props.account,
    path: '/cgi-bin/draft/update',
    body: { media_id: props.mediaId, index: props.index, articles: props.article },
    normalize: () => true as const,
  })
}

/** 新建草稿：篇按发送顺序给，第 1 篇是头条。成功返回新草稿的 id */
export function createDraft(props: { account: I_WechatApiAccount; articles: T_DraftArticlePayload[] }): Promise<T_ApiCall<string>> {
  return callWechatApi({
    account: props.account,
    path: '/cgi-bin/draft/add',
    body: { articles: props.articles },
    normalize: (raw) => (isPlainObject(raw) ? asString(raw.media_id) : ''),
  }).then((result): T_ApiCall<string> => ('error' in result ? result : result.value === '' ? { error: { hint: '新建草稿没有返回草稿 id', ips: [], raw: '' } } : result))
}

/** 删除草稿（不可撤销）。草稿已经不在了（40007）也当成功：调用方要的结果就是它不存在 */
export function deleteDraft(props: { account: I_WechatApiAccount; mediaId: string }): Promise<T_ApiCall<true>> {
  return callWechatApi({
    account: props.account,
    path: '/cgi-bin/draft/delete',
    body: { media_id: props.mediaId },
    normalize: () => true as const,
    isTreatMissingAsDone: true,
  })
}
