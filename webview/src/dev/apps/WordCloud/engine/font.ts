/**
 * 词云矢量字体管线：
 * - 运行时按需动态 import('fontkit')，未访问词云页时 0 字节加载；
 * - 无缝直连 guohub-fonts 五层 CDN：单文件 .woff2 直解，中文分片字体按当前词表实际字符
 *   按 unicode-range 仅下载命中的极小分片（几百 KB 替代 20MB 整包），并原生支持可变字体 wght 粗细轴；
 * - 同步支持用户上传任意本地 .ttf / .otf / .woff2 字体文件；
 * - 完整支持横排、真竖排（stackVertical）以及书法田字格/米字格均分方格排布（stackHorizontalGrid）。
 */
import { defaultTo } from 'es-toolkit/compat'
import { isFunction, isNil, isNotNil, isNumber } from 'es-toolkit/predicate'
import { WEBFONT_CDN_SOURCES, WEBFONT_REGISTRY } from '@guohub8080/expub-suitekit/webfont'
import { layoutGlyphRuns, type GlyphLayout, type GlyphRun, type PlacedGlyph } from './glyphLayout'
import { stackHorizontalGrid, stackVertical } from './vertical'

interface FontkitPathCommand {
  command: string
  args: number[]
}

interface FontkitGlyph {
  id: number
  bbox: { minX: number; minY: number; maxX: number; maxY: number }
  path: { commands: FontkitPathCommand[] }
}

interface FontkitGlyphPosition {
  xOffset: number
  yOffset: number
  xAdvance: number
  yAdvance: number
}

interface FontkitFont {
  unitsPerEm: number
  variationAxes?: Record<string, { min: number; default: number; max: number }>
  getVariation?: (coords: Record<string, number>) => FontkitFont
  glyphForCodePoint: (codePoint: number) => FontkitGlyph
  layout: (text: string) => {
    glyphs: FontkitGlyph[]
    positions: FontkitGlyphPosition[]
  }
}

interface FontkitModule {
  create: (buffer: Uint8Array) => FontkitFont
}

interface UnicodeRange {
  start: number
  end: number
}

interface CssFaceEntry {
  url: string
  ranges: UnicodeRange[]
}

/** 词云可用字体实例（支持单文件字体与 guohub-fonts 分片组合字体） */
export interface LoadedWordFont {
  key: string
  label: string
  unitsPerEm: number
  xheight: number | undefined
  /** 单文件字体实例；分片字体为 null */
  singleFont: FontkitFont | null
  /** 分片字体：unicode-range 条目表与已加载子字体映射 */
  faces: CssFaceEntry[]
  loadedFaces: Map<string, FontkitFont>
}

export interface TagMeasurement {
  bbox: { x: number; y: number; width: number; height: number; ratio: number }
  glyphs: PlacedGlyph[]
  xheight?: number
  cellSize?: number
  charCount?: number
}

export interface MeasureTextOptions {
  isVertical?: boolean
  isGridBox?: boolean
  fontWeight?: number
  fontKey?: string
}

let fontkitPromise: Promise<FontkitModule> | null = null
const fontRegistryCache = new Map<string, LoadedWordFont>()
const cssFaceIndexCache = new Map<string, Promise<CssFaceEntry[]>>()
const faceBufferCache = new Map<string, Promise<FontkitFont>>()
const variationCache = new WeakMap<FontkitFont, Map<number, FontkitFont>>()

async function ensureFontkit(): Promise<FontkitModule> {
  if (isNil(fontkitPromise)) {
    fontkitPromise = import('fontkit') as unknown as Promise<FontkitModule>
  }
  return fontkitPromise
}

/** 字形路径 → SVG path d 串（y 取负） */
export function glyphOutline(glyph: FontkitGlyph): string {
  let d = ''
  for (const c of glyph.path.commands) {
    switch (c.command) {
      case 'moveTo':
        d += `M ${c.args[0]} ${-c.args[1]} `
        break
      case 'lineTo':
        d += `L ${c.args[0]} ${-c.args[1]} `
        break
      case 'bezierCurveTo':
        d += `C ${c.args[0]} ${-c.args[1]} ${c.args[2]} ${-c.args[3]} ${c.args[4]} ${-c.args[5]} `
        break
      case 'quadraticCurveTo':
        d += `Q ${c.args[0]} ${-c.args[1]} ${c.args[2]} ${-c.args[3]} `
        break
      case 'closePath':
        d += 'Z '
        break
      default:
        break
    }
  }
  return d.trim()
}

function parseUnicodeRanges(raw: string): UnicodeRange[] {
  const ranges: UnicodeRange[] = []
  for (const part of raw.split(',')) {
    const token = part.trim().toUpperCase()
    if (!token.startsWith('U+')) continue
    const body = token.slice(2)
    if (body.includes('?')) {
      const start = Number.parseInt(body.replace(/\?/g, '0'), 16)
      const end = Number.parseInt(body.replace(/\?/g, 'F'), 16)
      if (Number.isFinite(start) && Number.isFinite(end)) ranges.push({ start, end })
    } else if (body.includes('-')) {
      const [a, b] = body.split('-')
      const start = Number.parseInt(a, 16)
      const end = Number.parseInt(b, 16)
      if (Number.isFinite(start) && Number.isFinite(end)) ranges.push({ start, end })
    } else {
      const cp = Number.parseInt(body, 16)
      if (Number.isFinite(cp)) ranges.push({ start: cp, end: cp })
    }
  }
  return ranges
}

function parseCssFontFaces(cssText: string, cssUrl: string): CssFaceEntry[] {
  const faces: CssFaceEntry[] = []
  const blockRe = /@font-face\s*\{([^}]*)\}/gi
  let match: RegExpExecArray | null = blockRe.exec(cssText)
  while (isNotNil(match)) {
    const block = match[1]
    // 跳过斜体块，只保留常规字型（避免同族多面重复拉取）
    const isItalic = /font-style\s*:\s*italic/i.test(block)
    if (!isItalic) {
      const urlMatch = /url\(\s*['"]?([^'")]+)['"]?\s*\)/i.exec(block)
      if (isNotNil(urlMatch)) {
        const resolvedUrl = new URL(urlMatch[1], cssUrl).href
        const rangeMatch = /unicode-range\s*:\s*([^;]+)/i.exec(block)
        const ranges = isNotNil(rangeMatch)
          ? parseUnicodeRanges(rangeMatch[1])
          : [{ start: 0, end: 0x10ffff }]
        faces.push({ url: resolvedUrl, ranges })
      }
    }
    match = blockRe.exec(cssText)
  }
  return faces
}

async function fetchTextWithCdnFallback(relativePath: string): Promise<{ text: string; url: string }> {
  let lastError: unknown = void 0
  for (const base of WEBFONT_CDN_SOURCES) {
    const url = `${base}/${relativePath}`
    try {
      const res = await fetch(url)
      if (res.ok) {
        return { text: await res.text(), url }
      }
    } catch (err) {
      lastError = err
    }
  }
  throw new Error(
    `[WordCloud] 无法从 guohub-fonts CDN 加载字体样式：${relativePath}${
      isNotNil(lastError) ? ` (${String(lastError)})` : ''
    }`,
  )
}

async function loadCssFaceIndex(familyKey: string): Promise<CssFaceEntry[]> {
  const existing = cssFaceIndexCache.get(familyKey)
  if (isNotNil(existing)) return existing

  const def = WEBFONT_REGISTRY[familyKey]
  if (isNil(def) || isNil(def.path)) {
    throw new Error(`[WordCloud] 未在 guohub-fonts 注册表找到字体：${familyKey}`)
  }

  const task = fetchTextWithCdnFallback(def.path).then(({ text, url }) =>
    parseCssFontFaces(text, url),
  )
  cssFaceIndexCache.set(familyKey, task)
  task.catch(() => {
    cssFaceIndexCache.delete(familyKey)
  })
  return task
}

async function loadFaceFont(url: string): Promise<FontkitFont> {
  const existing = faceBufferCache.get(url)
  if (isNotNil(existing)) return existing

  const task = (async () => {
    const [fk, res] = await Promise.all([ensureFontkit(), fetch(url)])
    if (!res.ok) {
      throw new Error(`[WordCloud] 字体分片下载失败 (${res.status})：${url}`)
    }
    const bytes = new Uint8Array(await res.arrayBuffer())
    return fk.create(bytes)
  })()

  faceBufferCache.set(url, task)
  task.catch(() => {
    faceBufferCache.delete(url)
  })
  return task
}

function matchFaceForCodePoint(faces: CssFaceEntry[], cp: number): CssFaceEntry | null {
  for (const face of faces) {
    for (const range of face.ranges) {
      if (cp >= range.start && cp <= range.end) return face
    }
  }
  return null
}

function resolveVariedFont(font: FontkitFont, fontWeight?: number): FontkitFont {
  if (
    !isNumber(fontWeight) ||
    fontWeight === 400 ||
    isNil(font.variationAxes) ||
    isNil(font.variationAxes.wght) ||
    !isFunction(font.getVariation)
  ) {
    return font
  }
  const axis = font.variationAxes.wght
  const clamped = Math.max(axis.min, Math.min(axis.max, Math.round(fontWeight)))
  let map = variationCache.get(font)
  if (isNil(map)) {
    map = new Map<number, FontkitFont>()
    variationCache.set(font, map)
  }
  const hit = map.get(clamped)
  if (isNotNil(hit)) return hit
  try {
    const varied = font.getVariation({ wght: clamped })
    map.set(clamped, varied)
    return varied
  } catch {
    return font
  }
}

function computeXHeight(font: FontkitFont): number | undefined {
  const xg = font.glyphForCodePoint(0x78)
  if (isNil(xg) || xg.id === 0) return void 0
  return xg.bbox.maxY - xg.bbox.minY
}

/**
 * 从 guohub-fonts CDN 按当前词表字符按需加载字体（已加载过的字符分片直接命中缓存）。
 */
export async function ensureGuohubWordFont(
  familyKey: string,
  label: string,
  requiredTexts: readonly string[],
): Promise<LoadedWordFont> {
  const faces = await loadCssFaceIndex(familyKey)
  let entry = fontRegistryCache.get(familyKey)
  if (isNil(entry)) {
    entry = {
      key: familyKey,
      label,
      unitsPerEm: 1000,
      xheight: void 0,
      singleFont: null,
      faces,
      loadedFaces: new Map<string, FontkitFont>(),
    }
    fontRegistryCache.set(familyKey, entry)
  }

  // 收集当前词表所有唯一码点 + 'x' (0x78，用于计算 xheight)
  const codePoints = new Set<number>([0x78])
  for (const text of requiredTexts) {
    for (const ch of text) {
      const cp = ch.codePointAt(0)
      if (isNotNil(cp)) codePoints.add(cp)
    }
  }

  const urlsToFetch = new Set<string>()
  for (const cp of codePoints) {
    const face = matchFaceForCodePoint(faces, cp)
    if (isNotNil(face) && !entry.loadedFaces.has(face.url)) {
      urlsToFetch.add(face.url)
    }
  }

  if (urlsToFetch.size > 0) {
    const fetched = await Promise.all(
      [...urlsToFetch].map(async (url) => {
        const font = await loadFaceFont(url)
        return { url, font }
      }),
    )
    for (const { url, font } of fetched) {
      entry.loadedFaces.set(url, font)
      if (entry.unitsPerEm === 1000 && font.unitsPerEm > 0) {
        entry.unitsPerEm = font.unitsPerEm
      }
      if (isNil(entry.xheight)) {
        const xh = computeXHeight(font)
        if (isNotNil(xh)) entry.xheight = xh
      }
    }
  }

  if (faces.length === 1 && entry.loadedFaces.size === 1) {
    entry.singleFont = defaultTo(entry.loadedFaces.get(faces[0].url), null)
  }

  return entry
}

/** 从用户本地上传的 .ttf / .otf / .woff2 二进制注册自定义字体 */
export async function registerCustomWordFont(
  key: string,
  label: string,
  buffer: ArrayBuffer | Uint8Array,
): Promise<LoadedWordFont> {
  const fk = await ensureFontkit()
  const bytes = buffer instanceof Uint8Array ? buffer : new Uint8Array(buffer)
  const font = fk.create(bytes)
  const entry: LoadedWordFont = {
    key,
    label,
    unitsPerEm: font.unitsPerEm > 0 ? font.unitsPerEm : 1000,
    xheight: computeXHeight(font),
    singleFont: font,
    faces: [],
    loadedFaces: new Map<string, FontkitFont>(),
  }
  fontRegistryCache.set(key, entry)
  return entry
}

export function getCachedWordFont(key: string): LoadedWordFont | undefined {
  return fontRegistryCache.get(key)
}

function resolveSubFontForChar(
  loaded: LoadedWordFont,
  ch: string,
  fallback: LoadedWordFont,
): { font: FontkitFont; subKey: string } | null {
  if (isNotNil(loaded.singleFont)) {
    const cp = ch.codePointAt(0)
    if (isNotNil(cp) && loaded.singleFont.glyphForCodePoint(cp).id !== 0) {
      return { font: loaded.singleFont, subKey: loaded.key }
    }
  } else {
    const cp = ch.codePointAt(0)
    if (isNotNil(cp)) {
      const face = matchFaceForCodePoint(loaded.faces, cp)
      if (isNotNil(face)) {
        const sub = loaded.loadedFaces.get(face.url)
        if (isNotNil(sub)) {
          return { font: sub, subKey: `${loaded.key}@${face.url.slice(-18)}` }
        }
      }
    }
  }

  // 若选了纯英文字体但词里含中文，自动无缝回退到主中文字体！
  if (fallback !== loaded) {
    return resolveSubFontForChar(fallback, ch, fallback)
  }

  // 兜底：若单一字体或首分片仍能出字形
  if (isNotNil(loaded.singleFont)) {
    return { font: loaded.singleFont, subKey: loaded.key }
  }
  const firstLoaded = loaded.loadedFaces.values().next().value
  if (isNotNil(firstLoaded)) {
    return { font: firstLoaded, subKey: loaded.key }
  }
  return null
}

function layoutSegmentWithSubFont(
  font: FontkitFont,
  text: string,
  fontWeight?: number,
): GlyphRun {
  const active = resolveVariedFont(font, fontWeight)
  const run = active.layout(text)
  return {
    glyphs: Array.from(run.glyphs).map((g) => ({
      id: g.id,
      bbox: g.bbox,
      outline: glyphOutline(g),
    })),
    positions: Array.from(run.positions).map((p) => ({
      xOffset: p.xOffset,
      yOffset: p.yOffset,
      xAdvance: p.xAdvance,
      yAdvance: p.yAdvance,
    })),
  }
}

/**
 * 文本测量与字形轮廓排版：
 * - 支持逐词字体切换（英文字体遇中文自动回退主中文字体）
 * - 支持可变字体 wght 粗细轴
 * - 支持普通横排、真竖排（stackVertical）、以及田字格/米字格均分方格排布
 */
export function measureText(
  primaryFont: LoadedWordFont,
  text: string,
  opts: MeasureTextOptions = {},
): TagMeasurement {
  const picked = isNotNil(opts.fontKey)
    ? defaultTo(fontRegistryCache.get(opts.fontKey), primaryFont)
    : primaryFont
  const weightTag = isNumber(opts.fontWeight) ? `w${opts.fontWeight}` : 'w400'

  if (opts.isVertical || opts.isGridBox) {
    const chars = Array.from(text)
    const perCharLayouts: GlyphLayout[] = []
    for (const ch of chars) {
      const resolved = resolveSubFontForChar(picked, ch, primaryFont)
      if (isNil(resolved)) continue
      const run = layoutSegmentWithSubFont(resolved.font, ch, opts.fontWeight)
      perCharLayouts.push(layoutGlyphRuns([run], `${resolved.subKey}.${weightTag}`))
    }
    const minCell = picked.unitsPerEm * (opts.isGridBox ? 1.15 : 1)
    if (opts.isVertical) {
      const stacked = stackVertical(
        perCharLayouts.map((l) => ({
          bbox: { x: l.bbox.x, y: l.bbox.y, width: l.bbox.width, height: l.bbox.height },
          glyphs: l.glyphs,
        })),
        minCell,
      )
      return {
        bbox: stacked.bbox,
        glyphs: stacked.glyphs,
        xheight: defaultTo(picked.xheight, primaryFont.xheight),
        cellSize: stacked.cellSize,
        charCount: stacked.charCount,
      }
    }
    const gridStacked = stackHorizontalGrid(
      perCharLayouts.map((l) => ({
        bbox: { x: l.bbox.x, y: l.bbox.y, width: l.bbox.width, height: l.bbox.height },
        glyphs: l.glyphs,
      })),
      minCell,
    )
    return {
      bbox: gridStacked.bbox,
      glyphs: gridStacked.glyphs,
      xheight: defaultTo(picked.xheight, primaryFont.xheight),
      cellSize: gridStacked.cellSize,
      charCount: gridStacked.charCount,
    }
  }

  // 横排：把同子字体连续字符合并为同一 run（保留字距 kerning）
  const runs: GlyphRun[] = []
  let curFont: FontkitFont | null = null
  let curSubKey = ''
  let curBuf = ''

  const flush = () => {
    if (isNil(curFont) || curBuf.length === 0) return
    const run = layoutSegmentWithSubFont(curFont, curBuf, opts.fontWeight)
    runs.push({ ...run, fontId: `${curSubKey}.${weightTag}` })
    curBuf = ''
  }

  for (const ch of text) {
    const resolved = resolveSubFontForChar(picked, ch, primaryFont)
    if (isNil(resolved)) continue
    if (curFont !== resolved.font) {
      flush()
      curFont = resolved.font
      curSubKey = resolved.subKey
    }
    curBuf += ch
  }
  flush()

  const laid = layoutGlyphRuns(runs, `${picked.key}.${weightTag}`)
  return {
    bbox: laid.bbox,
    glyphs: laid.glyphs,
    xheight: defaultTo(picked.xheight, primaryFont.xheight),
  }
}
