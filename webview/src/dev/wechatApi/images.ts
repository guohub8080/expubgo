/**
 * 封面图的三步：取字节 → 传成永久素材 → 算裁剪。
 *
 * 为什么必须传：图文的封面在写入接口里用「永久素材 id」指定；公众平台编辑器里建的草稿，
 * 读取接口返回的封面素材 id 是空串——想把它原样重建进新草稿，只能把封面图重新传一份。
 *
 * 为什么必须走桌面通道取图：图床按来源放行，带非微信来源只给 140×140 的占位图，带浏览器来源
 * 也不给跨域头；桌面通道发出的请求不带来源，拿到的是原图。
 *
 * 上传结果按「账号 + 图片地址」落盘缓存，同一张封面不在素材库里重复堆积。
 */
import { defaultTo } from 'es-toolkit/compat'
import { isNil, isNotNil, isPlainObject, isString } from 'es-toolkit/predicate'
import { fetchHttpBytesDesktop } from '@dev/desktop'
import type { I_WechatCover } from '@guohub8080/expub-tool/protocol'
import type { I_WechatApiAccount } from '@apps/WechatSettings/store/configStore'
import { callWechatApi, callWechatApiForm, type T_ApiCall } from './client'
import type { I_DraftArticle, I_DraftCrop } from './drafts'
import type { I_WechatApiFailure } from './errors'

/** 封面上传缓存的落盘键：账号 id → 图片地址 → 永久素材 id */
const COVER_UPLOAD_CACHE_KEY = 'wechat-draft.coverUploads'

type T_CoverUploadCache = Record<string, Record<string, string>>

/** 永久素材的图片格式（官方只收这几种）：内容类型 → 扩展名 */
const IMAGE_EXTENSIONS: Record<string, string> = {
  'image/jpeg': 'jpg',
  'image/jpg': 'jpg',
  'image/png': 'png',
  'image/gif': 'gif',
  'image/bmp': 'bmp',
}

/** 图文封面的两档比例（宽高比） */
const NEWS_COVER_RATIOS: Array<[string, number]> = [
  ['2.35_1', 2.35],
  ['1_1', 1],
]

function readCoverCache(): T_CoverUploadCache {
  try {
    const parsed: unknown = JSON.parse(defaultTo(localStorage.getItem(COVER_UPLOAD_CACHE_KEY), '{}'))
    return isPlainObject(parsed) ? (parsed as T_CoverUploadCache) : {}
  } catch {
    return {}
  }
}

function writeCoverCache(next: T_CoverUploadCache): void {
  try {
    localStorage.setItem(COVER_UPLOAD_CACHE_KEY, JSON.stringify(next))
  } catch {
    // 存不下就算了：下次重新传
  }
}

/** 图片地址规范化：图床的 http 地址升级成 https（桌面权限只放行 https） */
export function normalizeImageUrl(url: string): string {
  return url.replace(/^http:\/\//i, 'https://')
}

/** 按内容类型取扩展名；不在收件范围内的格式返回空串 */
export function imageExtensionOf(contentType: string): string {
  return defaultTo(IMAGE_EXTENSIONS[contentType.split(';')[0].trim().toLowerCase()], '')
}

/** 从图片地址取字节（走桌面通道，不带来源） */
export async function fetchImageBytes(props: { url: string }): Promise<T_ApiCall<{ data: Uint8Array; contentType: string }>> {
  let response: Awaited<ReturnType<typeof fetchHttpBytesDesktop>>
  try {
    response = await fetchHttpBytesDesktop(normalizeImageUrl(props.url))
  } catch (error) {
    return { error: { hint: '封面图取不回来，请检查网络', ips: [], raw: error instanceof Error ? error.message : String(error) } }
  }
  if (isNil(response) || response.data.byteLength === 0) return { error: { hint: '封面图取不回来', ips: [], raw: props.url } }
  return { value: { data: response.data, contentType: response.contentType } }
}

/** 把图片字节解码出宽高（算裁剪要用）；读不出来返回 null */
export async function readImageSize(props: { data: Uint8Array; contentType: string }): Promise<{ width: number; height: number } | null> {
  try {
    const blob = new Blob([props.data.buffer.slice(props.data.byteOffset, props.data.byteOffset + props.data.byteLength) as ArrayBuffer], { type: props.contentType })
    const bitmap = await createImageBitmap(blob)
    const size = { width: bitmap.width, height: bitmap.height }
    bitmap.close()
    return size
  } catch {
    return null
  }
}

/** 上传成永久素材，返回素材 id */
export function uploadPermanentImage(props: { account: I_WechatApiAccount; data: Uint8Array; contentType: string }): Promise<T_ApiCall<string>> {
  const extension = imageExtensionOf(props.contentType)
  if (extension === '') return Promise.resolve({ error: { hint: '图片格式不支持，请用 jpg / png / gif', ips: [], raw: props.contentType } })
  return callWechatApiForm({
    account: props.account,
    path: '/cgi-bin/material/add_material?type=image',
    file: { fieldName: 'media', fileName: `cover.${extension}`, contentType: props.contentType, data: props.data },
    normalize: (raw) => (isPlainObject(raw) && isString(raw.media_id) ? raw.media_id : ''),
  }).then((result): T_ApiCall<string> => ('error' in result ? result : result.value === '' ? { error: { hint: '封面传上去但没有返回素材 id', ips: [], raw: '' } } : result))
}

/** 删除永久素材（刚传的封面没用上时回收） */
export function deletePermanentImage(props: { account: I_WechatApiAccount; mediaId: string }): Promise<T_ApiCall<true>> {
  return callWechatApi({ account: props.account, path: '/cgi-bin/material/del_material', body: { media_id: props.mediaId }, normalize: () => true as const, isTreatMissingAsDone: true })
}

const uploadInflight = new Map<string, Promise<T_ApiCall<string>>>()

/** 按图片地址传一份永久封面：同账号同图并发共用一次上传，结果落盘缓存 */
function uploadCoverByUrl(props: { account: I_WechatApiAccount; url: string }): Promise<T_ApiCall<string>> {
  const imageUrl = normalizeImageUrl(props.url)
  const cacheKey = `${props.account.id}\n${imageUrl}`
  const cached = readCoverCache()[props.account.id]?.[imageUrl]
  if (isString(cached) && cached !== '') return Promise.resolve({ value: cached })
  const inflight = uploadInflight.get(cacheKey)
  if (isNotNil(inflight)) return inflight
  const request = fetchImageBytes({ url: imageUrl }).then(async (bytes): Promise<T_ApiCall<string>> => {
    if ('error' in bytes) return bytes
    return uploadPermanentImage({ account: props.account, data: bytes.value.data, contentType: bytes.value.contentType })
  }).then((result) => {
    if ('value' in result) {
      const next = readCoverCache()
      next[props.account.id] = { ...defaultTo(next[props.account.id], {}), [imageUrl]: result.value }
      writeCoverCache(next)
    }
    return result
  }).finally(() => { uploadInflight.delete(cacheKey) })
  uploadInflight.set(cacheKey, request)
  return request
}

/** 这篇没有封面可用 */
export const NO_COVER: I_WechatApiFailure = { hint: '这篇图文没有封面，微信要求图文必须带封面，先换一张封面再保存', ips: [], raw: '' }

/** 这次调用里新传上去的封面素材：写入没用上时按它回收 */
export interface I_UploadedCover {
  mediaId: string
  /** 封面图地址（缓存键） */
  url: string
}

/**
 * 这篇的封面素材 id：接口给了就用；给了空串（公众平台编辑器里建的草稿）就按封面地址传一份。
 * 这次调用里新传的素材会记进 uploaded，调用方写入失败时按它回收。
 */
export async function ensureThumbMediaId(props: {
  account: I_WechatApiAccount
  article: I_DraftArticle
  uploaded: I_UploadedCover[]
}): Promise<T_ApiCall<string>> {
  if (props.article.thumbMediaId !== '') return { value: props.article.thumbMediaId }
  if (props.article.thumbUrl === '') return { error: NO_COVER }
  const result = await uploadCoverByUrl({ account: props.account, url: props.article.thumbUrl })
  if ('error' in result) return result
  props.uploaded.push({ mediaId: result.value, url: props.article.thumbUrl })
  return result
}

/** 缓存的封面素材可能已在后台被删：作废缓存，下次重新传 */
export function forgetCoverUpload(props: { account: I_WechatApiAccount; url: string }): void {
  const next = readCoverCache()
  if (isNil(next[props.account.id])) return
  delete next[props.account.id][normalizeImageUrl(props.url)]
  writeCoverCache(next)
}

/** 裁剪框：左上角 (x1, y1)、右下角 (x2, y2)，0–1 相对原图 */
export interface I_CropBox {
  x1: string
  y1: string
  x2: string
  y2: string
}

/** 坐标收成最多六位小数的字符串（接口要字符串；官方自己会给 1e-06 这类计数法，这里不产生） */
function cropNumber(value: number): string {
  return String(Number(value.toFixed(6)))
}

/** 在 width × height 的图里居中裁出「宽高比 = ratio」的最大区域 */
export function centerCropOf(props: { width: number; height: number; ratio: number }): I_CropBox {
  const { width, height, ratio } = props
  if (width / height >= ratio) {
    const wFrac = (height * ratio) / width
    return { x1: cropNumber((1 - wFrac) / 2), y1: '0', x2: cropNumber((1 + wFrac) / 2), y2: '1' }
  }
  const hFrac = width / ratio / height
  return { x1: '0', y1: cropNumber((1 - hFrac) / 2), x2: '1', y2: cropNumber((1 + hFrac) / 2) }
}

/** 一张没有裁剪信息的新封面：两档都居中裁 */
export function centerCropsOfImage(props: { width: number; height: number }): I_DraftCrop[] {
  return NEWS_COVER_RATIOS.map(([ratio, value]) => ({ ratio, ...centerCropOf({ width: props.width, height: props.height, ratio: value }) }))
}

/** 本地文章的封面裁剪（有，且两档齐全）→ 接口的封面信息；没有裁剪信息返回 null（调用方改用居中裁） */
export function cropsFromLocalCover(cover: I_WechatCover): I_DraftCrop[] | null {
  const crops = cover.crops
  if (isNil(crops)) return null
  const toCrop = (ratio: string, box: readonly [number, number, number, number]): I_DraftCrop => ({ ratio, x1: cropNumber(box[0]), y1: cropNumber(box[1]), x2: cropNumber(box[2]), y2: cropNumber(box[3]) })
  return [toCrop('2.35_1', crops.picCrop_235_1), toCrop('1_1', crops.picCrop_1_1)]
}

/** 一张图的上传结果：素材 id + 原图宽高 */
export interface I_UploadedImage {
  mediaId: string
  width: number
  height: number
}

/** 用户挑的一张新封面：传成永久素材并算出居中裁剪 */
export async function uploadNewCover(props: { account: I_WechatApiAccount; data: Uint8Array; contentType: string }): Promise<T_ApiCall<I_UploadedImage>> {
  const size = await readImageSize({ data: props.data, contentType: props.contentType })
  if (isNil(size) || size.width === 0 || size.height === 0) return { error: { hint: '这张图读不出尺寸，换一张试试', ips: [], raw: '' } }
  const result = await uploadPermanentImage({ account: props.account, data: props.data, contentType: props.contentType })
  if ('error' in result) return result
  return { value: { mediaId: result.value, ...size } }
}
