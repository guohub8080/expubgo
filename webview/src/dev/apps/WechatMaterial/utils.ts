/** 素材库页的小工具：类型标签、等高排布的尺寸、页码序列、复制、上传时文件选择框认的类型 */
import toast from 'react-hot-toast'
import { clamp } from 'es-toolkit/compat'
import type { I_MaterialCount, T_MaterialType } from '@dev/wechatApi'

/** 素材类型的显示名 */
export const MATERIAL_TYPE_LABELS: Record<T_MaterialType, string> = {
  image: '图片',
  voice: '语音',
  video: '视频',
  news: '图文',
}

/** 某一类的素材数量；计数还没取到时返回 null */
export function materialCountOf(count: I_MaterialCount | null, type: T_MaterialType): number | null {
  return count === null ? null : count[type]
}

/** 素材的显示名：图片 / 语音 / 视频用上传时的文件名，图文素材用首篇标题 */
export function materialNameOf(item: { name: string; newsTitles: string[] }): string {
  if (item.name !== '') return item.name
  const firstTitle = item.newsTitles[0]
  return firstTitle === undefined || firstTitle === '' ? '未命名素材' : firstTitle
}

/** 名称或篇标题里带这个词（两边都已转小写） */
export function isMaterialMatch(item: { name: string; newsTitles: string[] }, keyword: string): boolean {
  return [item.name, ...item.newsTitles].some((text) => text.toLowerCase().includes(keyword))
}

/** 上传时文件选择框认的类型（图片、语音、视频；图文素材不从这里传） */
export const MATERIAL_UPLOAD_ACCEPT = [
  'image/bmp', 'image/png', 'image/jpeg', 'image/gif',
  'audio/mpeg', 'audio/mp3', 'audio/x-ms-wma', 'audio/wav', 'audio/wave', 'audio/amr',
  'video/mp4',
].join(',')

/** 复制文本到剪贴板，成不成都给一句提示 */
export async function copyToClipboard(props: { value: string; label: string }): Promise<void> {
  try {
    await navigator.clipboard.writeText(props.value)
    toast.success(`已复制${props.label}`)
  } catch {
    toast.error('复制失败')
  }
}

/**
 * 缩略图地址：图床按路径里那个数字给不同宽度的变体（实测 /0 是原图、/300 是 150px 宽的小图、/640 是中等图，别的数字 400）。
 * 成片加载缩略图时用 /640 那档；地址形状不认识就原样返回，取不到时由调用方退回原图。
 */
export function materialThumbUrlOf(url: string): string {
  return url.replace(/\/\d+(\?|$)/, '/640$1')
}

// ────── 页码 ──────

/** 页码序列里的一格：数字是页码，gap 是省略号 */
export type T_PagerItem = number | 'gap'

/** 页码序列：首尾常驻，中间是当前页附近的三页，其余折成省略号（总页数不超过 7 时全列） */
export function pagerItems(props: { page: number; totalPages: number }): T_PagerItem[] {
  const { page, totalPages } = props
  if (totalPages <= 7) return Array.from({ length: totalPages }, (_value, index) => index + 1)
  const start = clamp(page - 1, 2, totalPages - 3)
  const items: T_PagerItem[] = [1]
  if (start > 2) items.push('gap')
  for (let current = start; current <= start + 2; current += 1) items.push(current)
  if (start + 2 < totalPages - 1) items.push('gap')
  items.push(totalPages)
  return items
}

// ────── 等高排布 ──────

/** 缩略图之间的间隙（像素） */
export const FLOW_GAP = 12

/**
 * 缩略图的统一高度（样式值）：所有图一样高、宽度各按原图比例，排布只靠浏览器换行。
 * 高度随排布容器的宽度取（容器宽度的 17%，下限 110、上限 200），窄屏不放太高的图；
 * cqw 是容器宽度的百分比，窗口伸缩时浏览器自己重排，不用量宽度。
 * 比容器还宽的图缩到正好一行宽，这时它比别的矮（不裁切就只能这样）。
 */
export const FLOW_HEIGHT_CSS = 'clamp(110px, 17cqw, 200px)'
