/**
 * 形状边缘检测管线：BT.601 灰度 → 可分离盒模糊 → Sobel/NMS/双阈值滞后 Canny → 边缘像素清零。
 */

function boxBlurSep(src: Uint8Array, w: number, h: number, k: number): Uint8Array {
  const r = Math.max(1, Math.floor(k / 2))
  const tmp = new Uint8Array(w * h)
  const out = new Uint8Array(w * h)

  for (let y = 0; y < h; y += 1) {
    for (let x = 0; x < w; x += 1) {
      let sum = 0
      let count = 0
      for (let d = -r; d <= r; d += 1) {
        const xx = x + d
        if (xx >= 0 && xx < w) {
          sum += src[y * w + xx]
          count += 1
        }
      }
      tmp[y * w + x] = Math.round(sum / count)
    }
  }

  for (let y = 0; y < h; y += 1) {
    for (let x = 0; x < w; x += 1) {
      let sum = 0
      let count = 0
      for (let d = -r; d <= r; d += 1) {
        const yy = y + d
        if (yy >= 0 && yy < h) {
          sum += tmp[yy * w + x]
          count += 1
        }
      }
      out[y * w + x] = Math.round(sum / count)
    }
  }
  return out
}

function canny(
  src: Uint8Array,
  w: number,
  h: number,
  low: number,
  high: number,
): Uint8Array {
  const mag = new Float32Array(w * h)
  const dir = new Uint8Array(w * h)

  for (let y = 1; y < h - 1; y += 1) {
    for (let x = 1; x < w - 1; x += 1) {
      const i = y * w + x
      const tl = src[i - w - 1]
      const t = src[i - w]
      const tr = src[i - w + 1]
      const l = src[i - 1]
      const r = src[i + 1]
      const bl = src[i + w - 1]
      const b = src[i + w]
      const br = src[i + w + 1]
      const gx = -tl - 2 * l - bl + tr + 2 * r + br
      const gy = -tl - 2 * t - tr + bl + 2 * b + br
      mag[i] = Math.hypot(gx, gy)
      const ang = ((Math.atan2(gy, gx) * 180) / Math.PI + 180) % 180
      dir[i] = ang < 22.5 || ang >= 157.5 ? 0 : ang < 67.5 ? 1 : ang < 112.5 ? 2 : 3
    }
  }

  const nms = new Float32Array(w * h)
  for (let y = 1; y < h - 1; y += 1) {
    for (let x = 1; x < w - 1; x += 1) {
      const i = y * w + x
      const m = mag[i]
      if (m === 0) continue
      let a = 0
      let b = 0
      switch (dir[i]) {
        case 0:
          a = mag[i - 1]
          b = mag[i + 1]
          break
        case 1:
          a = mag[i - w + 1]
          b = mag[i + w - 1]
          break
        case 2:
          a = mag[i - w]
          b = mag[i + w]
          break
        default:
          a = mag[i - w - 1]
          b = mag[i + w + 1]
          break
      }
      if (m >= a && m >= b) nms[i] = m
    }
  }

  const out = new Uint8Array(w * h)
  const queue: number[] = []
  for (let i = 0; i < w * h; i += 1) {
    if (nms[i] >= high) {
      out[i] = 255
      queue.push(i)
    }
  }
  while (queue.length > 0) {
    const i = queue.pop()!
    const x = i % w
    const y = (i / w) | 0
    for (let dy = -1; dy <= 1; dy += 1) {
      for (let dx = -1; dx <= 1; dx += 1) {
        const xx = x + dx
        const yy = y + dy
        if (xx < 0 || yy < 0 || xx >= w || yy >= h) continue
        const j = yy * w + xx
        if (out[j] === 0 && nms[j] >= low) {
          out[j] = 255
          queue.push(j)
        }
      }
    }
  }
  return out
}

/** 形状边缘模式（edges ∈ [1, 17]），边缘像素 alpha 清零 */
export function applyEdgeFilter(
  data: Uint8Array,
  width: number,
  height: number,
  edges: number,
): void {
  if (edges <= 0 || edges > 17) return
  let low = 20
  let high = 100
  let radius = 15 - edges
  if (edges === 17) {
    low = 0
    high = 0
    radius = 0
  }

  const gray = new Uint8Array(width * height)
  for (let i = 0; i < width * height; i += 1) {
    gray[i] = (data[i * 4] * 77 + data[i * 4 + 1] * 151 + data[i * 4 + 2] * 28) >> 8
  }

  const blurred = radius > 0 ? boxBlurSep(gray, width, height, (radius + 1) * 2) : gray
  const edge = canny(blurred, width, height, low, high)

  for (let i = 0; i < width * height; i += 1) {
    if (edge[i] === 255) data[i * 4 + 3] = 0
  }
}
