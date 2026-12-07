/**
 * 封面制作里一格的图：预览与拼图共用同一份字节。
 * 本地文件走临时地址；微信图（图链、素材库里的图）在桌面版经 Rust 侧取回字节、也做成临时地址——图床不给跨域许可，
 * 直接拿它的地址当图片源，画布会被污染、取不出像素。浏览器里没有取字节的通道：微信图只能预览、拼不进成品。
 */
import { isNil, isNotNil } from 'es-toolkit/predicate'
import { fetchHttpBytesDesktop } from '@dev/desktop'

/** 一格的图源 */
export type T_SlotSource = { kind: 'file'; file: File } | { kind: 'remote'; url: string }

/** 载入后的一格 */
export interface I_SlotImage {
  /** 预览与取样共用的地址 */
  url: string
  element: HTMLImageElement
  width: number
  height: number
  /** 取得到像素、能拼进成品。取得到的都落在临时地址上（换图、离开页面时要回收） */
  isReadable: boolean
}

/** 微信图链校验：仅 mmbiz.qpic.cn（含子域） */
export function isMmbizUrl(url: string): boolean {
  try {
    const { hostname } = new URL(url)
    return hostname === 'mmbiz.qpic.cn' || hostname.endsWith('.mmbiz.qpic.cn')
  } catch {
    return false
  }
}

/** 回收一格的临时地址；只有取得到像素的那种才落在临时地址上 */
export function releaseSlotImage(image: I_SlotImage | null): void {
  if (isNotNil(image) && image.isReadable) URL.revokeObjectURL(image.url)
}

/** 等一张图解码完；打不开（格式不支持、地址失效）或没有像素尺寸都算失败 */
function decodeImage(props: { url: string }): Promise<HTMLImageElement> {
  return new Promise((resolve, reject) => {
    const img = new Image()
    // 微信图床的图不带来源才给真图
    img.referrerPolicy = 'no-referrer'
    img.onload = () => {
      img.onload = null
      img.onerror = null
      if (img.naturalWidth === 0 || img.naturalHeight === 0) reject(new Error('image has no pixels'))
      else resolve(img)
    }
    img.onerror = () => {
      img.onload = null
      img.onerror = null
      reject(new Error('image failed to load'))
    }
    img.src = props.url
  })
}

/** 解码一个临时地址上的图；失败时把这个临时地址回收掉再报错 */
async function decodeOwned(props: { url: string }): Promise<I_SlotImage> {
  try {
    const element = await decodeImage({ url: props.url })
    return { url: props.url, element, width: element.naturalWidth, height: element.naturalHeight, isReadable: true }
  } catch (error) {
    URL.revokeObjectURL(props.url)
    throw error
  }
}

function toArrayBuffer(data: Uint8Array): ArrayBuffer {
  return data.buffer.slice(data.byteOffset, data.byteOffset + data.byteLength) as ArrayBuffer
}

/** 载入一格的图：解码完才返回；图本身打不开时抛错 */
export async function loadSlotImage(props: { source: T_SlotSource }): Promise<I_SlotImage> {
  if (props.source.kind === 'file') {
    return decodeOwned({ url: URL.createObjectURL(props.source.file) })
  }
  // 桌面版：经 Rust 侧取回字节，画布不被污染
  let fetched: { data: Uint8Array; contentType: string } | null = null
  try {
    fetched = await fetchHttpBytesDesktop(props.source.url)
  } catch {
    fetched = null
  }
  if (isNotNil(fetched)) {
    const type = fetched.contentType === '' ? 'application/octet-stream' : fetched.contentType
    return decodeOwned({ url: URL.createObjectURL(new Blob([toArrayBuffer(fetched.data)], { type })) })
  }
  // 浏览器里（或没取到）：直接拿地址当图片源，只能预览
  const element = await decodeImage({ url: props.source.url })
  return { url: props.source.url, element, width: element.naturalWidth, height: element.naturalHeight, isReadable: false }
}

/** 这一格为什么拼不进成品（给界面的一句话）；拼得了返回空串 */
export function slotBlockedReason(props: { image: I_SlotImage | null; isLoading: boolean; failure: string }): string {
  if (props.failure !== '') return props.failure
  if (props.isLoading) return '正在载入图片…'
  if (isNil(props.image)) return '还没有放图'
  if (!props.image.isReadable) return '浏览器里取不到微信图的像素'
  return ''
}
