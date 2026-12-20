/**
 * 最大空白矩形搜索（直方图法 + 长宽比加权）。
 * 空闲判定 = 遮罩 alpha > 127 且占用平面为 0。
 */
import { isNil, isNotNil } from 'es-toolkit/predicate'
import type { MaskBitmap } from './mask'

export interface FreeRect {
  x: number
  y: number
  width: number
  height: number
  /** 长宽比加权得分 */
  ha: number
}

export function largestFreeRect(
  mask: MaskBitmap,
  occupied: Uint8Array,
  x0: number,
  x1: number,
  y0: number,
  y1: number,
  targetRatio: number,
): FreeRect {
  let best: FreeRect = { x: 0, y: 0, width: 0, height: 1, ha: 0 }
  const heights = new Int32Array(Math.max(y1 + 1, 1))
  const stack: Array<[number, number]> = []

  for (let x = x1 - 1; x >= x0; x -= 1) {
    for (let y = y0; y < y1; y += 1) {
      const alphaIdx = (y * mask.width + x) * 4 + 3
      if (mask.data[alphaIdx] > 0x7f && occupied[y * mask.width + x] === 0) {
        heights[y] += 1
      } else {
        heights[y] = 0
      }
    }
    let h = 0
    for (let y = y0; y <= y1; y += 1) {
      const hy = heights[y]
      if (hy > h) {
        stack.unshift([y, h])
        h = hy
      } else if (hy < h) {
        let popped: [number, number] | undefined = void 0
        do {
          popped = stack.shift()
          if (isNil(popped)) break
          const rectY = popped[0]
          const height = y - rectY
          let q = h / height / targetRatio
          if (q > 1) q = 1 / q
          const ha = h * height * q
          if (h > 1 && height > 1 && ha > best.ha) {
            best = { x, y: rectY, width: h, height, ha }
          }
          h = popped[1]
        } while (hy < h)
        h = hy
        if (h !== 0 && isNotNil(popped)) {
          stack.unshift([popped[0], popped[1]])
        }
      }
    }
  }
  return best
}
