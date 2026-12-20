/**
 * 遮罩位图与预处理（亮度阈值 / 反相 / 前景色重着色）。
 * "形状内" 判定恒为 alpha > 127（0x7f）。
 */
import { isNil, isNotNil } from 'es-toolkit/predicate'

export interface MaskBitmap {
  data: Uint8Array
  width: number
  height: number
}

export interface MaskFilterOptions {
  /** 亮度阈值 ∈ (0,1)：亮度 > 256·threshold 的像素剔除 */
  threshold?: number
  /** 反相：透明 ↔ 不透明互换 */
  isNegative?: boolean
  negativeColor?: string
  /** 保留像素重着色 */
  foreColor?: string
  /** 边缘模式（1..17） */
  edges?: number
}

export function makeMask(width: number, height: number): MaskBitmap {
  return { data: new Uint8Array(width * height * 4), width, height }
}

export function isInside(mask: MaskBitmap, x: number, y: number): boolean {
  if (x < 0 || y < 0 || x >= mask.width || y >= mask.height) return false
  return mask.data[(y * mask.width + x) * 4 + 3] > 0x7f
}

/** 全图 alpha > 127 的包围盒 */
export function alphaBBox(mask: MaskBitmap): {
  x: number
  y: number
  width: number
  height: number
} {
  let bx = 0
  let by = 0
  let ba = 0
  let bc = 0
  let isFound = false
  for (let x = 0; x < mask.width; x += 1) {
    for (let y = 0; y < mask.height; y += 1) {
      if (mask.data[(y * mask.width + x) * 4 + 3] > 0x7f) {
        if (!isFound) {
          bx = x
          by = y
          ba = x + 1
          bc = y + 1
          isFound = true
        } else {
          bx = Math.min(bx, x)
          by = Math.min(by, y)
          ba = Math.max(ba, x + 1)
          bc = Math.max(bc, y + 1)
        }
      }
    }
  }
  if (!isFound) return { x: 0, y: 0, width: 0, height: 0 }
  return { x: bx, y: by, width: ba - bx, height: bc - by }
}

/** 遮罩 alpha > 127 像素总数 */
export function insidePixelCount(mask: MaskBitmap): number {
  let count = 0
  for (let i = 3; i < mask.data.length; i += 4) {
    if (mask.data[i] > 0x7f) count += 1
  }
  return count
}

function hexToRgb(hex: string | undefined): { r: number; g: number; b: number } {
  if (isNil(hex)) return { r: 0, g: 0, b: 0 }
  const match = /^#?([0-9a-f]{6})$/i.exec(hex.trim())
  if (isNil(match)) return { r: 0, g: 0, b: 0 }
  const v = Number.parseInt(match[1], 16)
  return { r: (v >> 16) & 0xff, g: (v >> 8) & 0xff, b: v & 0xff }
}

/** 形状图滤镜（亮度阈值 / 反相 / 前景色），就地修改 */
export function applyMaskFilter(mask: MaskBitmap, opts: MaskFilterOptions): void {
  const { threshold, isNegative, negativeColor, foreColor } = opts
  const d = mask.data
  if (isNotNil(threshold) && threshold < 1) {
    for (let i = 0; i < d.length; i += 4) {
      const gray = (d[i] * 2 + d[i + 2] + d[i + 1] * 3) / 6
      if (gray > 0x100 * threshold) d[i + 3] = 0
    }
  }
  if (isNegative) {
    const c = hexToRgb(negativeColor)
    for (let i = 0; i < d.length; i += 4) {
      if (d[i + 3] === 0) {
        d[i] = c.r
        d[i + 1] = c.g
        d[i + 2] = c.b
        d[i + 3] = 0xff
      } else {
        d[i + 3] = 0
      }
    }
  } else if (isNotNil(foreColor) && foreColor.length > 0) {
    const c = hexToRgb(foreColor)
    for (let i = 0; i < d.length; i += 4) {
      if (d[i + 3] !== 0) {
        d[i] = c.r
        d[i + 1] = c.g
        d[i + 2] = c.b
        d[i + 3] = 0xff
      }
    }
  }
}
