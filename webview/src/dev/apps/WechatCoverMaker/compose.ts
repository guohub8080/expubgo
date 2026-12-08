/**
 * 封面成品的拼法：两格（2.35:1 与 1:1）各用各的图、各裁各的，左右拼成一张 3.35:1 的长图。
 *
 * 尺寸规则（2026-12-08 站长定）：成品高度既有下限也有上限——下限是官方标准的 383，上限 766（标准的两倍）。
 * 两格裁剪区里最高的那个落在两者之间就按它；不足 383 放大到 383，超过 766 缩到 766。
 * 上限的来由：素材库的图片限 10M（文件大小），原图上几千像素时按原分辨率拼出来的 PNG 会超，微信直接拒收。
 * 两格等高：左段宽 = 高 × 2.35、右段宽 = 高（高 383 时即 900 × 383 接 383 × 383）。
 * 成品传进素材库后，在草稿箱里被选作封面时，两档默认就取这张图的左段 / 右段（见 cropModel 的组合图默认裁法）。
 */
import { isNil, isNotNil } from 'es-toolkit/predicate'
import type { CoverCropTuple } from '@dev/components/wechatCoverCrop/cropModel'

/** 官方标准的封面高度（900 × 383 与 383 × 383 的高） */
export const COVER_STANDARD_HEIGHT = 383

/** 成品高度的上限：标准的两倍。微信最后用的是缩略图，再大也用不上 */
export const COVER_MAX_HEIGHT = COVER_STANDARD_HEIGHT * 2

/** 左段的比例（右段是 1:1） */
export const COVER_LEFT_ASPECT = 2.35

/** 一格参与计算的量：原图像素尺寸 + 裁剪框 */
export interface I_CoverSegmentInput {
  imageWidth: number
  imageHeight: number
  crop: CoverCropTuple
}

/** 成品的尺寸：总宽高、两段各自的宽、两段相对裁剪区的倍率（大于 1 放大、小于 1 缩小） */
export interface I_CoverOutputSpec {
  width: number
  height: number
  leftWidth: number
  rightWidth: number
  leftScale: number
  rightScale: number
}

/** 裁剪框在原图上的像素宽高 */
export function coverCropPixels(props: I_CoverSegmentInput): { width: number; height: number } {
  return {
    width: Math.max(1, (props.crop[2] - props.crop[0]) * props.imageWidth),
    height: Math.max(1, (props.crop[3] - props.crop[1]) * props.imageHeight),
  }
}

/** 成品尺寸 */
export function coverOutputSpec(props: { left: I_CoverSegmentInput; right: I_CoverSegmentInput }): I_CoverOutputSpec {
  const leftHeight = coverCropPixels(props.left).height
  const rightHeight = coverCropPixels(props.right).height
  const tallest = Math.max(Math.round(leftHeight), Math.round(rightHeight))
  const height = Math.min(COVER_MAX_HEIGHT, Math.max(COVER_STANDARD_HEIGHT, tallest))
  const leftWidth = Math.round(height * COVER_LEFT_ASPECT)
  return {
    width: leftWidth + height,
    height,
    leftWidth,
    rightWidth: height,
    leftScale: height / leftHeight,
    rightScale: height / rightHeight,
  }
}

/** 一格参与拼图的量：取样的图 */
export interface I_CoverSegmentSource extends I_CoverSegmentInput {
  element: HTMLImageElement
}

/** 画进成品的某一段 */
interface I_SegmentDraw extends I_CoverSegmentSource {
  /** 段的左上角落在成品的哪里（纵向上来就是 0） */
  dx: number
  width: number
  height: number
}

/** 把一格的裁剪区画进成品的某一段。缩得多时一级级减半（每级不超过两倍），细节不会糊成锯齿 */
function drawSegment(props: { ctx: CanvasRenderingContext2D; segment: I_SegmentDraw }): void {
  const { ctx, segment } = props
  const [x1, y1, x2, y2] = segment.crop
  let source: CanvasImageSource = segment.element
  let offsetX = x1 * segment.imageWidth
  let offsetY = y1 * segment.imageHeight
  let sourceWidth = (x2 - x1) * segment.imageWidth
  let sourceHeight = (y2 - y1) * segment.imageHeight
  while (sourceWidth >= segment.width * 2 && sourceHeight >= segment.height * 2) {
    const nextWidth = Math.max(segment.width, Math.round(sourceWidth / 2))
    const nextHeight = Math.max(segment.height, Math.round(sourceHeight / 2))
    const step = document.createElement('canvas')
    step.width = nextWidth
    step.height = nextHeight
    const stepCtx = step.getContext('2d')
    if (isNil(stepCtx)) break
    stepCtx.imageSmoothingEnabled = true
    stepCtx.imageSmoothingQuality = 'high'
    stepCtx.drawImage(source, offsetX, offsetY, sourceWidth, sourceHeight, 0, 0, nextWidth, nextHeight)
    source = step
    offsetX = 0
    offsetY = 0
    sourceWidth = nextWidth
    sourceHeight = nextHeight
  }
  ctx.imageSmoothingEnabled = true
  ctx.imageSmoothingQuality = 'high'
  ctx.drawImage(source, offsetX, offsetY, sourceWidth, sourceHeight, segment.dx, 0, segment.width, segment.height)
}

/** 在画布上拼出成品（画布尺寸 = 成品像素尺寸，预览与导出共用这一张） */
export function composeCoverCanvas(props: {
  canvas: HTMLCanvasElement
  spec: I_CoverOutputSpec
  left: I_CoverSegmentSource
  right: I_CoverSegmentSource
}): void {
  const { canvas, spec } = props
  canvas.width = spec.width
  canvas.height = spec.height
  const ctx = canvas.getContext('2d')
  if (isNil(ctx)) return
  // 先铺一层白：带透明的图拼出来不露底
  ctx.fillStyle = '#ffffff'
  ctx.fillRect(0, 0, spec.width, spec.height)
  drawSegment({ ctx, segment: { ...props.left, dx: 0, width: spec.leftWidth, height: spec.height } })
  drawSegment({ ctx, segment: { ...props.right, dx: spec.leftWidth, width: spec.rightWidth, height: spec.height } })
}

/** 画布上的成品转成 PNG */
export function canvasToPng(props: { canvas: HTMLCanvasElement }): Promise<Blob> {
  return new Promise((resolve, reject) => {
    props.canvas.toBlob((blob) => (isNotNil(blob) ? resolve(blob) : reject(new Error('toBlob returned nothing'))), 'image/png')
  })
}

/** 成品的文件名：微信封面-宽x高-日期-时分.png（带上时间，素材库里认得出是哪一次做的） */
export function coverFileNameOf(props: { width: number; height: number; date: Date }): string {
  const pad = (value: number) => String(value).padStart(2, '0')
  const day = `${props.date.getFullYear()}${pad(props.date.getMonth() + 1)}${pad(props.date.getDate())}`
  const time = `${pad(props.date.getHours())}${pad(props.date.getMinutes())}`
  return `微信封面-${props.width}x${props.height}-${day}-${time}.png`
}
