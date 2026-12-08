/** 素材库页的小工具：类型标签、瀑布流的排布、页码序列、复制、上传时文件选择框认的类型 */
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

// ────── 瀑布流 ──────

/** 砖之间的间隙（像素）：左右与上下都一样 */
export const FLOW_GAP = 12
/** 一列的目标宽度（像素）：放得下几列就排几列，至少两列 */
export const FLOW_COLUMN_WIDTH = 200
/** 竖图最高到一列宽的多少倍（4:3）；再高的图不再拉高——图框按限高算、整张居中，两边留白 */
export const FLOW_MAX_PORTRAIT = 4 / 3
/** 图下面两行字（名称、日期）连同上边距的高度（像素）：估一块砖多高时用 */
export const FLOW_CAPTION_HEIGHT = 42

/** 一块砖在瀑布流里的位置 */
export interface I_FlowTile {
  /** 落在第几列（从 0 起） */
  column: number
  /** 砖顶离整片顶部多远（像素） */
  top: number
  /** 图框的宽、高（像素）：与原图同一个比例；限高的竖图比一列窄 */
  imageWidth: number
  imageHeight: number
}

/** 容器这么宽时排几列、每列多宽 */
export function flowColumns({ width }: { width: number }): { columnCount: number; columnWidth: number } {
  const columnCount = Math.max(2, Math.floor((width + FLOW_GAP) / (FLOW_COLUMN_WIDTH + FLOW_GAP)))
  return { columnCount, columnWidth: (width - (columnCount - 1) * FLOW_GAP) / columnCount }
}

/**
 * 瀑布流的排布：每块一样宽，高度跟着图片自己的比例走（竖图限高）；按顺序把每一块放进眼下最矮的一列。
 * `ratios` 是每张图的宽高比（宽 ÷ 高），认不出的给 0。返回每块的位置与整片的高度。
 */
export function layoutFlow({ width, ratios }: { width: number; ratios: number[] }): { tiles: I_FlowTile[]; height: number } {
  const { columnCount, columnWidth } = flowColumns({ width })
  const columnHeights = new Array<number>(columnCount).fill(0)
  const tiles = ratios.map((ratio): I_FlowTile => {
    const column = columnHeights.indexOf(Math.min(...columnHeights))
    const top = columnHeights[column]
    // 横图、方图撑满一列宽；竖图最高到限，图框跟着变窄（比例不变，整张都看得到）
    const imageHeight = Math.min(columnWidth / (ratio > 0 ? ratio : 1), columnWidth * FLOW_MAX_PORTRAIT)
    const imageWidth = imageHeight * (ratio > 0 ? ratio : 1)
    columnHeights[column] = top + imageHeight + FLOW_CAPTION_HEIGHT + FLOW_GAP
    return { column, top, imageWidth, imageHeight }
  })
  const bottom = Math.max(0, ...columnHeights)
  return { tiles, height: tiles.length === 0 ? 0 : bottom - FLOW_GAP }
}
