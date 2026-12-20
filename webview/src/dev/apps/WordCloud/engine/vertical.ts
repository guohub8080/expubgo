/**
 * 竖排每字一格居中堆叠算法。
 */
import { defaultTo } from 'es-toolkit/compat'

export interface StackGlyph {
  x: number
  y: number
}

export interface StackRun<TGlyph extends StackGlyph = StackGlyph> {
  bbox: { x?: number; y?: number; width?: number; height?: number }
  glyphs: TGlyph[]
}

export interface VerticalStackResult<TGlyph extends StackGlyph = StackGlyph> {
  bbox: { x: number; y: number; width: number; height: number; ratio: number }
  glyphs: TGlyph[]
  cellSize: number
  charCount: number
  isVertical: true
}

export function stackVertical<TGlyph extends StackGlyph>(
  runs: Array<StackRun<TGlyph>>,
  minCell = 0,
): VerticalStackResult<TGlyph> {
  const hasAnyGlyph = runs.some((r) => r.glyphs.length > 0)
  if (!hasAnyGlyph) {
    return {
      bbox: { x: 0, y: 0, width: 0, height: 0, ratio: 0 },
      glyphs: [],
      cellSize: 0,
      charCount: 0,
      isVertical: true,
    }
  }
  const cell = runs.reduce(
    (m, r) => Math.max(m, defaultTo(r.bbox.width, 0), defaultTo(r.bbox.height, 0)),
    minCell,
  )
  const glyphs: TGlyph[] = []
  runs.forEach((run, i) => {
    const dx = (cell - defaultTo(run.bbox.width, 0)) / 2 - defaultTo(run.bbox.x, 0)
    const dy = i * cell + (cell - defaultTo(run.bbox.height, 0)) / 2 - defaultTo(run.bbox.y, 0)
    for (const g of run.glyphs) {
      glyphs.push({ ...g, x: g.x + dx, y: g.y + dy })
    }
  })
  return {
    bbox: { x: 0, y: 0, width: cell, height: cell * runs.length, ratio: 1 / runs.length },
    glyphs,
    cellSize: cell,
    charCount: runs.length,
    isVertical: true,
  }
}

/** 横排等宽方格居中排布（用于书法田字格 / 米字格背景框） */
export function stackHorizontalGrid<TGlyph extends StackGlyph>(
  runs: Array<StackRun<TGlyph>>,
  minCell = 0,
): {
  bbox: { x: number; y: number; width: number; height: number; ratio: number }
  glyphs: TGlyph[]
  cellSize: number
  charCount: number
} {
  const hasAnyGlyph = runs.some((r) => r.glyphs.length > 0)
  if (!hasAnyGlyph) {
    return {
      bbox: { x: 0, y: 0, width: 0, height: 0, ratio: 0 },
      glyphs: [],
      cellSize: 0,
      charCount: 0,
    }
  }
  const cell = runs.reduce(
    (m, r) => Math.max(m, defaultTo(r.bbox.width, 0), defaultTo(r.bbox.height, 0)),
    minCell,
  )
  const glyphs: TGlyph[] = []
  runs.forEach((run, i) => {
    const dx = i * cell + (cell - defaultTo(run.bbox.width, 0)) / 2 - defaultTo(run.bbox.x, 0)
    const dy = (cell - defaultTo(run.bbox.height, 0)) / 2 - defaultTo(run.bbox.y, 0)
    for (const g of run.glyphs) {
      glyphs.push({ ...g, x: g.x + dx, y: g.y + dy })
    }
  })
  return {
    bbox: { x: 0, y: 0, width: cell * runs.length, height: cell, ratio: runs.length },
    glyphs,
    cellSize: cell,
    charCount: runs.length,
  }
}
