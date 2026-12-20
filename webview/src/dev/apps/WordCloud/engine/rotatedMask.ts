/**
 * 多角度旋转遮罩与占用平面旋转只读视图。
 */
import { defaultTo } from 'es-toolkit/compat'
import { alphaBBox, type MaskBitmap } from './mask'
import {
  applyPoint,
  invert,
  mul,
  rotate,
  scale as matScale,
  translate,
  type Mat,
} from './matrix'

export interface RotatedMask {
  pa: Mat
  Ib: Mat
  P: MaskBitmap
  Gb: { x: number; y: number; width: number; height: number }
}

/** 绕画布中心旋转 θ、缩放 1/scale 预生成遮罩 */
export function buildRotatedMask(
  mask: MaskBitmap,
  scaleFactor: number,
  angleDeg: number,
): RotatedMask {
  const w = mask.width
  const h = mask.height
  const cx = w / 2
  const cy = h / 2
  const tw = Math.max(1, Math.round(w * scaleFactor))
  const th = Math.max(1, Math.round(h * scaleFactor))

  let m: Mat = mul(
    translate(tw / 2, th / 2),
    mul(rotate((angleDeg * Math.PI) / 180), matScale(1 / scaleFactor, 1 / scaleFactor)),
  )
  m = mul(m, translate(-cx, -cy))
  const inv = invert(m)

  const data = new Uint8Array(tw * th * 4)
  for (let y = 0; y < th; y += 1) {
    for (let x = 0; x < tw; x += 1) {
      const src = applyPoint({ x: x + 0.5, y: y + 0.5 }, inv)
      const sx = Math.round(src.x - 0.5)
      const sy = Math.round(src.y - 0.5)
      if (sx >= 0 && sy >= 0 && sx < w && sy < h) {
        const si = (sy * w + sx) * 4
        const di = (y * tw + x) * 4
        data[di] = mask.data[si]
        data[di + 1] = mask.data[si + 1]
        data[di + 2] = mask.data[si + 2]
        data[di + 3] = mask.data[si + 3]
      }
    }
  }
  const P: MaskBitmap = { data, width: tw, height: th }
  return { pa: m, Ib: inv, P, Gb: alphaBBox(P) }
}

/** 占用平面的同系旋转采样只读视图 */
export function rotateOccupancy(
  occupied: Uint8Array,
  w: number,
  h: number,
  inv: Mat,
  tw: number,
  th: number,
): Uint8Array {
  const out = new Uint8Array(tw * th)
  for (let y = 0; y < th; y += 1) {
    for (let x = 0; x < tw; x += 1) {
      const src = applyPoint({ x: x + 0.5, y: y + 0.5 }, inv)
      const sx = Math.round(src.x - 0.5)
      const sy = Math.round(src.y - 0.5)
      if (sx >= 0 && sy >= 0 && sx < w && sy < h) {
        out[y * tw + x] = defaultTo(occupied[sy * w + sx], 0)
      }
    }
  }
  return out
}
