/**
 * 字形路径精确栅格化（扫描线填充 + 自研 fillCounters 镂空实心填充 + 矩形快速占位）。
 */
import { applyPoint, type Mat } from './matrix'

export type PathTokens = string[]

/** 路径 token → 多边形环列表（贝塞尔展平 16 段） */
export function flattenPath(tokens: PathTokens): number[][] {
  const rings: number[][] = []
  let ring: number[] = []
  let cx = 0
  let cy = 0
  let sx = 0
  let sy = 0
  const N = 16
  const push = (x: number, y: number) => ring.push(x, y)

  for (let i = 0; i < tokens.length; i += 1) {
    const t = tokens[i]
    const num = (j: number) => Number.parseFloat(tokens[j])
    switch (t) {
      case 'M':
        if (ring.length >= 6) rings.push(ring)
        ring = []
        cx = num(++i)
        cy = num(++i)
        sx = cx
        sy = cy
        push(cx, cy)
        break
      case 'm':
        if (ring.length >= 6) rings.push(ring)
        ring = []
        cx += num(++i)
        cy += num(++i)
        sx = cx
        sy = cy
        push(cx, cy)
        break
      case 'L':
        cx = num(++i)
        cy = num(++i)
        push(cx, cy)
        break
      case 'l':
        cx += num(++i)
        cy += num(++i)
        push(cx, cy)
        break
      case 'H':
        cx = num(++i)
        push(cx, cy)
        break
      case 'h':
        cx += num(++i)
        push(cx, cy)
        break
      case 'V':
        cy = num(++i)
        push(cx, cy)
        break
      case 'v':
        cy += num(++i)
        push(cx, cy)
        break
      case 'C': {
        const x1 = num(++i)
        const y1 = num(++i)
        const x2 = num(++i)
        const y2 = num(++i)
        const x3 = num(++i)
        const y3 = num(++i)
        for (let k = 1; k <= N; k += 1) {
          const u = k / N
          const a = (1 - u) * (1 - u) * (1 - u)
          const b = 3 * u * (1 - u) * (1 - u)
          const c = 3 * u * u * (1 - u)
          const d = u * u * u
          push(a * cx + b * x1 + c * x2 + d * x3, a * cy + b * y1 + c * y2 + d * y3)
        }
        cx = x3
        cy = y3
        break
      }
      case 'c': {
        const x1 = cx + num(++i)
        const y1 = cy + num(++i)
        const x2 = cx + num(++i)
        const y2 = cy + num(++i)
        const x3 = cx + num(++i)
        const y3 = cy + num(++i)
        for (let k = 1; k <= N; k += 1) {
          const u = k / N
          const a = (1 - u) * (1 - u) * (1 - u)
          const b = 3 * u * (1 - u) * (1 - u)
          const c = 3 * u * u * (1 - u)
          const d = u * u * u
          push(a * cx + b * x1 + c * x2 + d * x3, a * cy + b * y1 + c * y2 + d * y3)
        }
        cx = x3
        cy = y3
        break
      }
      case 'Q': {
        const x1 = num(++i)
        const y1 = num(++i)
        const x2 = num(++i)
        const y2 = num(++i)
        for (let k = 1; k <= N; k += 1) {
          const u = k / N
          const a = (1 - u) * (1 - u)
          const b = 2 * u * (1 - u)
          const c = u * u
          push(a * cx + b * x1 + c * x2, a * cy + b * y1 + c * y2)
        }
        cx = x2
        cy = y2
        break
      }
      case 'q': {
        const x1 = cx + num(++i)
        const y1 = cy + num(++i)
        const x2 = cx + num(++i)
        const y2 = cy + num(++i)
        for (let k = 1; k <= N; k += 1) {
          const u = k / N
          const a = (1 - u) * (1 - u)
          const b = 2 * u * (1 - u)
          const c = u * u
          push(a * cx + b * x1 + c * x2, a * cy + b * y1 + c * y2)
        }
        cx = x2
        cy = y2
        break
      }
      case 'Z':
      case 'z':
        push(sx, sy)
        break
      default:
        break
    }
  }
  if (ring.length >= 6) rings.push(ring)
  return rings
}

/** 实体填充：每个环独立扫描 OR 合并（字形封闭洞 O/口/回 也计入占用） */
export function fillPolygonsSolid(
  rings: number[][],
  m: Mat,
  occupancy: Uint8Array,
  tw: number,
  th: number,
): void {
  const polys = rings.map((ring) => {
    const pts: Array<{ x: number; y: number }> = []
    for (let i = 0; i < ring.length; i += 2) {
      pts.push(applyPoint({ x: ring[i], y: ring[i + 1] }, m))
    }
    return pts
  })
  for (const poly of polys) {
    let yMin = Infinity
    let yMax = -Infinity
    for (const v of poly) {
      if (v.y < yMin) yMin = v.y
      if (v.y > yMax) yMax = v.y
    }
    if (!Number.isFinite(yMin)) continue
    const y0 = Math.max(0, Math.floor(yMin))
    const y1 = Math.min(th - 1, Math.ceil(yMax))
    const xs: number[] = []
    for (let y = y0; y <= y1; y += 1) {
      const sy = y + 0.5
      xs.length = 0
      for (let i = 0, j = poly.length - 1; i < poly.length; j = i++) {
        const a = poly[j]
        const b = poly[i]
        if ((a.y <= sy && b.y > sy) || (b.y <= sy && a.y > sy)) {
          xs.push(a.x + ((sy - a.y) / (b.y - a.y)) * (b.x - a.x))
        }
      }
      if (xs.length < 2) continue
      xs.sort((p, q) => p - q)
      for (let k = 0; k + 1 < xs.length; k += 2) {
        const xa = Math.max(0, Math.ceil(xs[k] - 0.5))
        const xb = Math.min(tw - 1, Math.floor(xs[k + 1] - 0.5))
        for (let x = xa; x <= xb; x += 1) occupancy[y * tw + x] = 0xff
      }
    }
  }
}

/** 偶奇规则扫描线填充 */
export function fillPolygons(
  rings: number[][],
  m: Mat,
  occupancy: Uint8Array,
  tw: number,
  th: number,
): void {
  const polys = rings.map((r) => {
    const pts: Array<{ x: number; y: number }> = []
    for (let i = 0; i < r.length; i += 2) {
      pts.push(applyPoint({ x: r[i], y: r[i + 1] }, m))
    }
    return pts
  })
  let yMin = Infinity
  let yMax = -Infinity
  for (const p of polys) {
    for (const v of p) {
      if (v.y < yMin) yMin = v.y
      if (v.y > yMax) yMax = v.y
    }
  }
  if (!Number.isFinite(yMin)) return
  const y0 = Math.max(0, Math.floor(yMin))
  const y1 = Math.min(th - 1, Math.ceil(yMax))
  const xs: number[] = []
  for (let y = y0; y <= y1; y += 1) {
    const sy = y + 0.5
    xs.length = 0
    for (const poly of polys) {
      for (let i = 0, j = poly.length - 1; i < poly.length; j = i++) {
        const a = poly[j]
        const b = poly[i]
        if ((a.y <= sy && b.y > sy) || (b.y <= sy && a.y > sy)) {
          xs.push(a.x + ((sy - a.y) / (b.y - a.y)) * (b.x - a.x))
        }
      }
    }
    if (xs.length < 2) continue
    xs.sort((p, q) => p - q)
    for (let k = 0; k + 1 < xs.length; k += 2) {
      const xa = Math.max(0, Math.ceil(xs[k] - 0.5))
      const xb = Math.min(tw - 1, Math.floor(xs[k + 1] - 0.5))
      for (let x = xa; x <= xb; x += 1) occupancy[y * tw + x] = 0xff
    }
  }
}

/** 轴对齐矩形快速占位 */
export function fillRectOccupancy(
  x: number,
  y: number,
  w: number,
  h: number,
  occupancy: Uint8Array,
  tw: number,
  th: number,
): void {
  const x0 = Math.max(0, Math.floor(x))
  const y0 = Math.max(0, Math.floor(y))
  const x1 = Math.min(tw - 1, Math.ceil(x + w))
  const y1 = Math.min(th - 1, Math.ceil(y + h))
  for (let yy = y0; yy <= y1; yy += 1) {
    for (let xx = x0; xx <= x1; xx += 1) occupancy[yy * tw + xx] = 0xff
  }
}
