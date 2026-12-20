/**
 * 词云核心布局引擎（FaithfulEngine）：
 * - 完整迁移自 wordcraft：遮罩预处理 / 边缘模式 / 对角线化居中 / Za 多角度预生成 /
 *   最大空白矩形直方图搜索 / 比例链字号解算 / 随机抖动 / 精确字形轮廓扫描线碰撞 + fillCounters 镂空防钻词；
 * - 新增：单词背景框（bgBox: 'none' | 'solid' | 'grid'），碰撞占位直接纳入背景框包围盒，
 *   支持纯色圆角底框与书法田字格/米字格。
 */
import { defaultTo } from 'es-toolkit/compat'
import { isNil, isNotNil, isNumber } from 'es-toolkit/predicate'
import type { WordBgBox } from '../types'
import { applyEdgeFilter } from './edges'
import { measureText, type LoadedWordFont, type TagMeasurement } from './font'
import { largestFreeRect } from './freeRect'
import { averageRegionColor } from './glyphLayout'
import {
  alphaBBox,
  applyMaskFilter,
  insidePixelCount,
  type MaskBitmap,
  type MaskFilterOptions,
} from './mask'
import { mul, scale as matScale, transformBBox, translate, type Mat } from './matrix'
import { fillPolygons, fillPolygonsSolid, fillRectOccupancy, flattenPath } from './raster'
import { buildRotatedMask, rotateOccupancy, type RotatedMask } from './rotatedMask'

export interface EngineTagInput {
  id: string | number
  text: string
  weight?: number
  angle?: number
  color?: string
  bgBox?: WordBgBox
  isVertical?: boolean
  isRepeat?: boolean
  isLocked?: boolean
  fontWeight?: number
  fontFamily?: string
}

export interface EngineOptions {
  angles?: number[]
  /** -1 = 自动铺满 */
  tagsAmount?: number
  density?: number
  drawSize?: number
  mode?: 'default' | 'strict' | 'max'
  maxTagSize?: number
  shapeSquareThreshold?: number
  autoTagsAmountMin?: number
  autoTagsAmountMax?: number
  placementMode?: number
  fallbackColor?: string
  random?: () => number
  imgfilter?: MaskFilterOptions
  onProgress?: (pct: number) => void
  timeLimitMs?: number
  repeatRounds?: number
  sizeScale?: number
  /** 自研增强：字形封闭洞（O/口/回）禁放词 */
  isFillCounters?: boolean
}

interface NormTag {
  id: string | number
  text: string
  weight: number
  angle?: number
  color?: string
  bgBox?: WordBgBox
  isRepeat: boolean
  isVertical: boolean
  isLocked: boolean
  fontWeight?: number
  fontFamily?: string
}

export interface PlacedTagFrame {
  kind: 'solid' | 'grid'
  x: number
  y: number
  width: number
  height: number
  radius: number
  bgColor?: string
  borderColor?: string
  gridStyle?: 'tian' | 'mi'
  cellCount: number
  isVertical: boolean
}

export interface PlacedTag {
  id: string | number
  text: string
  weight: number
  angle: number
  fill: string
  /** 词级强制颜色（非 auto 且未解锁时保留） */
  explicitColor?: string
  isLocked: boolean
  matrix: Mat
  bbox: TagMeasurement['bbox']
  glyphs: TagMeasurement['glyphs']
  outlines: Record<string, string>
  fontWeight?: number
  fontFamily?: string
  isVertical: boolean
  frame?: PlacedTagFrame
}

export interface EngineResult {
  tags: PlacedTag[]
  viewBox: { x: number; y: number; width: number; height: number }
  placedSquare: number
  totalSquare: number
  placedCount: number
  isCannotMore: boolean
  colorMap: Record<string, number>
  occRatio: number
}

const DEFAULT_MAX_TAG_SIZE = 0.00753078644236347

function computePlacementFrame(
  m: TagMeasurement,
  bgBox: WordBgBox | undefined,
  isVertical: boolean,
): PlacedTagFrame | undefined {
  if (isNil(bgBox) || bgBox.kind === 'none') return void 0
  if (bgBox.kind === 'grid') {
    const cellCount = Math.max(1, defaultTo(m.charCount, 1))
    return {
      kind: 'grid',
      x: m.bbox.x,
      y: m.bbox.y,
      width: m.bbox.width,
      height: m.bbox.height,
      radius: 0,
      bgColor: bgBox.bgColor,
      borderColor: bgBox.borderColor,
      gridStyle: defaultTo(bgBox.gridStyle, 'tian'),
      cellCount,
      isVertical,
    }
  }
  // solid 纯色背景框：四周均匀内边距 + 圆角
  const shortSide = Math.min(m.bbox.width, m.bbox.height)
  const padX = isVertical ? shortSide * 0.16 : shortSide * 0.24
  const padY = isVertical ? shortSide * 0.22 : shortSide * 0.16
  const fw = m.bbox.width + padX * 2
  const fh = m.bbox.height + padY * 2
  const radiusRatio = defaultTo(bgBox.radiusRatio, 0.14)
  return {
    kind: 'solid',
    x: m.bbox.x - padX,
    y: m.bbox.y - padY,
    width: fw,
    height: fh,
    radius: Math.min(fw, fh) * radiusRatio,
    bgColor: bgBox.bgColor,
    borderColor: bgBox.borderColor,
    cellCount: 1,
    isVertical,
  }
}

export class FaithfulEngine {
  private readonly o: Required<
    Pick<
      EngineOptions,
      | 'density'
      | 'drawSize'
      | 'mode'
      | 'shapeSquareThreshold'
      | 'fallbackColor'
      | 'autoTagsAmountMin'
      | 'autoTagsAmountMax'
      | 'placementMode'
    >
  > &
    EngineOptions
  private readonly rnd: () => number

  private tags: NormTag[] = []
  private totalWeight = 0
  private mask: MaskBitmap | null = null
  private occupied: Uint8Array = new Uint8Array(0)
  private totalInsidePixels = 0
  private placedAreaSum = 0
  private skippedCount = 0
  private roundCount = 0
  private repeatRounds = 40
  private targetAmount = 0
  private isAutoMode = false
  private ladder: Array<{ scale: number; va: number }> = []
  private ladderIdx = 0
  private anglePool: number[] = []
  private rotatedMasks: Array<Map<number, RotatedMask>> = []
  private placedMetrics: Array<{ weight?: number; height: number }> = []
  private placed: PlacedTag[] = []
  private colorMap: Record<string, number> = {}
  private isCannotMore = false
  private isEnded = false
  private cursor = -1
  private isRepeatPhase = false
  private emptyRounds = 0
  private roundStartPlaced = 0
  private emittedCount = 0
  private outlineCache: Record<string, string> = {}
  private measureCache = new Map<string, TagMeasurement>()
  private unionBox: { x: number; y: number; a: number; c: number } | null = null
  private occCache = -1

  constructor(opts: EngineOptions = {}) {
    this.o = {
      density: 0.15,
      drawSize: 10,
      mode: 'default',
      shapeSquareThreshold: 0.75,
      fallbackColor: 'FFFFFF',
      autoTagsAmountMin: 100,
      autoTagsAmountMax: 250,
      placementMode: 0,
      ...opts,
    }
    this.rnd = defaultTo(opts.random, Math.random)
  }

  prepare(rawMask: MaskBitmap, tags: EngineTagInput[]): this {
    const o = this.o
    this.tags = tags
      .filter((t) => t.text.trim().length > 0)
      .map((t) => ({
        id: t.id,
        text: t.text.trim().slice(0, 255),
        weight: isNumber(t.weight) && t.weight > 0 ? t.weight : 1,
        angle: t.angle,
        color: t.color,
        bgBox: t.bgBox,
        isRepeat: t.isRepeat !== false,
        isVertical: t.isVertical === true,
        isLocked: t.isLocked === true,
        fontWeight: t.fontWeight,
        fontFamily: t.fontFamily,
      }))
      .map((t, i) => ({ t, i }))
      .sort((a, b) => (b.t.weight !== a.t.weight ? b.t.weight - a.t.weight : a.i - b.i))
      .map((e) => e.t)

    this.totalWeight = this.tags.reduce(
      (sum, t) => sum + (Number.parseInt(String(t.weight), 10) > 0 ? Number.parseInt(String(t.weight), 10) : 1),
      0,
    )
    this.repeatRounds = defaultTo(o.repeatRounds, 40)

    if (isNotNil(o.angles) && o.angles.length > 0) {
      this.anglePool = o.angles.slice()
    } else {
      this.anglePool = []
      for (let i = 0; i < 10; i += 1) {
        this.anglePool.push(Math.floor(180 * this.rnd() - 90 + 1))
      }
    }

    const uniqueAngles = [...this.anglePool]
    for (const t of this.tags) {
      if (isNumber(t.angle) && !uniqueAngles.includes(t.angle)) uniqueAngles.push(t.angle)
      if ((t.isVertical || t.bgBox?.kind === 'grid') && !uniqueAngles.includes(0)) {
        uniqueAngles.push(0)
      }
    }

    const amount = o.tagsAmount
    if (amount === -1) {
      this.isAutoMode = true
      this.targetAmount = this.tags.length
      this.ladder = [{ scale: 1, va: 0 }]
    } else {
      this.isAutoMode = false
      this.targetAmount = isNumber(amount) && amount > 0 ? amount : this.tags.length
      this.ladder = [{ scale: 1, va: 1 }]
    }

    // 遮罩滤镜 + 边缘检测 + bbox 裁剪外扩 2px + 非 0 角度对角线化居中
    const filtered: MaskBitmap = {
      data: new Uint8Array(rawMask.data),
      width: rawMask.width,
      height: rawMask.height,
    }
    const filterOpts = defaultTo(o.imgfilter, {})
    applyMaskFilter(filtered, filterOpts)
    if (isNumber(filterOpts.edges) && filterOpts.edges > 0) {
      applyEdgeFilter(filtered.data, filtered.width, filtered.height, filterOpts.edges)
    }

    const bb = alphaBBox(filtered)
    if (bb.width === 0 || bb.height === 0) {
      throw new Error('形状为空，无法识别，请尝试调高亮度阈值或更换轮廓更清晰的图形')
    }
    const bx = Math.max(bb.x - 2, 0)
    const by = Math.max(bb.y - 2, 0)
    const bw = Math.min(bb.width + 4, filtered.width - bx)
    const bh = Math.min(bb.height + 4, filtered.height - by)
    const hasRotation = uniqueAngles.some((a) => a !== 0)
    const diag = Math.round(Math.sqrt(bw * bw + bh * bh))
    const w = hasRotation ? diag : bw
    const h = hasRotation ? diag : bh
    const mask: MaskBitmap = { data: new Uint8Array(w * h * 4), width: w, height: h }
    const ox = Math.floor((w - bw) / 2)
    const oy = Math.floor((h - bh) / 2)
    for (let y = 0; y < bh; y += 1) {
      const src = ((by + y) * filtered.width + bx) * 4
      mask.data.set(filtered.data.subarray(src, src + bw * 4), ((oy + y) * w + ox) * 4)
    }
    this.mask = mask
    this.occupied = new Uint8Array(w * h)
    this.totalInsidePixels = insidePixelCount(mask)

    this.rotatedMasks = this.ladder.map((step) => {
      const map = new Map<number, RotatedMask>()
      for (const a of uniqueAngles) {
        map.set(a, buildRotatedMask(mask, step.scale, a))
      }
      return map
    })
    return this
  }

  /** 插图/外部物体预占位 */
  stampExternal(em: MaskBitmap, m: Mat): void {
    if (isNil(this.mask)) return
    const mask = this.mask
    for (let y = 0; y < em.height; y += 1) {
      for (let x = 0; x < em.width; x += 1) {
        if (em.data[(y * em.width + x) * 4 + 3] <= 0x7f) continue
        const dx = Math.round(m[0][0] * x + m[0][1] * y + m[0][2])
        const dy = Math.round(m[1][0] * x + m[1][1] * y + m[1][2])
        if (dx >= 0 && dy >= 0 && dx < mask.width && dy < mask.height) {
          this.occupied[dy * mask.width + dx] = 0xff
        }
      }
    }
    this.occCache = -1
  }

  get canvasSize(): { width: number; height: number } {
    return {
      width: isNotNil(this.mask) ? this.mask.width : 0,
      height: isNotNil(this.mask) ? this.mask.height : 0,
    }
  }

  get placedTags(): PlacedTag[] {
    return this.placed
  }

  /** 单帧步进（用于画布实时渐进生长动画） */
  step(font: LoadedWordFont): { isDone: boolean; newTags: PlacedTag[]; progress: number } {
    if (this.isEnded && this.placed.length === this.emittedCount) {
      return { isDone: true, newTags: [], progress: 100 }
    }
    const before = this.placed.length
    const chunk = Math.max(1, defaultTo(this.o.drawSize, 10))
    if (!this.isEnded) {
      for (let i = 0; i < chunk && !this.isEnded; i += 1) {
        this.placeOne(font)
      }
    }
    this.emittedCount = this.placed.length
    return {
      isDone: this.isEnded,
      newTags: this.placed.slice(before),
      progress: this.progress(),
    }
  }

  finish(): EngineResult {
    const mask = this.mask!
    const vb = isNotNil(this.unionBox)
      ? {
          x: this.unionBox.x,
          y: this.unionBox.y,
          width: this.unionBox.a - this.unionBox.x,
          height: this.unionBox.c - this.unionBox.y,
        }
      : { x: 0, y: 0, width: mask.width, height: mask.height }
    return {
      tags: this.placed,
      viewBox: vb,
      placedSquare: this.placedAreaSum,
      totalSquare: this.totalInsidePixels,
      placedCount: this.placed.length,
      isCannotMore: this.isCannotMore,
      colorMap: this.colorMap,
      occRatio: this.occRatio(),
    }
  }

  run(font: LoadedWordFont): EngineResult {
    if (isNil(this.mask)) throw new Error('prepare() 未调用')
    const chunk = Math.max(1, defaultTo(this.o.drawSize, 10))
    let report = 0
    const deadline = Date.now() + defaultTo(this.o.timeLimitMs, 6000)
    while (!this.isEnded) {
      if (Date.now() > deadline) {
        this.isEnded = true
        this.isCannotMore = true
        break
      }
      for (let i = 0; i < chunk && !this.isEnded; i += 1) {
        this.placeOne(font)
      }
      const pct = this.progress()
      if (pct !== report) {
        report = pct
        this.o.onProgress?.(pct)
      }
    }
    return this.finish()
  }

  private occRatio(): number {
    if (this.occCache >= 0) return this.occCache
    const mask = this.mask!
    let occ = 0
    for (let i = 0; i < mask.width * mask.height; i += 1) {
      if (this.occupied[i] > 0 && mask.data[i * 4 + 3] > 0x7f) occ += 1
    }
    this.occCache = this.totalInsidePixels > 0 ? occ / this.totalInsidePixels : 0
    return this.occCache
  }

  private progress(): number {
    if (this.isEnded) return 100
    if (this.isAutoMode) {
      return Math.min(
        Math.min(Math.round((100 * this.occRatio()) / this.o.shapeSquareThreshold), 100),
        Math.round(
          (100 * this.placed.length) / Math.max(this.targetAmount, this.o.autoTagsAmountMin),
        ),
      )
    }
    return this.targetAmount > 0 ? Math.round((100 * this.placed.length) / this.targetAmount) : 100
  }

  private placeOne(font: LoadedWordFont): void {
    if (this.isEnded) return
    if (this.tags.length === 0) {
      this.isEnded = true
      return
    }
    const o = this.o
    if (
      this.placed.length >= this.tags.length &&
      this.placed.length >= o.autoTagsAmountMin &&
      (this.occRatio() > o.shapeSquareThreshold || this.placed.length >= o.autoTagsAmountMax)
    ) {
      this.isEnded = true
      return
    }
    if (!this.isAutoMode && this.placed.length >= this.targetAmount - this.skippedCount) {
      this.isEnded = true
      return
    }

    this.cursor += 1
    if (this.cursor >= this.tags.length && this.cursor % this.tags.length === 0) {
      this.roundCount += 1
      if (this.placed.length === this.roundStartPlaced) {
        this.emptyRounds += 1
        if (this.emptyRounds >= 3) {
          this.isCannotMore = true
          this.isEnded = true
          return
        }
      } else {
        this.emptyRounds = 0
      }
      this.roundStartPlaced = this.placed.length
      if (this.roundCount > this.repeatRounds) {
        this.isCannotMore = true
        this.isEnded = true
        return
      }
      this.isRepeatPhase = true
    }

    const tag = this.tags[this.cursor % this.tags.length]
    if (this.isRepeatPhase && !tag.isRepeat) return
    this.tryPlace(tag, font)
  }

  private tryPlace(tag: NormTag, font: LoadedWordFont): void {
    const mask = this.mask!
    const isGridBox = tag.bgBox?.kind === 'grid'
    let angle = 0
    if (tag.isVertical || isGridBox) {
      angle = 0
    } else if (isNumber(tag.angle)) {
      angle = tag.angle
    } else {
      angle = defaultTo(this.anglePool[Math.floor(this.rnd() * this.anglePool.length)], 0)
    }

    const mkey = [
      tag.isVertical ? 'v' : 'h',
      isGridBox ? 'g' : 'n',
      defaultTo(tag.fontFamily, ''),
      defaultTo(tag.fontWeight, 400),
      tag.text,
    ].join(':')

    let m = this.measureCache.get(mkey)
    if (isNil(m)) {
      m = measureText(font, tag.text, {
        isVertical: tag.isVertical,
        isGridBox,
        fontWeight: tag.fontWeight,
        fontKey: tag.fontFamily,
      })
      this.measureCache.set(mkey, m)
    }
    if (m.bbox.width <= 0 || m.bbox.height <= 0) {
      this.skippedCount += 1
      return
    }

    const frame = computePlacementFrame(m, tag.bgBox, tag.isVertical)
    const activeBox = isNotNil(frame)
      ? {
          x: frame.x,
          y: frame.y,
          width: frame.width,
          height: frame.height,
          ratio: frame.height > 0 ? frame.width / frame.height : 1,
        }
      : m.bbox

    let za = this.rotatedMasks[this.ladderIdx].get(angle)
    if (isNil(za)) {
      za = buildRotatedMask(mask, this.ladder[this.ladderIdx].scale, angle)
      this.rotatedMasks[this.ladderIdx].set(angle, za)
    }

    let rect = { x: 0, y: 0, width: 0, height: 0, ha: 0 }
    let qa = 0
    for (let guard = 0; guard < 4; guard += 1) {
      const occRot = rotateOccupancy(
        this.occupied,
        mask.width,
        mask.height,
        za.Ib,
        za.P.width,
        za.P.height,
      )
      let x0 = za.Gb.x
      let x1 = za.Gb.x + za.Gb.width
      let y0 = za.Gb.y
      let y1 = za.Gb.y + za.Gb.height
      const maxSide = Math.max(mask.width, mask.height)
      if (za.Gb.width > maxSide || za.Gb.height > maxSide) {
        const px = Math.round((za.Gb.width * 0.1) / 2)
        const py = Math.round((za.Gb.height * 0.1) / 2)
        let rx = x0 - px
        let ry = y0 - py
        let rw = za.Gb.width + 2 * px
        let rh = za.Gb.height + 2 * py
        rx += Math.round(Math.max(rw - maxSide, 0) * this.rnd())
        ry += Math.round(Math.max(rh - maxSide, 0) * this.rnd())
        rw = Math.min(rw, maxSide)
        rh = Math.min(rh, maxSide)
        rx = Math.max(rx, 0)
        ry = Math.max(ry, 0)
        x0 = rx
        y0 = ry
        x1 = Math.min(rx + rw, za.P.width)
        y1 = Math.min(ry + rh, za.P.height)
      }
      rect = largestFreeRect(
        za.P,
        occRot,
        Math.floor(x0) + 2,
        Math.ceil(x1) - 2,
        Math.floor(y0) + 2,
        Math.ceil(y1) - 2,
        activeBox.ratio,
      )
      qa = (rect.width * rect.height) / (za.P.width * za.P.height)
      if (!(this.ladder[this.ladderIdx].va > qa && this.ladderIdx < this.ladder.length - 1)) {
        break
      }
      this.ladderIdx += 1
      const nextZa = this.rotatedMasks[this.ladderIdx].get(angle)
      if (isNotNil(nextZa)) za = nextZa
    }

    if (rect.width <= 1 || rect.height <= 1 || rect.ha <= 0) {
      return
    }

    const inset = this.o.density * Math.min(rect.width, rect.height)
    const rx = rect.x + inset / 2
    const ry = rect.y + inset / 2
    const rw = Math.max(1, rect.width - inset)
    const rh = Math.max(1, rect.height - inset)
    const centerX = rx + rw / 2
    const centerY = ry + rh / 2

    let sc = Math.min(rw / activeBox.width, rh / activeBox.height)
    sc *= defaultTo(this.o.sizeScale, 1)
    sc /= this.ladder[this.ladderIdx].scale
    const maxTagSize = defaultTo(this.o.maxTagSize, DEFAULT_MAX_TAG_SIZE)

    if (this.placed.length > 0) {
      const isCappedByFirst = this.isAutoMode || this.isRepeatPhase
      const prev = isCappedByFirst
        ? this.placedMetrics[0]
        : this.placedMetrics[this.placedMetrics.length - 1]
      const ratio =
        isNil(prev.weight) || isCappedByFirst ? 0.9 : Math.sqrt(tag.weight / prev.weight)
      const curH = defaultTo(m.xheight, activeBox.height)
      if (curH * sc > prev.height * ratio) {
        sc = (prev.height * ratio) / curH
      }
    } else {
      sc = Math.min(
        Math.sqrt(
          (tag.weight / this.totalWeight) *
            (this.totalInsidePixels / (activeBox.width * activeBox.height)),
        ),
        sc,
      )
    }
    if (this.o.mode === 'max' && sc > maxTagSize) sc = maxTagSize
    sc *= this.ladder[this.ladderIdx].scale
    if (sc <= 0 || !Number.isFinite(sc)) return

    let cx = centerX
    let cy = centerY
    if (this.placed.length > 0) {
      cx += (this.rnd() - 0.5) * Math.max(0, rw - activeBox.width * sc)
      cy += (this.rnd() - 0.5) * Math.max(0, rh - activeBox.height * sc)
    }

    const bboxCenterX = activeBox.x + activeBox.width / 2
    const bboxCenterY = activeBox.y + activeBox.height / 2
    const q: Mat = mul(matScale(sc, sc), translate(cx / sc - bboxCenterX, cy / sc - bboxCenterY))
    const writeM = mul(za.Ib, q)

    const ar = qa / (rect.width / rect.height)
    const outlines: Record<string, string> = {}
    for (const g of m.glyphs) {
      if (isNotNil(g.path) && g.path.length > 0) {
        outlines[g.glyph] = g.path
        this.outlineCache[g.glyph] = g.path
      }
    }

    // 占用写入：带背景框的词按完整外框占位（周围词紧贴框外缘零压线）
    if (isNotNil(frame)) {
      const frameRing = [
        frame.x,
        frame.y,
        frame.x + frame.width,
        frame.y,
        frame.x + frame.width,
        frame.y + frame.height,
        frame.x,
        frame.y + frame.height,
      ]
      fillPolygonsSolid([frameRing], writeM, this.occupied, mask.width, mask.height)
    } else if (ar < 0.00025 || this.o.placementMode === 1) {
      for (const g of m.glyphs) {
        const gb = g.glyphObj.bbox
        const p1 = this.applyM(writeM, g.x + gb.minX, g.y - gb.maxY)
        const p2 = this.applyM(writeM, g.x + gb.maxX, g.y - gb.minY)
        fillRectOccupancy(
          Math.min(p1.x, p2.x),
          Math.min(p1.y, p2.y),
          Math.abs(p2.x - p1.x),
          Math.abs(p2.y - p1.y),
          this.occupied,
          mask.width,
          mask.height,
        )
      }
    } else {
      const fillFn = this.o.isFillCounters ? fillPolygonsSolid : fillPolygons
      for (const g of m.glyphs) {
        if (isNil(g.path) || g.path.length === 0) continue
        const tokens = g.path.split(/\s+/).filter(Boolean)
        fillFn(
          flattenPath(tokens),
          mul(writeM, translate(g.x, g.y)),
          this.occupied,
          mask.width,
          mask.height,
        )
      }
    }
    this.occCache = -1

    const pbox = transformBBox(activeBox, writeM)
    const sampledFill = `#${averageRegionColor(pbox, mask, this.o.fallbackColor)}`
    const explicitColor = isNotNil(tag.color) && tag.color !== 'auto' ? tag.color : void 0
    const finalFill = isNotNil(explicitColor) ? explicitColor : sampledFill
    this.colorMap[finalFill] = defaultTo(this.colorMap[finalFill], 0) + 1

    this.placedMetrics.push({
      weight: tag.weight,
      height: defaultTo(m.xheight, activeBox.height) * Math.hypot(q[0][0], q[1][0]),
    })
    this.placed.push({
      id: tag.id,
      text: tag.text,
      weight: tag.weight,
      angle,
      fill: finalFill,
      explicitColor,
      isLocked: tag.isLocked,
      matrix: writeM,
      bbox: activeBox,
      glyphs: m.glyphs,
      outlines,
      fontWeight: tag.fontWeight,
      fontFamily: tag.fontFamily,
      isVertical: tag.isVertical,
      frame,
    })

    this.placedAreaSum += Math.max(pbox.width * pbox.height, 0)
    this.unionBox = isNotNil(this.unionBox)
      ? {
          x: Math.min(this.unionBox.x, pbox.x),
          y: Math.min(this.unionBox.y, pbox.y),
          a: Math.max(this.unionBox.a, pbox.x + pbox.width),
          c: Math.max(this.unionBox.c, pbox.y + pbox.height),
        }
      : { x: pbox.x, y: pbox.y, a: pbox.x + pbox.width, c: pbox.y + pbox.height }
    this.emptyRounds = 0
  }

  private applyM(m: Mat, x: number, y: number): { x: number; y: number } {
    return {
      x: m[0][0] * x + m[0][1] * y + m[0][2],
      y: m[1][0] * x + m[1][1] * y + m[1][2],
    }
  }
}
