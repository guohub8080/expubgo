/**
 * 草稿箱接口（官方 draft 族，出处见工具库 devDocs/WECHAT_API.md 第 3 节）。
 * 列表每页最多 20 条且默认带全文正文（单篇正文可达 200KB），所以列表按「不带正文」拉，
 * 点开某篇再用详情接口取正文。官方字段是下划线命名，这里整理成页面用的驼峰形状。
 */
import { isArray } from 'es-toolkit/compat'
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
}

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
