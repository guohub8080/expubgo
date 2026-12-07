/**
 * 微信封面裁切的共享模型：归一化裁剪框 [x1, y1, x2, y2]（0–1 相对原图，即微信 picCrop 官方语义）。
 * 文章预览页的封面配置与草稿箱的封面编辑共用这一份，不要在别处再抄一遍公式。
 */
import type { CSSProperties } from 'react'

/** 微信封面裁剪框：归一化 [x1, y1, x2, y2]，0–1 相对原图——同微信 picCrop_235_1 / picCrop_1_1
 *  官方语义（将来「发送至插件」mp_editor_change_cover 可原样直通）；坐标缺失 = 默认居中裁剪 */
export type CoverCropTuple = readonly [number, number, number, number]

/** 封面比例键：与微信 picCrop_<key> 下划线键名一一对应，后续加 16_9 / 3_4 比例只需添字面量 */
export type CoverRatioKey = 'picCrop_235_1' | 'picCrop_1_1'

/** 官方默认居中裁剪：图比目标比例宽 → 高度占满、宽取 aspect/imgAR 居中；反之宽度占满 */
export function coverCenterCrop(aspect: number, imgAR: number): CoverCropTuple {
  if (imgAR >= aspect) {
    const w = aspect / imgAR;
    return [(1 - w) / 2, 0, (1 + w) / 2, 1];
  }
  const h = imgAR / aspect;
  return [0, (1 - h) / 2, 1, (1 + h) / 2];
}

/** 组合封面图宽高比：2.35:1 与 1:1 两档横向合并共用高度 → 2.35 + 1 = 3.35 */
export const COVER_COMBINED_AR = 2.35 + 1;

/** 默认裁法：组合图（AR≈3.35）里 2.35:1 一档裁最左段、1:1 一档裁最右段（宽度比 2.35 : 1）；其余按官方居中 */
export function coverDefaultCrop(aspect: number, imgAR: number): CoverCropTuple {
  if (Math.abs(imgAR - COVER_COMBINED_AR) < 0.03) {
    const mainFrac = 2.35 / COVER_COMBINED_AR;
    // aspect=2.35 取左段 [0, mainFrac]；aspect=1 取右段 [mainFrac, 1]
    return aspect === 2.35 ? [0, 0, mainFrac, 1] : [mainFrac, 0, 1, 1];
  }
  return coverCenterCrop(aspect, imgAR);
}

/** 预览渲染（与微信像素级一致的官方公式）：容器即目标比例框，原图作 CSS 背景铺放；
 *  wFrac/hFrac 先钳回 (0,1]——任何陈旧/异常坐标都不允许在容器里留缝 */
export function coverPreviewStyle(url: string, crop: CoverCropTuple): CSSProperties {
  const wFrac = Math.min(Math.max(crop[2] - crop[0], 0.05), 1);
  const hFrac = Math.min(Math.max(crop[3] - crop[1], 0.05), 1);
  const px = wFrac >= 1 ? 0 : crop[0] / (1 - wFrac);
  const py = hFrac >= 1 ? 0 : crop[1] / (1 - hFrac);
  return {
    backgroundImage: `url("${url}")`,
    backgroundSize: `${100 / wFrac}% ${100 / hFrac}%`,
    backgroundPosition: `${px * 100}% ${py * 100}%`,
  };
}

// ────── 裁切窗格的几何：图不动、框动 ──────

/** 图片框的比例：两档裁切共用同一种框，图摆在两格里的比例才一样 */
export const COVER_FRAME_ASPECT = 2.35

/** 选择框上能拖的部位：框身是平移；四角与四边中点共八个点改大小 */
export type T_CoverHandle = 'move' | 'nw' | 'n' | 'ne' | 'e' | 'se' | 's' | 'sw' | 'w'

/** 四个角 */
export type T_CoverCorner = 'nw' | 'ne' | 'se' | 'sw'

export const COVER_HANDLES: readonly T_CoverHandle[] = ['move', 'nw', 'n', 'ne', 'e', 'se', 's', 'sw', 'w']

export function isCoverHandle(value: string): value is T_CoverHandle {
  return (COVER_HANDLES as readonly string[]).includes(value)
}

/** 选择框的最小边长（占原图的比例），再小就没有可操作余地了 */
export const COVER_MIN_CROP = 0.05

/** 滚轮每一格的缩放倍率 */
export const COVER_WHEEL_STEP = 1.12

/** 一个矩形在图片框里的位置与大小，单位是框的百分比 */
export interface I_CoverFrameRect {
  left: number
  top: number
  width: number
  height: number
}

/** 夹进 0–1 */
export function coverClamp01(value: number): number {
  return Math.min(Math.max(value, 0), 1)
}

/** 坐标舍入六位小数（微信样例精度） */
const round6 = (value: number): number => Math.round(value * 1e6) / 1e6

/** 原图摆进图片框后的位置与大小：按比例缩到正好放得下、居中（同 object-fit: contain） */
export function coverFrameImageRect(props: { imgAR: number }): I_CoverFrameRect {
  if (props.imgAR >= COVER_FRAME_ASPECT) {
    const height = (COVER_FRAME_ASPECT / props.imgAR) * 100
    return { left: 0, top: (100 - height) / 2, width: 100, height }
  }
  const width = (props.imgAR / COVER_FRAME_ASPECT) * 100
  return { left: (100 - width) / 2, top: 0, width, height: 100 }
}

/** 选择框（归一化坐标）在图片框里的位置与大小 */
export function coverFrameBoxRect(props: { crop: CoverCropTuple; imgAR: number }): I_CoverFrameRect {
  const image = coverFrameImageRect({ imgAR: props.imgAR })
  const [x1, y1, x2, y2] = props.crop
  return {
    left: image.left + x1 * image.width,
    top: image.top + y1 * image.height,
    width: (x2 - x1) * image.width,
    height: (y2 - y1) * image.height,
  }
}

/** 选择框在原图上的最大宽高（受裁切比例与原图边界一起限制），以及保持比例时宽高的互算 */
function limitsOf(props: { aspect: number; imgAR: number }): { maxW: number; maxH: number; hOf: (width: number) => number; wOf: (height: number) => number } {
  return {
    maxW: Math.min(1, props.aspect / props.imgAR),
    maxH: Math.min(1, props.imgAR / props.aspect),
    hOf: (width) => (width * props.imgAR) / props.aspect,
    wOf: (height) => (height * props.aspect) / props.imgAR,
  }
}

/** 平移：选择框在原图上挪（dx、dy 是占原图的比例），不出原图 */
export function coverMoveBox(props: { crop: CoverCropTuple; dx: number; dy: number }): CoverCropTuple {
  const [x1, y1, x2, y2] = props.crop
  const width = x2 - x1
  const height = y2 - y1
  const left = Math.min(Math.max(x1 + props.dx, 0), 1 - width)
  const top = Math.min(Math.max(y1 + props.dy, 0), 1 - height)
  return [round6(left), round6(top), round6(left + width), round6(top + height)]
}

/** 改一条边（0 左、1 上、2 右、3 下）：这一条边落到 along（占原图的比例）、对边不动，框保持比例，另一维以原来的中心为准 */
export function coverDragEdge(props: {
  aspect: number
  imgAR: number
  crop: CoverCropTuple
  edge: 0 | 1 | 2 | 3
  along: number
}): CoverCropTuple {
  const { maxW, maxH, hOf, wOf } = limitsOf(props)
  const [x1, y1, x2, y2] = props.crop
  const midX = (x1 + x2) / 2
  const midY = (y1 + y2) / 2
  if (props.edge === 0 || props.edge === 2) {
    const far = props.edge === 0 ? x2 : x1
    const width = Math.min(Math.max(Math.abs(props.along - far), COVER_MIN_CROP), maxW)
    const height = hOf(width)
    const left = props.edge === 0 ? far - width : far
    const top = Math.min(Math.max(midY - height / 2, 0), 1 - height)
    return [round6(left), round6(top), round6(left + width), round6(top + height)]
  }
  const far = props.edge === 1 ? y2 : y1
  const height = Math.min(Math.max(Math.abs(props.along - far), COVER_MIN_CROP), maxH)
  const width = wOf(height)
  const top = props.edge === 1 ? far - height : far
  const left = Math.min(Math.max(midX - width / 2, 0), 1 - width)
  return [round6(left), round6(top), round6(left + width), round6(top + height)]
}

/** 拖一个角：对角不动，这个角跟着手指走，框保持比例。
 *  横向距离定出来一个框、纵向距离定出来另一个，取包得住手指的那个（大的）；高超出「对角到图边」那一段时，改由高定宽 */
export function coverDragCorner(props: {
  aspect: number
  imgAR: number
  crop: CoverCropTuple
  corner: T_CoverCorner
  px: number
  py: number
}): CoverCropTuple {
  const { maxW, maxH, hOf, wOf } = limitsOf(props)
  const [x1, y1, x2, y2] = props.crop
  const isWest = props.corner.includes('w')
  const isNorth = props.corner.includes('n')
  const anchorX = isWest ? x2 : x1
  const anchorY = isNorth ? y2 : y1
  const widthByX = Math.min(Math.max(Math.abs(props.px - anchorX), COVER_MIN_CROP), maxW)
  const heightByY = Math.min(Math.max(Math.abs(props.py - anchorY), COVER_MIN_CROP), maxH)
  let width = Math.max(widthByX, wOf(heightByY))
  let height = hOf(width)
  const room = isNorth ? anchorY : 1 - anchorY
  if (height > room) {
    height = Math.min(room, maxH)
    width = wOf(height)
  }
  const left = isWest ? anchorX - width : anchorX
  const top = isNorth ? anchorY - height : anchorY
  return [round6(left), round6(top), round6(left + width), round6(top + height)]
}

/** 滚轮缩放：以选择框的中心为准放大 / 缩小；中心离图边不够时框往图里让 */
export function coverZoomBox(props: { aspect: number; imgAR: number; crop: CoverCropTuple; scale: number }): CoverCropTuple {
  const { maxW, hOf } = limitsOf(props)
  const [x1, y1, x2, y2] = props.crop
  const width = Math.min(Math.max((x2 - x1) * props.scale, COVER_MIN_CROP), maxW)
  const height = hOf(width)
  const left = Math.min(Math.max((x1 + x2) / 2 - width / 2, 0), 1 - width)
  const top = Math.min(Math.max((y1 + y2) / 2 - height / 2, 0), 1 - height)
  return [round6(left), round6(top), round6(left + width), round6(top + height)]
}
