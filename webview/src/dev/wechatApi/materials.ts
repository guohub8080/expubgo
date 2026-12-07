/**
 * 永久素材库接口（官方 material 族，出处见工具库 devDocs/WECHAT_API.md 第 3 节）。
 *
 * 素材库不是只能上传：永久素材能按类型分页列出（每页最多 20 条，最新在前），包含在公众平台后台
 * 「素材管理」里建的。能列的只有永久素材——正文图（media/uploadimg）不进素材库、列不出来；
 * 临时素材（media/upload）三天有效，也列不出来。
 *
 * 图片地址只在微信自家域名内可用（别处引用会被换成占位图），所以显示它的请求不能带来源。
 */
import { defaultTo, isArray } from 'es-toolkit/compat'
import { isNil, isNumber, isPlainObject, isString } from 'es-toolkit/predicate'
import type { I_WechatApiAccount } from '@apps/WechatSettings/store/configStore'
import { callWechatApi, callWechatApiForm, type T_ApiCall } from './client'

/** 列表接口单页上限（官方规定 1–20） */
export const WECHAT_MATERIAL_PAGE_SIZE = 20

export type T_MaterialType = 'image' | 'voice' | 'video' | 'news'

export const WECHAT_MATERIAL_TYPES: T_MaterialType[] = ['image', 'voice', 'video', 'news']

/** 素材库里的一条 */
export interface I_MaterialItem {
  mediaId: string
  /** 上传时的文件名（图片、语音、视频有；图文素材没有） */
  name: string
  /** 素材地址（图片有；视频上传后接口不给） */
  url: string
  /** 更新时间（Unix 秒） */
  updateTime: number
  /** 图文素材里各篇的标题 */
  newsTitles: string[]
  /** 图文素材首篇的封面地址（卡片缩略用） */
  thumbUrl: string
}

export interface I_MaterialListPage {
  totalCount: number
  itemCount: number
  items: I_MaterialItem[]
}

/** 各类素材的数量 */
export interface I_MaterialCount {
  image: number
  voice: number
  video: number
  news: number
}

const asString = (value: unknown): string => (isString(value) ? value : '')

function normalizeList(raw: unknown): I_MaterialListPage {
  const items = isPlainObject(raw) && isArray(raw.item) ? raw.item : []
  const parsed = items
    .filter(isPlainObject)
    .filter((item) => asString(item.media_id) !== '')
    .map((item): I_MaterialItem => {
      const newsItems = isPlainObject(item.content) && isArray(item.content.news_item) ? item.content.news_item : []
      return {
        mediaId: asString(item.media_id),
        name: asString(item.name),
        url: asString(item.url),
        updateTime: isNumber(item.update_time) ? item.update_time : 0,
        newsTitles: newsItems.filter(isPlainObject).map((news) => asString(news.title)).filter((title) => title !== ''),
        thumbUrl: isPlainObject(newsItems[0]) ? asString(newsItems[0].thumb_url) : '',
      }
    })
  return {
    totalCount: isPlainObject(raw) && isNumber(raw.total_count) ? raw.total_count : parsed.length,
    itemCount: parsed.length,
    items: parsed,
  }
}

function normalizeCount(raw: unknown): I_MaterialCount {
  const countOf = (key: string): number => (isPlainObject(raw) && isNumber(raw[key]) ? raw[key] : 0)
  return { image: countOf('image_count'), voice: countOf('voice_count'), video: countOf('video_count'), news: countOf('news_count') }
}

/** 素材列表（最新在前）：某一类从第 offset 条起取一页 */
export function fetchMaterialList(props: { account: I_WechatApiAccount; type: T_MaterialType; offset: number }): Promise<T_ApiCall<I_MaterialListPage>> {
  return callWechatApi({
    account: props.account,
    path: '/cgi-bin/material/batchget_material',
    body: { type: props.type, offset: props.offset, count: WECHAT_MATERIAL_PAGE_SIZE },
    normalize: normalizeList,
  })
}

/** 各类素材的数量（官方标注 GET、无请求体） */
export function fetchMaterialCount(props: { account: I_WechatApiAccount }): Promise<T_ApiCall<I_MaterialCount>> {
  return callWechatApi({ account: props.account, path: '/cgi-bin/material/get_materialcount', body: {}, method: 'GET', normalize: normalizeCount })
}

/** 上传成功：素材 id 与地址（视频没有地址） */
export interface I_MaterialUploadResult {
  mediaId: string
  url: string
}

/** 新增永久素材（表单上传）。视频要多带一个 description 表单字段 */
export function uploadMaterial(props: {
  account: I_WechatApiAccount
  type: T_MaterialType
  fileName: string
  contentType: string
  data: Uint8Array
  fields?: Record<string, string>
}): Promise<T_ApiCall<I_MaterialUploadResult>> {
  return callWechatApiForm({
    account: props.account,
    path: `/cgi-bin/material/add_material?type=${props.type}`,
    file: { fieldName: 'media', fileName: props.fileName, contentType: props.contentType, data: props.data, fields: props.fields },
    normalize: (raw) => ({ mediaId: isPlainObject(raw) ? asString(raw.media_id) : '', url: isPlainObject(raw) ? asString(raw.url) : '' }),
  }).then((result): T_ApiCall<I_MaterialUploadResult> => ('error' in result ? result : result.value.mediaId === '' ? { error: { hint: '素材传上去但没有返回素材 id', ips: [], raw: '' } } : result))
}

/** 删除永久素材（不可撤销）。素材已经不在了也当成功：调用方要的结果就是它不存在 */
export function deleteMaterial(props: { account: I_WechatApiAccount; mediaId: string }): Promise<T_ApiCall<true>> {
  return callWechatApi({ account: props.account, path: '/cgi-bin/material/del_material', body: { media_id: props.mediaId }, normalize: () => true as const, isTreatMissingAsDone: true })
}

// ────── 上传前的本地判断 ──────

/** 能从素材库页上传的三类（图文素材另有草稿箱接口，不从这里传） */
export type T_UploadableMaterialType = Exclude<T_MaterialType, 'news'>

/** 一类素材的官方上传限制 */
interface I_MaterialUploadRule {
  maxBytes: number
  /** 认哪些内容类型（同一个格式各家浏览器写法不一） */
  contentTypes: string[]
  /** 文件没有内容类型时按扩展名认 */
  extensions: string[]
  limit: string
}

export const MATERIAL_UPLOAD_RULES: Record<T_UploadableMaterialType, I_MaterialUploadRule> = {
  image: { maxBytes: 10 * 1024 * 1024, contentTypes: ['image/bmp', 'image/png', 'image/jpeg', 'image/jpg', 'image/gif'], extensions: ['bmp', 'png', 'jpg', 'jpeg', 'gif'], limit: 'bmp / png / jpg / gif，10M 以内' },
  voice: { maxBytes: 2 * 1024 * 1024, contentTypes: ['audio/mpeg', 'audio/mp3', 'audio/x-ms-wma', 'audio/wav', 'audio/x-wav', 'audio/wave', 'audio/vnd.wave', 'audio/amr'], extensions: ['mp3', 'wma', 'wav', 'amr'], limit: 'mp3 / wma / wav / amr，2M 以内、不超过 60 秒' },
  video: { maxBytes: 10 * 1024 * 1024, contentTypes: ['video/mp4'], extensions: ['mp4'], limit: 'mp4，10M 以内' },
}

/** 语音各格式送出去的内容类型（扩展名 → 内容类型；mp3 浏览器会给 audio/mpeg，这里兜住没给的情况） */
const VOICE_EXTENSION_TYPES: Record<string, string> = { mp3: 'audio/mpeg', wma: 'audio/x-ms-wma', wav: 'audio/wav', amr: 'audio/amr' }

/** 一个待上传文件的判断结果 */
export interface I_MaterialUploadPlan {
  type: T_UploadableMaterialType
  /** 送出去的内容类型 */
  contentType: string
  /** 随文件一起提交的表单字段（视频要带简介） */
  fields?: Record<string, string>
}

/** 这个文件属于哪一类、按哪种内容类型送；哪类都不是返回 null */
function matchUploadRule(props: { contentType: string; extension: string }): { type: T_UploadableMaterialType; contentType: string } | null {
  const types = Object.keys(MATERIAL_UPLOAD_RULES) as T_UploadableMaterialType[]
  for (const type of types) {
    const rule = MATERIAL_UPLOAD_RULES[type]
    if (rule.contentTypes.includes(props.contentType)) return { type, contentType: props.contentType === 'audio/mp3' ? 'audio/mpeg' : props.contentType }
    if (props.contentType !== '' || !rule.extensions.includes(props.extension)) continue
    if (type === 'image') return { type, contentType: `image/${props.extension === 'jpg' ? 'jpeg' : props.extension}` }
    if (type === 'voice') return { type, contentType: defaultTo(VOICE_EXTENSION_TYPES[props.extension], 'audio/mpeg') }
    return { type, contentType: 'video/mp4' }
  }
  return null
}

/** 这个文件能不能传、传成哪一类：按内容类型判断，没有内容类型时按扩展名；不合规给一句原因 */
export function resolveMaterialUpload(props: { name: string; contentType: string; size: number }): { value: I_MaterialUploadPlan } | { error: string } {
  const matched = matchUploadRule({
    contentType: props.contentType.split(';')[0].trim().toLowerCase(),
    extension: defaultTo(props.name.split('.').pop(), '').toLowerCase(),
  })
  if (isNil(matched)) return { error: '不支持的文件类型（这里能传图片、语音、视频）' }
  if (props.size > MATERIAL_UPLOAD_RULES[matched.type].maxBytes) return { error: `超过大小限制（${MATERIAL_UPLOAD_RULES[matched.type].limit}）` }
  // 视频必须带简介：标题用文件名
  const fields = matched.type === 'video' ? { description: JSON.stringify({ title: props.name.replace(/\.[^.]*$/, ''), introduction: '' }) } : undefined
  return { value: { type: matched.type, contentType: matched.contentType, fields } }
}
