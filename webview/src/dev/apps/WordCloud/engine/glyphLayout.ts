/**
 * 字形跑道排版、区域平均取色与面积比透明度权重。
 */
import { isNil, isNotNil } from 'es-toolkit/predicate'

export interface GlyphMetric {
  id: number | string
  bbox: { minX: number; maxX: number; minY: number; maxY: number }
  outline?: string
}

export interface GlyphPosition {
  xOffset: number
  yOffset: number
  xAdvance: number
  yAdvance: number
}

export interface GlyphRun {
  glyphs: GlyphMetric[]
  positions: GlyphPosition[]
  fontId?: string
}

export interface PlacedGlyph {
  glyphObj: GlyphMetric
  glyph: string
  x: number
  y: number
  path?: string
}

export interface GlyphLayout {
  bbox: { x: number; y: number; width: number; height: number; ratio: number }
  glyphs: PlacedGlyph[]
}

export function layoutGlyphRuns(runs: GlyphRun[], fontId: string): GlyphLayout {
  if (isNil(runs) || runs.length === 0) {
    return { bbox: { x: 0, y: 0, width: 0, height: 0, ratio: 0 }, glyphs: [] }
  }
  const glyphs: PlacedGlyph[] = []
  let penX = 0
  let penY = 0
  let bb: { x: number; y: number; xMax: number; yMax: number } | null = null

  for (const run of runs) {
    const runFontId = isNotNil(run.fontId) ? run.fontId : fontId
    for (let k = 0; k < run.glyphs.length; k += 1) {
      const g = run.glyphs[k]
      const p = run.positions[k]
      if (isNil(g) || isNil(p) || isNil(g.bbox)) continue
      const xMin = Math.trunc(g.bbox.minX)
      const xMax = Math.trunc(g.bbox.maxX)
      const yMin = Math.trunc(g.bbox.minY)
      const yMax = Math.trunc(g.bbox.maxY)
      const x = penX + p.xOffset
      const y = penY + p.yOffset
      glyphs.push({ glyphObj: g, glyph: `${runFontId}.${g.id}`, x, y: -y, path: g.outline })
      const cand = { x: xMin + x, y: yMin + y, xMax: xMax + x, yMax: yMax + y }
      bb = isNotNil(bb)
        ? {
            x: Math.min(bb.x, cand.x),
            y: Math.min(bb.y, cand.y),
            xMax: Math.max(bb.xMax, cand.xMax),
            yMax: Math.max(bb.yMax, cand.yMax),
          }
        : cand
      penX += p.xAdvance
      penY += p.yAdvance
    }
  }

  if (isNil(bb)) return { bbox: { x: 0, y: 0, width: 0, height: 0, ratio: 0 }, glyphs }
  const width = bb.xMax - bb.x
  const height = bb.yMax - bb.y
  return {
    bbox: { x: bb.x, y: -bb.yMax, width, height, ratio: height > 0 ? width / height : 1 },
    glyphs,
  }
}

function hexByte(v: number): string {
  const s = Math.round(v).toString(16)
  return (s.length === 1 ? '0' : '') + s
}

/** bbox 区域内在遮罩上求 alpha > 127 像素的平均色（返回无 # 的 6 位 hex） */
export function averageRegionColor(
  box: { x: number; y: number; width: number; height: number },
  mask: { data: Uint8Array; width: number },
  fallback: string,
): string {
  let r = 0
  let g = 0
  let b = 0
  let n = 0
  const maxY = Math.floor(mask.data.length / (mask.width * 4))
  for (let x = Math.floor(box.x); x < box.x + box.width; x += 1) {
    for (let y = Math.floor(box.y); y < box.y + box.height; y += 1) {
      if (x < 0 || y < 0 || x >= mask.width || y >= maxY) continue
      const i = (y * mask.width + x) * 4
      if (mask.data[i + 3] > 0x7f) {
        r += mask.data[i]
        g += mask.data[i + 1]
        b += mask.data[i + 2]
        n += 1
      }
    }
  }
  return n > 0 ? hexByte(r / n) + hexByte(g / n) + hexByte(b / n) : fallback
}

/** 颜色突出程度（面积比透明度权重） */
export function matrixAreaWeight(a: number, b: number, n = 12): number {
  if (n === 0 || a <= 0) return 1
  return Math.max(Math.pow(b / a, n / 200), 0.2)
}
