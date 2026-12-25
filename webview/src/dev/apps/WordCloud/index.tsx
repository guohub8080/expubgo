/**
 * ExPubGo 词云工作台（/word-cloud — Canvas-First 浮动可收缩制图台架构）：
 * - 取消双层顶栏与固定 56px 图标轨，整屏即全画幅词云制图台；
 * - 左上悬浮轻量化 Tab 胶囊（支持一键收起/展开与快捷键 `[`），点击当前激活页签即可收起面板至 0px；
 * - 左侧浮动毛玻璃参数面板默认紧凑 328px，右侧边缘支持鼠标拖拽自由缩放（280px~460px，双击复位），
 *   窄屏自动切换为不挤压画布的悬浮抽屉；
 * - 右上悬浮动作胶囊收敛「重新生成 / 撤销 / 草稿 / 导出作品」，所有引擎与业务状态逻辑 100% 保持完整。
 */
import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { toast } from '@shadcn/lib/toast'
import {
  Bookmark,
  BookmarkCheck,
  Copy,
  Download,
  Film,
  FolderOpen,
  Image as ImageIcon,
  ListTree,
  PanelLeftClose,
  PanelLeftOpen,
  RefreshCw,
  Shapes,
  SlidersHorizontal,
  Type as TypeIcon,
  Undo2,
} from 'lucide-react'
import { defaultTo } from 'es-toolkit/compat'
import { isNil, isNotNil } from 'es-toolkit/predicate'
import { useExPubSettings } from '@guohub8080/expub-suitekit'
import { Button } from '@shadcn/components/ui/button'
import { Card } from '@shadcn/components/ui/card'
import { Label } from '@shadcn/components/ui/label'
import { Popover, PopoverContent, PopoverTrigger } from '@shadcn/components/ui/popover'
import { Separator } from '@shadcn/components/ui/separator'
import { Switch } from '@shadcn/components/ui/switch'
import { Tabs, TabsList, TabsTrigger } from '@shadcn/components/ui/tabs'
import {
  Tooltip,
  TooltipContent,
  TooltipProvider,
  TooltipTrigger,
} from '@shadcn/components/ui/tooltip'
import {
  applyDefaultMaskColors,
  applyGradientLinearColors,
  applyPaletteColors,
  buildSvg,
  computeTagsViewBox,
  ensureGuohubWordFont,
  exportWordCloudFile,
  exportWordCloudWebm,
  FaithfulEngine,
  getCachedWordFont,
  makeMask,
  registerCustomWordFont,
  transformBBox,
  type ColorableTag,
  type EngineResult,
  type EngineTagInput,
  type LoadedWordFont,
  type MaskBitmap,
  type PlacedTag,
} from './engine'
import {
  buildShapeMask,
  createRandomPresetWords,
  DEFAULT_WORDS,
  GUOHUB_WORDCLOUD_FONTS,
  PALETTE_PRESETS,
} from './presets'
import type {
  AngleMode,
  CalcMode,
  ColorMode,
  CustomShapeState,
  ExportFormat,
  ExportPreset,
  GapMode,
  OverlayImageItem,
  PlacedOverlayImage,
  ShapeKind,
  WordCloudFontOption,
  WordCloudTabKey,
  WordRow,
  WordsCountMode,
} from './types'
import { CanvasStage } from './components/CanvasStage'
import { ConfigPanel } from './components/ConfigPanel'
import { ContentPanel } from './components/ContentPanel'
import { FontPanel } from './components/FontPanel'
import { ImagePanel } from './components/ImagePanel'
import { ImportWordsDialog } from './components/ImportWordsDialog'
import { ShapePanel } from './components/ShapePanel'

const DRAFT_STORAGE_KEY = 'expubgo.wordcloud.draft.v1'
const DEFAULT_PANEL_WIDTH = 328
const MIN_PANEL_WIDTH = 280
const MAX_PANEL_WIDTH = 460
const WIDE_BREAKPOINT = 960

const DOCK_TABS: ReadonlyArray<{
  key: WordCloudTabKey
  label: string
  icon: typeof ListTree
}> = [
  { key: 'content', label: '内容', icon: ListTree },
  { key: 'shape', label: '形状', icon: Shapes },
  { key: 'config', label: '配置', icon: SlidersHorizontal },
  { key: 'image', label: '插图', icon: ImageIcon },
  { key: 'font', label: '字体', icon: TypeIcon },
]

interface SavedDraft {
  words: WordRow[]
  shape: ShapeKind
  bg: string
  isBgTransparent: boolean
  colorMode: ColorMode
  palette: string[]
  gradientFrom: string
  gradientTo: string
  gradientDeg: number
  calcMode: CalcMode
  sizeScale: number
  density: number
  isFillCounters: boolean
  gapMode: GapMode
  wordsMode: WordsCountMode
  wordsCustom: number
  maskOpacity: number
  emphasis: number
  angleMode: AngleMode
  angleSet: number[]
  primaryFontKey: string
}

function maskToPreviewDataUrl(mask: MaskBitmap): string {
  const canvas = document.createElement('canvas')
  canvas.width = mask.width
  canvas.height = mask.height
  const ctx = canvas.getContext('2d')
  if (isNil(ctx)) return ''
  const imgData = ctx.createImageData(mask.width, mask.height)
  imgData.data.set(mask.data)
  ctx.putImageData(imgData, 0, 0)
  return canvas.toDataURL('image/png')
}

async function imageHrefToMask(href: string, width: number, height: number): Promise<MaskBitmap> {
  return new Promise((resolve) => {
    const img = new Image()
    img.onload = () => {
      const w = Math.max(8, Math.round(width))
      const h = Math.max(8, Math.round(height))
      const canvas = document.createElement('canvas')
      canvas.width = w
      canvas.height = h
      const ctx = canvas.getContext('2d')
      const mask = makeMask(w, h)
      if (isNotNil(ctx)) {
        ctx.drawImage(img, 0, 0, w, h)
        const data = ctx.getImageData(0, 0, w, h).data
        mask.data.set(data)
      }
      resolve(mask)
    }
    img.onerror = () => resolve(makeMask(8, 8))
    img.src = href
  })
}

function makeSeededRng(seed: number): () => number {
  let state = seed >>> 0
  return () => {
    state = (state + 0x6d2b79f5) >>> 0
    let t = Math.imul(state ^ (state >>> 15), 1 | state)
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296
  }
}

function applyColorStrategy(options: {
  tags: readonly PlacedTag[]
  baseFills: readonly string[]
  colorMode: ColorMode
  palette: readonly string[]
  gradientFrom: string
  gradientTo: string
  gradientDeg: number
  viewBox: { x: number; y: number; width: number; height: number }
  colorSeed: number
}): PlacedTag[] {
  const {
    tags,
    baseFills,
    colorMode,
    palette,
    gradientFrom,
    gradientTo,
    gradientDeg,
    viewBox,
    colorSeed,
  } = options
  if (tags.length === 0) return []

  const colorables: ColorableTag[] = tags.map((t, i) => ({
    fill: t.fill,
    baseFill: defaultTo(baseFills[i], t.fill),
    color: defaultTo(t.explicitColor, 'auto'),
    isFixed: t.isLocked,
    parentId: i,
  }))

  if (colorMode === 'colors') {
    applyPaletteColors(palette, colorables, makeSeededRng(colorSeed))
  } else if (colorMode === 'gradient') {
    const gw = Math.max(16, Math.round(viewBox.width))
    const gh = Math.max(16, Math.round(viewBox.height))
    const boxes = tags.map((t) => {
      const tb = transformBBox(t.bbox, t.matrix)
      return {
        x: tb.x - viewBox.x,
        y: tb.y - viewBox.y,
        width: tb.width,
        height: tb.height,
      }
    })
    applyGradientLinearColors(
      {
        deg: gradientDeg,
        stops: [
          { color: gradientFrom, per: 0 },
          { color: gradientTo, per: 100 },
        ],
      },
      gw,
      gh,
      colorables,
      boxes,
    )
  } else {
    applyDefaultMaskColors(colorables)
  }

  return tags.map((t, i) => ({
    ...t,
    fill: defaultTo(colorables[i].fill, t.fill),
  }))
}

export default function WordCloud() {
  const settings = useExPubSettings()
  const navOffset = settings.values.navbar.isHidden ? 0 : settings.values.navbar.height

  // 浮动面板与响应式布局态
  const [activeTab, setActiveTab] = useState<WordCloudTabKey>('content')
  const [isPanelOpen, setIsPanelOpen] = useState(true)
  const [panelWidth, setPanelWidth] = useState(DEFAULT_PANEL_WIDTH)
  const [isWideViewport, setIsWideViewport] = useState(true)
  const [isResizingPanel, setIsResizingPanel] = useState(false)
  const [isImportOpen, setIsImportOpen] = useState(false)
  const [isDraftOpen, setIsDraftOpen] = useState(false)

  // 词表与配置状态
  const [words, setWords] = useState<WordRow[]>(() => DEFAULT_WORDS.map((w) => ({ ...w })))
  const [shape, setShape] = useState<ShapeKind | 'custom'>('rect16x9')
  const [customShape, setCustomShape] = useState<CustomShapeState | null>(null)
  const [shapeThreshold, setShapeThreshold] = useState(0.9)
  const [shapeEdges, setShapeEdges] = useState(0)
  const [isShapeNegative, setIsShapeNegative] = useState(false)

  const [calcMode, setCalcMode] = useState<CalcMode>('default')
  const [sizeScale, setSizeScale] = useState(1)
  const [bg, setBg] = useState('#ffffff')
  const [isBgTransparent, setIsBgTransparent] = useState(false)
  const [colorMode, setColorMode] = useState<ColorMode>('colors')
  const [palette, setPalette] = useState<string[]>(() => [...PALETTE_PRESETS[0].colors])
  const [gradientFrom, setGradientFrom] = useState('#2563eb')
  const [gradientTo, setGradientTo] = useState('#ec4899')
  const [gradientDeg, setGradientDeg] = useState(45)
  const [density, setDensity] = useState(0.12)
  const [isFillCounters, setIsFillCounters] = useState(true)
  const [gapMode, setGapMode] = useState<GapMode>('default')
  const [wordsMode, setWordsMode] = useState<WordsCountMode>('auto')
  const [wordsCustom, setWordsCustom] = useState(80)
  const [maskOpacity, setMaskOpacity] = useState(0)
  const [emphasis, setEmphasis] = useState(10)
  const [angleMode, setAngleMode] = useState<AngleMode>('zero')
  const [angleSet, setAngleSet] = useState<number[]>([0, -45, 45, 90])

  const [overlayImages, setOverlayImages] = useState<OverlayImageItem[]>([])
  const [fontOptions, setFontOptions] = useState<WordCloudFontOption[]>(() => [
    ...GUOHUB_WORDCLOUD_FONTS,
  ])
  const [primaryFontKey, setPrimaryFontKey] = useState('minsans-v')
  const [loadingFontKey, setLoadingFontKey] = useState<string | null>(null)
  const [loadedFontKeys, setLoadedFontKeys] = useState<Set<string>>(() => new Set())

  // 导出选项
  const [exportFormat, setExportFormat] = useState<ExportFormat>('png')
  const [exportPreset, setExportPreset] = useState<ExportPreset>('original')
  const [exportQuality, setExportQuality] = useState(2)
  const [isExportPad, setIsExportPad] = useState(false)

  // 画布实时编辑态
  const [editTags, setEditTags] = useState<PlacedTag[]>([])
  const [placedImages, setPlacedImages] = useState<PlacedOverlayImage[]>([])
  const [canvasViewBox, setCanvasViewBox] = useState({ x: 0, y: 0, width: 320, height: 180 })
  const [shapePreviewHref, setShapePreviewHref] = useState('')
  const [selectedIdx, setSelectedIdx] = useState(-1)
  const [undoStack, setUndoStack] = useState<
    Array<{ tags: PlacedTag[]; images: PlacedOverlayImage[] }>
  >([])

  // 引擎状态
  const [isGenerating, setIsGenerating] = useState(false)
  const [progress, setProgress] = useState(0)
  const [loadingLabel, setLoadingLabel] = useState<string | null>(null)
  const [errorMsg, setErrorMsg] = useState<string | null>(null)
  const [statsText, setStatsText] = useState('就绪')
  const [autoRunTick, setAutoRunTick] = useState(0)

  const runIdRef = useRef(0)
  const colorSeedRef = useRef(1)
  const canvasViewBoxRef = useRef(canvasViewBox)
  canvasViewBoxRef.current = canvasViewBox
  const baseFillsRef = useRef<string[]>([])
  const presetIndexRef = useRef(0)
  const nextWordIdRef = useRef(1000)

  // 视口宽度响应式检测（窄屏自动切为不挤压画布的叠层面板）
  useEffect(() => {
    const syncViewport = () => {
      setIsWideViewport(globalThis.innerWidth >= WIDE_BREAKPOINT)
    }
    syncViewport()
    globalThis.addEventListener('resize', syncViewport)
    return () => globalThis.removeEventListener('resize', syncViewport)
  }, [])

  // 快捷键 `[` 随时显隐左侧参数面板
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      const target = e.target as HTMLElement | null
      const tag = isNotNil(target) ? target.tagName : ''
      if (tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT' || target?.isContentEditable) {
        return
      }
      if (e.key === '[' && !e.metaKey && !e.ctrlKey && !e.altKey) {
        e.preventDefault()
        setIsPanelOpen((prev) => !prev)
      }
    }
    globalThis.addEventListener('keydown', onKeyDown)
    return () => globalThis.removeEventListener('keydown', onKeyDown)
  }, [])

  // 面板右缘拖拽自由缩放（280px ~ 460px）
  const handleStartResize = (e: React.PointerEvent<HTMLDivElement>) => {
    e.preventDefault()
    const startX = e.clientX
    const startW = panelWidth
    setIsResizingPanel(true)

    const onMove = (ev: PointerEvent) => {
      const nextW = Math.max(MIN_PANEL_WIDTH, Math.min(MAX_PANEL_WIDTH, startW + (ev.clientX - startX)))
      setPanelWidth(nextW)
    }
    const onUp = () => {
      setIsResizingPanel(false)
      globalThis.removeEventListener('pointermove', onMove)
      globalThis.removeEventListener('pointerup', onUp)
    }
    globalThis.addEventListener('pointermove', onMove)
    globalThis.addEventListener('pointerup', onUp)
  }

  const pushUndoSnapshot = useCallback((tags: PlacedTag[], images: PlacedOverlayImage[]) => {
    setUndoStack((prev) => [...prev.slice(-29), { tags, images }])
  }, [])

  const handleMutateTags = useCallback(
    (updater: (prev: PlacedTag[]) => PlacedTag[], isRecordUndo: boolean) => {
      setEditTags((prev) => {
        if (isRecordUndo) {
          pushUndoSnapshot(prev, placedImages)
        }
        return updater(prev)
      })
    },
    [placedImages, pushUndoSnapshot],
  )

  const handleMutateImages = useCallback(
    (
      updater: (prev: PlacedOverlayImage[]) => PlacedOverlayImage[],
      isRecordUndo: boolean,
    ) => {
      setPlacedImages((prev) => {
        if (isRecordUndo) {
          pushUndoSnapshot(editTags, prev)
        }
        return updater(prev)
      })
    },
    [editTags, pushUndoSnapshot],
  )

  const handleUndo = useCallback(() => {
    setUndoStack((prev) => {
      if (prev.length === 0) return prev
      const last = prev[prev.length - 1]
      setEditTags(last.tags)
      setPlacedImages(last.images)
      setSelectedIdx(-1)
      return prev.slice(0, -1)
    })
  }, [])

  const handleDeleteSelected = useCallback(() => {
    if (selectedIdx < 0) return
    if (selectedIdx >= 100000) {
      const iIdx = selectedIdx - 100000
      handleMutateImages((prev) => prev.filter((_, i) => i !== iIdx), true)
    } else {
      handleMutateTags((prev) => prev.filter((_, i) => i !== selectedIdx), true)
    }
    setSelectedIdx(-1)
  }, [selectedIdx, handleMutateImages, handleMutateTags])

  // 配色切换即时重绘（无需重跑排版引擎，固定 seed 避免闪烁）
  const recolorEffectSkipRef = useRef(true)
  useEffect(() => {
    if (recolorEffectSkipRef.current) {
      recolorEffectSkipRef.current = false
      return
    }
    colorSeedRef.current += 1
    const seed = colorSeedRef.current
    setEditTags((prev) => {
      if (prev.length === 0) return prev
      return applyColorStrategy({
        tags: prev,
        baseFills: baseFillsRef.current,
        colorMode,
        palette,
        gradientFrom,
        gradientTo,
        gradientDeg,
        viewBox: canvasViewBoxRef.current,
        colorSeed: seed,
      })
    })
  }, [colorMode, palette, gradientFrom, gradientTo, gradientDeg])

  // 核心异步词云生成管线
  const generate = useCallback(async () => {
    const myRunId = runIdRef.current + 1
    runIdRef.current = myRunId
    const t0 = performance.now()
    setErrorMsg(null)
    setSelectedIdx(-1)
    setIsGenerating(true)
    setProgress(0)

    try {
      const activeWords = words.filter((w) => w.text.trim().length > 0)
      if (activeWords.length === 0) {
        setErrorMsg('词表为空，请至少添加一个词语后再生成')
        setIsGenerating(false)
        setLoadingLabel(null)
        return
      }

      const allTexts = activeWords.map((w) => w.text.trim())
      const textsByFontKey = new Map<string, string[]>()
      textsByFontKey.set(primaryFontKey, allTexts)
      for (const w of activeWords) {
        if (isNotNil(w.fontFamily) && w.fontFamily.length > 0 && w.fontFamily !== primaryFontKey) {
          const list = defaultTo(textsByFontKey.get(w.fontFamily), [])
          list.push(w.text.trim())
          textsByFontKey.set(w.fontFamily, list)
        }
      }

      const fontMetaMap = new Map(fontOptions.map((f) => [f.key, f]))
      const loadedKeysNext = new Set(loadedFontKeys)
      let primaryFont: LoadedWordFont | undefined = getCachedWordFont(primaryFontKey)

      for (const [fKey, reqTexts] of textsByFontKey.entries()) {
        const meta = fontMetaMap.get(fKey)
        if (meta?.group === 'custom') {
          if (fKey === primaryFontKey) primaryFont = getCachedWordFont(fKey)
          continue
        }
        setLoadingFontKey(fKey)
        setLoadingLabel(`按需加载字体：${defaultTo(meta?.label, fKey)}…`)
        const loaded = await ensureGuohubWordFont(fKey, defaultTo(meta?.label, fKey), reqTexts)
        if (runIdRef.current !== myRunId) return
        loadedKeysNext.add(fKey)
        if (fKey === primaryFontKey) primaryFont = loaded
      }

      setLoadingFontKey(null)
      setLoadingLabel(null)
      setLoadedFontKeys(loadedKeysNext)

      if (isNil(primaryFont)) {
        throw new Error('主字体未能成功加载，请检查网络或上传本地字体文件')
      }

      const rawMask =
        shape === 'custom' && isNotNil(customShape)
          ? customShape.mask
          : buildShapeMask(shape === 'custom' ? 'rect16x9' : shape)
      setShapePreviewHref(
        shape === 'custom' && isNotNil(customShape)
          ? customShape.href
          : maskToPreviewDataUrl(rawMask),
      )

      const angles =
        angleMode === 'zero'
          ? [0]
          : angleMode === 'random'
            ? []
            : angleSet.length > 0
              ? angleSet
              : [0]

      const engineInputs: EngineTagInput[] = activeWords.map((w) => ({
        id: w.id,
        text: w.text,
        weight: w.weight,
        angle: w.angle === 'auto' ? void 0 : w.angle,
        color: w.color,
        bgBox: w.bgBox,
        isVertical: w.isVertical,
        isRepeat: w.isRepeat,
        isLocked: w.isLocked,
        fontWeight: w.fontWeight,
        fontFamily: w.fontFamily,
      }))

      const eng = new FaithfulEngine({
        angles,
        tagsAmount: wordsMode === 'auto' ? -1 : wordsCustom,
        density,
        drawSize: 8,
        mode: calcMode,
        sizeScale,
        placementMode: gapMode === 'solo' ? 1 : 0,
        isFillCounters,
        fallbackColor: '334155',
        imgfilter: {
          threshold: shapeThreshold,
          edges: shapeEdges,
          isNegative: isShapeNegative,
        },
      }).prepare(rawMask, engineInputs)

      const placedOverlays: PlacedOverlayImage[] = []
      if (overlayImages.length > 0) {
        const cSize = eng.canvasSize
        const count = overlayImages.length
        for (let i = 0; i < count; i += 1) {
          const item = overlayImages[i]
          const maxDim = Math.min(cSize.width, cSize.height) * (count === 1 ? 0.36 : 0.26)
          const ratio = Math.min(maxDim / item.width, maxDim / item.height)
          const iw = Math.max(12, item.width * ratio)
          const ih = Math.max(12, item.height * ratio)
          const spreadX = count === 1 ? 0 : (i - (count - 1) / 2) * (cSize.width * 0.28)
          const ix = (cSize.width - iw) / 2 + spreadX
          const iy = (cSize.height - ih) / 2
          const ovMask = await imageHrefToMask(item.href, iw, ih)
          if (runIdRef.current !== myRunId) return
          eng.stampExternal(ovMask, [
            [1, 0, ix],
            [0, 1, iy],
          ])
          placedOverlays.push({ id: item.id, href: item.href, x: ix, y: iy, w: iw, h: ih })
        }
      }
      setPlacedImages(placedOverlays)

      const initVb = { x: 0, y: 0, width: eng.canvasSize.width, height: eng.canvasSize.height }
      setCanvasViewBox(initVb)
      setEditTags([])
      setUndoStack([])

      const primaryRef = primaryFont
      colorSeedRef.current = (Date.now() & 0xffffff) + myRunId
      const frameColorSeed = colorSeedRef.current
      const deadline = performance.now() + 7000
      const stepFrame = () => {
        if (runIdRef.current !== myRunId) return
        const { isDone, progress: pct } = eng.step(primaryRef)
        const currentTags = eng.placedTags
        const liveFills = currentTags.map((t) => t.fill)
        baseFillsRef.current = liveFills
        const liveVb =
          currentTags.length > 0
            ? computeTagsViewBox(currentTags, initVb.width, initVb.height)
            : initVb
        const colored = applyColorStrategy({
          tags: currentTags,
          baseFills: liveFills,
          colorMode,
          palette,
          gradientFrom,
          gradientTo,
          gradientDeg,
          viewBox: liveVb,
          colorSeed: frameColorSeed,
        })
        setEditTags(colored)
        setCanvasViewBox(liveVb)
        setProgress(pct)

        if (!isDone && performance.now() < deadline) {
          globalThis.setTimeout(stepFrame, 0)
          return
        }

        const res = eng.finish()
        const finalFills = res.tags.map((t) => t.fill)
        baseFillsRef.current = finalFills
        const finalVb =
          res.tags.length > 0
            ? computeTagsViewBox(res.tags, initVb.width, initVb.height)
            : res.viewBox
        const finalColored = applyColorStrategy({
          tags: res.tags,
          baseFills: finalFills,
          colorMode,
          palette,
          gradientFrom,
          gradientTo,
          gradientDeg,
          viewBox: finalVb,
          colorSeed: frameColorSeed,
        })
        setEditTags(finalColored)
        setCanvasViewBox(finalVb)
        setProgress(100)
        setIsGenerating(false)
        const elapsed = Math.round(performance.now() - t0)
        setStatsText(
          `放置 ${res.placedCount} 词 · 占用 ${(res.occRatio * 100).toFixed(0)}% · ${elapsed}ms`,
        )
      }

      globalThis.setTimeout(stepFrame, 0)
    } catch (err) {
      if (runIdRef.current !== myRunId) return
      setLoadingFontKey(null)
      setLoadingLabel(null)
      setIsGenerating(false)
      setErrorMsg(err instanceof Error ? err.message : String(err))
    }
  }, [
    words,
    primaryFontKey,
    fontOptions,
    loadedFontKeys,
    shape,
    customShape,
    angleMode,
    angleSet,
    wordsMode,
    wordsCustom,
    density,
    calcMode,
    sizeScale,
    gapMode,
    isFillCounters,
    shapeThreshold,
    shapeEdges,
    isShapeNegative,
    overlayImages,
    colorMode,
    palette,
    gradientFrom,
    gradientTo,
    gradientDeg,
  ])

  const generateRef = useRef(generate)
  generateRef.current = generate
  useEffect(() => {
    void generateRef.current()
    return () => {
      runIdRef.current += 1
    }
  }, [autoRunTick])

  const triggerRegenerate = useCallback(() => {
    setAutoRunTick((t) => t + 1)
  }, [])

  const currentEngineResult = useMemo<EngineResult>(
    () => ({
      tags: editTags,
      viewBox: canvasViewBox,
      placedSquare: 0,
      totalSquare: 1,
      placedCount: editTags.length,
      isCannotMore: false,
      colorMap: {},
      occRatio: 0,
    }),
    [editTags, canvasViewBox],
  )

  const interactiveSvg = useMemo(() => {
    if (editTags.length === 0 && placedImages.length === 0) return ''
    return buildSvg(currentEngineResult, {
      isKeepBackground: false,
      isKeepShape: maskOpacity > 0 && shapePreviewHref.length > 0,
      shapeImageHref: shapePreviewHref,
      shapeImageAlpha: maskOpacity,
      colorEmphasis: emphasis,
      overlayImages: placedImages,
      selectedIdx,
      isInteractive: true,
      isIncludePadding: false,
    })
  }, [
    currentEngineResult,
    editTags.length,
    placedImages,
    maskOpacity,
    shapePreviewHref,
    emphasis,
    selectedIdx,
  ])

  const buildCleanExportSvg = useCallback(
    (isPad: boolean) =>
      buildSvg(currentEngineResult, {
        isKeepBackground: !isBgTransparent,
        backgroundColor: bg,
        backgroundColorAlpha: isBgTransparent ? 0 : 1,
        isKeepShape: maskOpacity > 0 && shapePreviewHref.length > 0,
        shapeImageHref: shapePreviewHref,
        shapeImageAlpha: maskOpacity,
        colorEmphasis: emphasis,
        overlayImages: placedImages,
        isInteractive: false,
        isIncludePadding: isPad,
      }),
    [currentEngineResult, isBgTransparent, bg, maskOpacity, shapePreviewHref, emphasis, placedImages],
  )

  const handleUpdateWord = useCallback((id: number, patch: Partial<WordRow>) => {
    setWords((prev) => prev.map((w) => (w.id === id ? { ...w, ...patch } : w)))
  }, [])

  const handleBatchUpdateWords = useCallback(
    (ids: Set<number>, updater: (row: WordRow) => WordRow) => {
      setWords((prev) => prev.map((w) => (ids.has(w.id) ? updater(w) : w)))
    },
    [],
  )

  const handleAddWord = useCallback((text: string) => {
    const id = nextWordIdRef.current
    nextWordIdRef.current += 1
    setWords((prev) => [
      {
        id,
        text,
        weight: 20,
        color: 'auto',
        bgBox: { kind: 'none' },
        angle: 'auto',
        isVertical: false,
        isRepeat: true,
        isLocked: false,
        fontWeight: 700,
      },
      ...prev,
    ])
  }, [])

  const handleRemoveWord = useCallback((id: number) => {
    setWords((prev) => prev.filter((w) => w.id !== id))
  }, [])

  const handleResetWords = useCallback(() => {
    setWords(DEFAULT_WORDS.map((w) => ({ ...w })))
    triggerRegenerate()
    toast.success('已恢复默认示例词表')
  }, [triggerRegenerate])

  const handleRandomPreset = useCallback(() => {
    const { name, rows } = createRandomPresetWords(presetIndexRef.current)
    presetIndexRef.current += 1
    setWords(rows)
    triggerRegenerate()
    toast.success(`已切换「${name}」主题词表`)
  }, [triggerRegenerate])

  const handleConfirmImport = useCallback(
    (items: Array<{ text: string; weight: number }>, mode: 'replace' | 'append') => {
      const created: WordRow[] = items.map((item, idx) => {
        const id = nextWordIdRef.current
        nextWordIdRef.current += 1
        return {
          id,
          text: item.text,
          weight: item.weight,
          color: 'auto',
          bgBox:
            mode === 'replace' && idx === 0
              ? { kind: 'grid', bgColor: '#eef8f6', borderColor: '#334155', gridStyle: 'tian' }
              : { kind: 'none' },
          angle: 'auto',
          isVertical: false,
          isRepeat: idx >= 2,
          isLocked: false,
          fontWeight: 700,
        }
      })
      setWords((prev) => (mode === 'replace' ? created : [...created, ...prev]))
      triggerRegenerate()
      toast.success(`已${mode === 'replace' ? '替换' : '追加'} ${created.length} 个词语`)
    },
    [triggerRegenerate],
  )

  const handleExportCsv = useCallback(() => {
    const header = '词语,词频,颜色,背景框,竖排,重复,字体\n'
    const lines = words
      .map(
        (w) =>
          `"${w.text.replace(/"/g, '""')}",${w.weight},${w.color},${w.bgBox.kind},${w.isVertical ? 1 : 0},${w.isRepeat ? 1 : 0},${defaultTo(w.fontFamily, '')}`,
      )
      .join('\n')
    const blob = new Blob([`\ufeff${header}${lines}`], { type: 'text/csv;charset=utf-8' })
    const url = URL.createObjectURL(blob)
    const link = document.createElement('a')
    link.href = url
    link.download = 'expub-wordcloud-words.csv'
    link.click()
    globalThis.setTimeout(() => URL.revokeObjectURL(url), 1000)
  }, [words])

  const handleUploadCustomFont = useCallback(
    async (file: File) => {
      try {
        const key = `custom-${Date.now()}`
        const label = file.name.replace(/\.(ttf|otf|woff2?|TTF|OTF|WOFF2?)$/, '')
        setLoadingFontKey(key)
        setLoadingLabel(`正在解析本地字体：${label}…`)
        const buffer = await file.arrayBuffer()
        await registerCustomWordFont(key, label, buffer)
        setFontOptions((prev) => [
          {
            key,
            label,
            group: 'custom',
            description: `本地上传 · ${(file.size / 1024).toFixed(0)} KB`,
            isVariable: false,
          },
          ...prev,
        ])
        setLoadedFontKeys((prev) => new Set([...prev, key]))
        setPrimaryFontKey(key)
        setLoadingFontKey(null)
        setLoadingLabel(null)
        triggerRegenerate()
        toast.success(`已载入本地字体「${label}」`)
      } catch (err) {
        setLoadingFontKey(null)
        setLoadingLabel(null)
        toast.error(`字体解析失败：${err instanceof Error ? err.message : String(err)}`)
      }
    },
    [triggerRegenerate],
  )

  const handleSaveDraft = useCallback(() => {
    try {
      const draft: SavedDraft = {
        words,
        shape: shape === 'custom' ? 'rect16x9' : shape,
        bg,
        isBgTransparent,
        colorMode,
        palette,
        gradientFrom,
        gradientTo,
        gradientDeg,
        calcMode,
        sizeScale,
        density,
        isFillCounters,
        gapMode,
        wordsMode,
        wordsCustom,
        maskOpacity,
        emphasis,
        angleMode,
        angleSet,
        primaryFontKey: fontOptions.some((f) => f.key === primaryFontKey && f.group !== 'custom')
          ? primaryFontKey
          : 'minsans-v',
      }
      globalThis.localStorage.setItem(DRAFT_STORAGE_KEY, JSON.stringify(draft))
      setIsDraftOpen(false)
      toast.success('已保存当前词云草稿到本地')
    } catch {
      toast.error('草稿保存失败（可能超出浏览器存储空间）')
    }
  }, [
    words,
    shape,
    bg,
    isBgTransparent,
    colorMode,
    palette,
    gradientFrom,
    gradientTo,
    gradientDeg,
    calcMode,
    sizeScale,
    density,
    isFillCounters,
    gapMode,
    wordsMode,
    wordsCustom,
    maskOpacity,
    emphasis,
    angleMode,
    angleSet,
    primaryFontKey,
    fontOptions,
  ])

  const handleLoadDraft = useCallback(() => {
    try {
      const raw = globalThis.localStorage.getItem(DRAFT_STORAGE_KEY)
      if (isNil(raw)) {
        toast('暂无本地已保存的词云草稿')
        return
      }
      const d = JSON.parse(raw) as Partial<SavedDraft>
      if (Array.isArray(d.words) && d.words.length > 0) setWords(d.words)
      if (isNotNil(d.shape)) setShape(d.shape)
      if (isNotNil(d.bg)) setBg(d.bg)
      if (isNotNil(d.isBgTransparent)) setIsBgTransparent(d.isBgTransparent)
      if (isNotNil(d.colorMode)) setColorMode(d.colorMode)
      if (Array.isArray(d.palette) && d.palette.length > 0) setPalette(d.palette)
      if (isNotNil(d.gradientFrom)) setGradientFrom(d.gradientFrom)
      if (isNotNil(d.gradientTo)) setGradientTo(d.gradientTo)
      if (isNotNil(d.gradientDeg)) setGradientDeg(d.gradientDeg)
      if (isNotNil(d.calcMode)) setCalcMode(d.calcMode)
      if (isNotNil(d.sizeScale)) setSizeScale(d.sizeScale)
      if (isNotNil(d.density)) setDensity(d.density)
      if (isNotNil(d.isFillCounters)) setIsFillCounters(d.isFillCounters)
      if (isNotNil(d.gapMode)) setGapMode(d.gapMode)
      if (isNotNil(d.wordsMode)) setWordsMode(d.wordsMode)
      if (isNotNil(d.wordsCustom)) setWordsCustom(d.wordsCustom)
      if (isNotNil(d.maskOpacity)) setMaskOpacity(d.maskOpacity)
      if (isNotNil(d.emphasis)) setEmphasis(d.emphasis)
      if (isNotNil(d.angleMode)) setAngleMode(d.angleMode)
      if (Array.isArray(d.angleSet)) setAngleSet(d.angleSet)
      if (isNotNil(d.primaryFontKey)) setPrimaryFontKey(d.primaryFontKey)
      setIsDraftOpen(false)
      triggerRegenerate()
      toast.success('已加载本地词云草稿')
    } catch {
      toast.error('草稿数据损坏，无法加载')
    }
  }, [triggerRegenerate])

  const handleCopySvg = useCallback(async () => {
    const svg = buildCleanExportSvg(isExportPad)
    if (svg.length === 0) return
    try {
      await navigator.clipboard.writeText(svg)
      toast.success('已复制纯净矢量 SVG 代码到剪贴板')
    } catch {
      toast.error('复制失败，请检查剪贴板权限')
    }
  }, [buildCleanExportSvg, isExportPad])

  const handleDownloadFile = useCallback(() => {
    const svg = buildCleanExportSvg(isExportPad)
    if (svg.length === 0) return
    exportWordCloudFile({
      svg,
      format: exportFormat,
      preset: exportPreset,
      quality: exportQuality,
      isPad: isExportPad,
      isBgTransparent,
      backgroundColor: bg,
    })
    toast.success(`正在导出 ${exportFormat.toUpperCase()} 文件`)
  }, [
    buildCleanExportSvg,
    exportFormat,
    exportPreset,
    exportQuality,
    isExportPad,
    isBgTransparent,
    bg,
  ])

  const handleExportWebm = useCallback(() => {
    if (editTags.length === 0) return
    exportWordCloudWebm({
      tags: editTags,
      viewBox: canvasViewBox,
      isBgTransparent,
      backgroundColor: bg,
      colorEmphasis: emphasis,
    })
    toast.success('正在录制逐词生长 WebM 动图…')
  }, [editTags, canvasViewBox, isBgTransparent, bg, emphasis])

  const leftInsetPx = isPanelOpen && isWideViewport ? panelWidth + 12 : 0

  return (
    <TooltipProvider delayDuration={200}>
      <div
        className={`relative w-full overflow-hidden border-t border-border/60 ${
          isResizingPanel ? 'cursor-col-resize select-none' : ''
        }`}
        style={{ height: `calc(100vh - ${navOffset}px)`, minHeight: 540 }}
      >
        {/* 满屏交互式制图台 */}
        <CanvasStage
          svgHtml={interactiveSvg}
          editTags={editTags}
          placedImages={placedImages}
          selectedIdx={selectedIdx}
          bg={bg}
          isBgTransparent={isBgTransparent}
          isGenerating={isGenerating}
          progress={progress}
          loadingLabel={loadingLabel}
          errorMsg={errorMsg}
          statsText={statsText}
          leftInsetPx={leftInsetPx}
          onSelectIdx={setSelectedIdx}
          onMutateTags={handleMutateTags}
          onMutateImages={handleMutateImages}
          onDeleteSelected={handleDeleteSelected}
          onUndo={handleUndo}
        />

        {/* 左上悬浮导航胶囊：折叠按钮 + 5 组工作面板直达（再点当前页签直接收起） */}
        <Card className="absolute top-3 left-3 z-20 flex-row items-center gap-1 p-1 rounded-xl bg-card/92 backdrop-blur-md shadow-sm border-border/80">
          <Tooltip>
            <TooltipTrigger asChild>
              <Button
                type="button"
                size="icon-xs"
                variant={isPanelOpen ? 'secondary' : 'ghost'}
                className="size-7"
                onClick={() => setIsPanelOpen((v) => !v)}
              >
                {isPanelOpen ? (
                  <PanelLeftClose className="size-3.5" />
                ) : (
                  <PanelLeftOpen className="size-3.5" />
                )}
              </Button>
            </TooltipTrigger>
            <TooltipContent>{isPanelOpen ? '收起参数面板 (快捷键 [)' : '展开参数面板 (快捷键 [)'}</TooltipContent>
          </Tooltip>

          <Separator
            orientation="vertical"
            className="h-4 data-[orientation=vertical]:self-center"
          />

          <div className="flex items-center gap-0.5">
            {DOCK_TABS.map(({ key, label, icon: Icon }) => {
              const isActive = isPanelOpen && activeTab === key
              return (
                <Button
                  key={key}
                  type="button"
                  size="xs"
                  variant={isActive ? 'secondary' : 'ghost'}
                  onClick={() => {
                    if (isPanelOpen && activeTab === key) {
                      setIsPanelOpen(false)
                    } else {
                      setActiveTab(key)
                      setIsPanelOpen(true)
                    }
                  }}
                  className={`h-7 px-2 gap-1 text-xs ${
                    isActive
                      ? 'bg-primary/12 text-primary hover:bg-primary/15 font-medium'
                      : 'text-muted-foreground hover:text-foreground font-normal'
                  }`}
                >
                  <Icon className="size-3.5" />
                  <span className="hidden sm:inline">{label}</span>
                </Button>
              )
            })}
          </div>
        </Card>

        {/* 右上悬浮主动作胶囊：生成 / 撤销 / 草稿 / 导出 */}
        <Card className="absolute top-3 right-3 z-20 flex-row items-center gap-1 p-1 rounded-xl bg-card/92 backdrop-blur-md shadow-sm border-border/80">
          <Button
            size="xs"
            className="h-7 gap-1.5 px-2.5 text-xs font-medium"
            onClick={() => void generate()}
            disabled={isGenerating}
          >
            <RefreshCw className={`size-3.5 ${isGenerating ? 'animate-spin' : ''}`} />
            <span>{isGenerating ? `${progress}%` : '重新生成'}</span>
          </Button>

          <Tooltip>
            <TooltipTrigger asChild>
              <Button
                size="icon-xs"
                variant="ghost"
                className="size-7"
                onClick={handleUndo}
                disabled={undoStack.length === 0}
              >
                <Undo2 className="size-3.5" />
              </Button>
            </TooltipTrigger>
            <TooltipContent>撤销画布微调 (Ctrl/Cmd+Z)</TooltipContent>
          </Tooltip>

          <Popover open={isDraftOpen} onOpenChange={setIsDraftOpen}>
            <Tooltip>
              <TooltipTrigger asChild>
                <PopoverTrigger asChild>
                  <Button size="icon-xs" variant="ghost" className="size-7">
                    <Bookmark className="size-3.5" />
                  </Button>
                </PopoverTrigger>
              </TooltipTrigger>
              <TooltipContent>本地草稿</TooltipContent>
            </Tooltip>
            <PopoverContent className="w-44 p-1.5 space-y-1" align="end">
              <Button
                type="button"
                variant="ghost"
                size="xs"
                className="w-full h-8 justify-start gap-2 text-xs"
                onClick={handleSaveDraft}
              >
                <BookmarkCheck className="size-3.5 text-primary" />
                保存到本地草稿
              </Button>
              <Button
                type="button"
                variant="ghost"
                size="xs"
                className="w-full h-8 justify-start gap-2 text-xs"
                onClick={handleLoadDraft}
              >
                <FolderOpen className="size-3.5 text-muted-foreground" />
                恢复上次草稿
              </Button>
            </PopoverContent>
          </Popover>

          <Separator
            orientation="vertical"
            className="h-4 data-[orientation=vertical]:self-center"
          />

          <Popover>
            <PopoverTrigger asChild>
              <Button size="xs" variant="outline" className="h-7 gap-1 px-2.5 text-xs">
                <Download className="size-3.5" />
                <span>导出</span>
              </Button>
            </PopoverTrigger>
            <PopoverContent className="w-76 p-3.5 space-y-3" align="end">
              <Label className="text-xs font-semibold">高清无水印导出</Label>

              <div className="space-y-1.5">
                <Label className="text-[11px] text-muted-foreground font-normal">输出格式</Label>
                <Tabs
                  value={exportFormat}
                  onValueChange={(v) => setExportFormat(v as ExportFormat)}
                >
                  <TabsList size="sm" className="grid w-full grid-cols-4">
                    <TabsTrigger value="svg" className="text-xs py-1">
                      SVG
                    </TabsTrigger>
                    <TabsTrigger value="png" className="text-xs py-1">
                      PNG
                    </TabsTrigger>
                    <TabsTrigger value="jpeg" className="text-xs py-1">
                      JPG
                    </TabsTrigger>
                    <TabsTrigger value="pdf" className="text-xs py-1">
                      PDF
                    </TabsTrigger>
                  </TabsList>
                </Tabs>
              </div>

              {exportFormat !== 'svg' && (
                <>
                  <div className="space-y-1.5">
                    <Label className="text-[11px] text-muted-foreground font-normal">
                      目标尺寸预设
                    </Label>
                    <div className="grid grid-cols-2 gap-1.5">
                      {(
                        [
                          ['original', '原图 1600×1200'],
                          ['wechat', '公众号封面 900×383'],
                          ['ppt', 'PPT 1280×720'],
                          ['wall', '壁纸 1920×1080'],
                          ['a3', 'A3 印刷 3508×2480'],
                        ] as const
                      ).map(([preset, label]) => (
                        <Button
                          key={preset}
                          type="button"
                          size="xs"
                          variant={exportPreset === preset ? 'secondary' : 'outline'}
                          onClick={() => setExportPreset(preset)}
                          className={`justify-start text-[11px] truncate ${
                            exportPreset === preset ? 'border-primary text-primary' : ''
                          }`}
                        >
                          {label}
                        </Button>
                      ))}
                    </div>
                  </div>

                  <div className="flex items-center justify-between gap-2">
                    <Label className="text-[11px] text-muted-foreground font-normal">
                      像素倍率
                    </Label>
                    <Tabs
                      value={String(exportQuality)}
                      onValueChange={(v) => setExportQuality(Number(v))}
                    >
                      <TabsList size="xs">
                        <TabsTrigger value="1" className="text-[11px] px-2 py-0.5">
                          1x
                        </TabsTrigger>
                        <TabsTrigger value="2" className="text-[11px] px-2 py-0.5">
                          2x
                        </TabsTrigger>
                        <TabsTrigger value="4" className="text-[11px] px-2 py-0.5">
                          4x
                        </TabsTrigger>
                      </TabsList>
                    </Tabs>
                  </div>
                </>
              )}

              <div className="flex items-center justify-between gap-2 pt-0.5">
                <Label htmlFor="wc-export-pad" className="text-xs font-normal cursor-pointer">
                  四周添加 4% 安全留白
                </Label>
                <Switch
                  id="wc-export-pad"
                  checked={isExportPad}
                  onCheckedChange={setIsExportPad}
                />
              </div>

              <Separator />

              <div className="space-y-1.5">
                <Button
                  size="sm"
                  className="w-full h-8 text-xs gap-1.5"
                  onClick={handleDownloadFile}
                  disabled={editTags.length === 0}
                >
                  <Download className="size-3.5" />
                  立即下载 {exportFormat.toUpperCase()}
                </Button>
                <div className="grid grid-cols-2 gap-1.5">
                  <Button
                    size="xs"
                    variant="outline"
                    className="h-7 text-[11px] gap-1"
                    onClick={() => void handleCopySvg()}
                    disabled={editTags.length === 0}
                  >
                    <Copy className="size-3" />
                    复制 SVG
                  </Button>
                  <Button
                    size="xs"
                    variant="outline"
                    className="h-7 text-[11px] gap-1"
                    onClick={handleExportWebm}
                    disabled={editTags.length === 0}
                  >
                    <Film className="size-3" />
                    WebM 动图
                  </Button>
                </div>
              </div>
            </PopoverContent>
          </Popover>
        </Card>

        {/* 左侧可收缩 & 可拖拽调节宽度的浮动毛玻璃参数面板（收起后 0px 占位） */}
        {isPanelOpen && (
          <Card
            className="absolute top-[3.65rem] bottom-3 left-3 z-20 py-0 gap-0 rounded-2xl before:rounded-[calc(var(--radius-2xl)-1px)] bg-card/94 backdrop-blur-md border-border/80 shadow-lg flex flex-col overflow-hidden"
            style={{ width: `min(${panelWidth}px, calc(100vw - 24px))` }}
          >
            <div className="flex-1 min-h-0 overflow-hidden">
              {activeTab === 'content' && (
                <ContentPanel
                  words={words}
                  fontOptions={fontOptions}
                  onUpdateWord={handleUpdateWord}
                  onBatchUpdateWords={handleBatchUpdateWords}
                  onAddWord={handleAddWord}
                  onRemoveWord={handleRemoveWord}
                  onResetWords={handleResetWords}
                  onRandomPreset={handleRandomPreset}
                  onOpenImport={() => setIsImportOpen(true)}
                  onExportCsv={handleExportCsv}
                />
              )}

              {activeTab === 'shape' && (
                <ShapePanel
                  shape={shape}
                  customShape={customShape}
                  shapeThreshold={shapeThreshold}
                  shapeEdges={shapeEdges}
                  isShapeNegative={isShapeNegative}
                  onSelectShape={(next) => {
                    setShape(next)
                    triggerRegenerate()
                  }}
                  onCustomShapeChange={(next) => {
                    setCustomShape(next)
                    setShape('custom')
                    triggerRegenerate()
                  }}
                  onThresholdChange={setShapeThreshold}
                  onEdgesChange={setShapeEdges}
                  onNegativeChange={setIsShapeNegative}
                />
              )}

              {activeTab === 'config' && (
                <ConfigPanel
                  calcMode={calcMode}
                  sizeScale={sizeScale}
                  bg={bg}
                  isBgTransparent={isBgTransparent}
                  colorMode={colorMode}
                  palette={palette}
                  gradientFrom={gradientFrom}
                  gradientTo={gradientTo}
                  gradientDeg={gradientDeg}
                  density={density}
                  isFillCounters={isFillCounters}
                  gapMode={gapMode}
                  wordsMode={wordsMode}
                  wordsCustom={wordsCustom}
                  placedCount={editTags.length}
                  maskOpacity={maskOpacity}
                  emphasis={emphasis}
                  angleMode={angleMode}
                  angleSet={angleSet}
                  onCalcModeChange={setCalcMode}
                  onSizeScaleChange={setSizeScale}
                  onBgChange={setBg}
                  onBgTransparentChange={setIsBgTransparent}
                  onColorModeChange={setColorMode}
                  onPaletteChange={setPalette}
                  onGradientChange={(patch) => {
                    if (isNotNil(patch.from)) setGradientFrom(patch.from)
                    if (isNotNil(patch.to)) setGradientTo(patch.to)
                    if (isNotNil(patch.deg)) setGradientDeg(patch.deg)
                  }}
                  onDensityChange={setDensity}
                  onFillCountersChange={setIsFillCounters}
                  onGapModeChange={setGapMode}
                  onWordsModeChange={setWordsMode}
                  onWordsCustomChange={setWordsCustom}
                  onMaskOpacityChange={setMaskOpacity}
                  onEmphasisChange={setEmphasis}
                  onAngleModeChange={setAngleMode}
                  onAngleSetChange={setAngleSet}
                />
              )}

              {activeTab === 'image' && (
                <ImagePanel
                  images={overlayImages}
                  onAddImage={(item) => {
                    setOverlayImages((prev) => [...prev, item])
                    triggerRegenerate()
                  }}
                  onRemoveImage={(id) => {
                    setOverlayImages((prev) => prev.filter((item) => item.id !== id))
                    triggerRegenerate()
                  }}
                />
              )}

              {activeTab === 'font' && (
                <FontPanel
                  fonts={fontOptions}
                  primaryFontKey={primaryFontKey}
                  loadingFontKey={loadingFontKey}
                  loadedFontKeys={loadedFontKeys}
                  onSelectFont={(key) => {
                    setPrimaryFontKey(key)
                    triggerRegenerate()
                  }}
                  onUploadFont={(file) => void handleUploadCustomFont(file)}
                />
              )}
            </div>

            {/* 右侧边缘拖拽调节宽度手柄（双击恢复默认 328px） */}
            {isWideViewport && (
              <div
                role="separator"
                aria-orientation="vertical"
                aria-label="拖拽调节参数面板宽度"
                title="左右拖拽调整面板宽度（双击恢复默认）"
                onPointerDown={handleStartResize}
                onDoubleClick={() => setPanelWidth(DEFAULT_PANEL_WIDTH)}
                className="group absolute top-3 bottom-3 right-0 w-2 cursor-col-resize flex items-center justify-center"
              >
                <span className="w-[3px] h-10 rounded-full bg-border/0 group-hover:bg-primary/50 transition-colors" />
              </div>
            )}
          </Card>
        )}

        {/* 导入单词 / 智能分词弹窗 */}
        <ImportWordsDialog
          isOpen={isImportOpen}
          onOpenChange={setIsImportOpen}
          onConfirmImport={handleConfirmImport}
        />
      </div>
    </TooltipProvider>
  )
}
