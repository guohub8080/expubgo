/**
 * 文字颜色映射：默认原图取色 / 颜色组随机 / 线性渐变位图采样 + 高对比文字反色工具。
 */
import { defaultTo } from 'es-toolkit/compat'
import { isNil, isNotNil } from 'es-toolkit/predicate'

export interface ColorableTag {
  color?: string
  isManualColor?: boolean
  isFixed?: boolean
  isHidden?: boolean
  fill?: string
  baseFill?: string
  parentId?: number | string
}

export interface GradientStop {
  color: string
  per: number
}

export interface LinearGradientSpec {
  deg: number
  stops: GradientStop[]
}

export interface GradientBitmap {
  data: Uint8Array
  width: number
  height: number
}

export function hexToRgb(hex: string): [number, number, number] {
  const m = /^#?([0-9a-f]{6})$/i.exec(hex.trim())
  if (isNil(m)) return [0, 0, 0]
  const v = Number.parseInt(m[1], 16)
  return [(v >> 16) & 0xff, (v >> 8) & 0xff, v & 0xff]
}

function rgbToHex(r: number, g: number, b: number): string {
  const s = (n: number) => Math.round(n).toString(16).padStart(2, '0')
  return `#${s(r)}${s(g)}${s(b)}`
}

/** 计算背景色对应的高对比文字颜色（纯色背景框自动反白/深色用） */
export function pickContrastTextColor(bgHex: string): string {
  const [r, g, b] = hexToRgb(bgHex)
  const luminance = (0.299 * r + 0.587 * g + 0.114 * b) / 255
  return luminance > 0.62 ? '#1e293b' : '#ffffff'
}

/** 颜色组随机取色 */
export function applyPaletteColors(
  palette: readonly string[],
  tags: ColorableTag[],
  random: () => number = Math.random,
): void {
  if (palette.length === 0) return
  const last = palette.length - 1
  for (const t of tags) {
    if (t.isFixed || t.isManualColor || t.isHidden) continue
    if (isNotNil(t.color) && t.color !== 'auto') {
      t.fill = t.color
    } else {
      t.fill = palette[Math.floor(random() * (last + 1))]
    }
  }
}

/** 默认恢复放置期区域平均色 */
export function applyDefaultMaskColors(tags: ColorableTag[]): void {
  for (const t of tags) {
    if (t.isFixed || t.isManualColor || t.isHidden || isNil(t.baseFill)) continue
    t.fill = isNotNil(t.color) && t.color !== 'auto' ? t.color : t.baseFill
  }
}

/** CSS 角度语义（0°=向上，顺时针）→ 过矩形中心的最长线端点 */
export function gradientEndpoints(
  degRaw: number,
  width = 150,
  height = 100,
): [[number, number], [number, number]] {
  const w = width
  const h = height
  let deg = defaultTo(degRaw, 0)
  if (deg < 0) {
    if (deg < -360) deg %= 360
    deg = 360 + deg
  }
  deg += 90
  if (deg > 360) deg %= 360

  const rad = Math.PI / 180
  const abs = Math.abs
  const tan = Math.tan
  const diag = Math.atan2(h, w) / rad
  const u = (v: number) => Math.trunc(v)

  if (deg <= 90 && deg > diag) {
    const l = w / 2 - abs(h / 2 / tan((deg - 360) * rad))
    return [[u(w - l), u(h)], [u(l), 0]]
  }
  if (deg <= diag + 90 && deg > 90) {
    const l = w / 2 - abs((tan((deg - 90) * rad) * h) / 2)
    return [[u(l), u(h)], [u(w - l), 0]]
  }
  if (deg <= 180 && deg > diag + 90) {
    const m = h / 2 - abs(w / 2 / tan((deg - 90) * rad))
    return [[0, u(h - m)], [u(w), u(m)]]
  }
  if (deg <= diag + 180 && deg > 180) {
    const m = h / 2 - abs((tan((deg - 180) * rad) * w) / 2)
    return [[0, u(m)], [u(w), u(h - m)]]
  }
  if (deg <= 270 && deg > diag + 180) {
    const l = w / 2 - abs(h / 2 / tan((deg - 180) * rad))
    return [[u(l), 0], [u(w - l), u(h)]]
  }
  if (deg <= diag + 270 && deg > 270) {
    const l = w / 2 - abs((tan((deg - 270) * rad) * h) / 2)
    return [[u(w - l), 0], [u(l), u(h)]]
  }
  if (deg <= 360 && deg > diag + 270) {
    const m = h / 2 - abs((tan((360 - deg) * rad) * w) / 2)
    return [[u(w), u(m)], [0, u(h - m)]]
  }
  const m = h / 2 - abs((tan((deg - 360) * rad) * w) / 2)
  return [[u(w), u(h - m)], [0, u(m)]]
}

function stopsInterp(stops: GradientStop[], t: number): [number, number, number] {
  const ss = [...stops].sort((a, b) => a.per - b.per)
  if (t <= ss[0].per) return hexToRgb(ss[0].color)
  if (t >= ss[ss.length - 1].per) return hexToRgb(ss[ss.length - 1].color)
  for (let i = 0; i < ss.length - 1; i += 1) {
    const a = ss[i]
    const b = ss[i + 1]
    if (t >= a.per && t <= b.per) {
      const f = b.per === a.per ? 0 : (t - a.per) / (b.per - a.per)
      const ca = hexToRgb(a.color)
      const cb = hexToRgb(b.color)
      return [
        ca[0] + (cb[0] - ca[0]) * f,
        ca[1] + (cb[1] - ca[1]) * f,
        ca[2] + (cb[2] - ca[2]) * f,
      ]
    }
  }
  return hexToRgb(ss[ss.length - 1].color)
}

export function renderGradientBitmap(
  spec: LinearGradientSpec,
  width: number,
  height: number,
): GradientBitmap {
  const [[x0, y0], [x1, y1]] = gradientEndpoints(spec.deg, width, height)
  const data = new Uint8Array(width * height * 4)
  const dx = x1 - x0
  const dy = y1 - y0
  const len2 = dx * dx + dy * dy
  for (let y = 0; y < height; y += 1) {
    for (let x = 0; x < width; x += 1) {
      const t = len2 === 0 ? 0 : ((x - x0) * dx + (y - y0) * dy) / len2
      const [r, g, b] = stopsInterp(spec.stops, Math.max(0, Math.min(1, t)) * 100)
      const i = (y * width + x) * 4
      data[i] = r
      data[i + 1] = g
      data[i + 2] = b
      data[i + 3] = 255
    }
  }
  return { data, width, height }
}

export function averageBoxColor(
  box: { x: number; y: number; width: number; height: number },
  bmp: GradientBitmap,
  fallback: string,
): string {
  let r = 0
  let g = 0
  let b = 0
  let n = 0
  for (let x = Math.floor(box.x); x < box.x + box.width; x += 1) {
    for (let y = Math.floor(box.y); y < box.y + box.height; y += 1) {
      if (x < 0 || y < 0 || x >= bmp.width || y >= bmp.height) continue
      const i = (y * bmp.width + x) * 4
      if (bmp.data[i + 3] > 0x7f) {
        r += bmp.data[i]
        g += bmp.data[i + 1]
        b += bmp.data[i + 2]
        n += 1
      }
    }
  }
  return n > 0 ? rgbToHex(r / n, g / n, b / n) : fallback
}

export function applyGradientLinearColors(
  spec: LinearGradientSpec,
  width: number,
  height: number,
  tags: ColorableTag[],
  tagBoxes: Array<{ x: number; y: number; width: number; height: number }>,
): GradientBitmap {
  const bmp = renderGradientBitmap(spec, width, height)
  const cache: Record<string, string> = {}
  tags.forEach((t, i) => {
    if (t.isHidden || t.isManualColor || t.isFixed) return
    if (isNotNil(t.color) && t.color !== 'auto') {
      t.fill = t.color
      return
    }
    const key = String(defaultTo(t.parentId, i))
    if (isNil(cache[key])) {
      cache[key] = averageBoxColor(tagBoxes[i], bmp, '#FFFFFF')
    }
    t.fill = cache[key]
  })
  return bmp
}
