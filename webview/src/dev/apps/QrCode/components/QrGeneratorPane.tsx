/** @jsxImportSource react */
/**
 * 草料风「二维码生成」工作台（ExPub WebUI / coss 体系）：
 * - 二维码内容：7 类无底槽轻量胶囊（含「多行批量生码」）自由换行 + InputGroup；
 * - 外观样式：基于 coss 原生 Accordion 按需展开，覆盖 12 码点 / 10 码眼 / 3 种前景模式（含前景图 & 径向渐变）
 *   / 11 款内置 Logo 图库 / 8 款标签外框（含横版信息卡、公众号横卡、竖版海报）/ 码版本锁定 / 自定义导出像素
 *   / 「另存为我的样式」本地收藏；
 * - 右侧单张统一分割 Card（上半区二维码直出无套框、全宽分隔线、下半区整块导出 + 排版 A4 + 可扫性自检）。
 */
import { useEffect, useMemo, useRef, useState } from 'react'
import {
  AlertTriangle,
  BookmarkPlus,
  Check,
  ClipboardPaste,
  Code2,
  Contact,
  Copy,
  Download,
  Frame as FrameIcon,
  History,
  Image as ImageIcon,
  ImagePlus,
  Layers,
  Loader2,
  Mail,
  Palette,
  Phone,
  Printer,
  RotateCcw,
  ShieldCheck,
  Shapes,
  SlidersHorizontal,
  Sparkles,
  Trash2,
  Type,
  Wifi,
  X,
} from 'lucide-react'
import { clamp, defaultTo } from 'es-toolkit/compat'
import { isNil, isNotNil, isString, isUndefined } from 'es-toolkit/predicate'
import {
  Accordion,
  AccordionItem,
  AccordionPanel,
  AccordionTrigger,
} from '@shadcn/components/ui/accordion.tsx'
import { Alert, AlertDescription, AlertTitle } from '@shadcn/components/ui/alert.tsx'
import { Badge } from '@shadcn/components/ui/badge.tsx'
import { Button } from '@shadcn/components/ui/button.tsx'
import { Card } from '@shadcn/components/ui/card.tsx'
import { ColorCheckerboard } from '@shadcn/components/ui/color-canvas.tsx'
import { ColorPicker } from '@shadcn/components/ui/color-picker.tsx'
import {
  Frame,
  FrameHeader,
  FramePanel,
  FrameTitle,
} from '@shadcn/components/ui/frame.tsx'
import { Input } from '@shadcn/components/ui/input.tsx'
import { Label } from '@shadcn/components/ui/label.tsx'
import { Popover, PopoverContent, PopoverTrigger } from '@shadcn/components/ui/popover.tsx'
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@shadcn/components/ui/select.tsx'
import { Slider } from '@shadcn/components/ui/slider.tsx'
import { Switch } from '@shadcn/components/ui/switch.tsx'
import { Textarea } from '@shadcn/components/ui/textarea.tsx'
import { toast } from '@shadcn/lib/toast'
import { cn } from '@shadcn/lib/utils'
import { copyImageDesktop, readClipboardImageDesktop, saveFileDesktop } from '@dev/desktop'
import { useQrSavedStylesStore } from '../store/useQrSavedStylesStore'
import {
  DEFAULT_QR_STYLE,
  QR_GRADIENT_SWATCHES,
  QR_SOLID_SWATCHES,
  QR_STYLE_PRESETS,
  type I_QrContentState,
  type I_QrHistoryEntry,
  type I_QrStyleConfig,
  type T_QrBuiltinLogo,
  type T_QrContentType,
  type T_QrDotStyle,
  type T_QrErrorLevel,
  type T_QrEyeStyle,
  type T_QrForegroundMode,
  type T_QrFrameStyle,
  type T_QrGradientDirection,
  type T_QrLogoShape,
} from '../types'
import { BUILTIN_LOGO_GALLERY } from '../utils/logoLibrary'
import { buildQrPayloadText, parseBatchQrLines, parseQrContent } from '../utils/payload'
import { decodeQrFromCanvas } from '../utils/qrDecoder'
import { rasterizeQrSvgToPng, renderStyledQrSvg } from '../utils/qrSvgRenderer'
import { QrA4PrintDialog } from './QrA4PrintDialog'
import {
  DotThumb,
  EyeThumb,
  FrameThumb,
  LogoThumb,
  PresetMiniQr,
} from './QrStyleThumbnails'

const CONTENT_TABS: Array<{ id: T_QrContentType; label: string; icon: typeof Type }> = [
  { id: 'text', label: '文本 / 网址', icon: Type },
  { id: 'wifi', label: 'Wi-Fi', icon: Wifi },
  { id: 'vcard', label: '名片', icon: Contact },
  { id: 'email', label: '邮箱', icon: Mail },
  { id: 'sms', label: '电话/短信', icon: Phone },
  { id: 'batch', label: '批量多行', icon: Layers },
]

const DOT_OPTIONS: Array<{ value: T_QrDotStyle; label: string }> = [
  { value: 'square', label: '方块' },
  { value: 'rounded', label: '圆角' },
  { value: 'liquid', label: '液化' },
  { value: 'dots', label: '大圆点' },
  { value: 'small-dots', label: '小圆点' },
  { value: 'small-square', label: '小方点' },
  { value: 'h-bars', label: '横条纹' },
  { value: 'v-bars', label: '竖条纹' },
  { value: 'tiles', label: '瓷砖' },
  { value: 'diamond', label: '菱形' },
  { value: 'star', label: '星形' },
  { value: 'grid', label: '网格' },
]

const EYE_OPTIONS: Array<{ value: T_QrEyeStyle; label: string }> = [
  { value: 'square', label: '方正' },
  { value: 'rounded', label: '圆角' },
  { value: 'circle', label: '圆形' },
  { value: 'thin-circle', label: '细圆形' },
  { value: 'leaf', label: '叶形' },
  { value: 'single-corner', label: '单圆角' },
  { value: 'bubble', label: '气泡' },
  { value: 'diamond', label: '菱形' },
  { value: 'star', label: '星形' },
  { value: 'dot-matrix', label: '点阵眼' },
]

const FG_MODE_OPTIONS: Array<{ value: T_QrForegroundMode; label: string }> = [
  { value: 'solid', label: '纯色' },
  { value: 'gradient', label: '渐变色' },
  { value: 'image', label: '前景图' },
]

const GRADIENT_DIR_OPTIONS: Array<{
  value: Exclude<T_QrGradientDirection, 'none'>
  label: string
}> = [
  { value: 'horizontal', label: '水平' },
  { value: 'vertical', label: '垂直' },
  { value: 'diagonal', label: '对角' },
  { value: 'radial', label: '中心径向' },
]

const FRAME_OPTIONS: Array<{ value: T_QrFrameStyle; label: string }> = [
  { value: 'none', label: '无外框' },
  { value: 'scan-box', label: '扫一扫框' },
  { value: 'bottom-label', label: '底部标语' },
  { value: 'card', label: '展板卡片' },
  { value: 'top-bottom', label: '顶底双标' },
  { value: 'horizontal-info', label: '横版信息卡' },
  { value: 'wechat-banner', label: '公众号横卡' },
  { value: 'poster', label: '竖版展板' },
]

const LOGO_SHAPE_OPTIONS: Array<{ value: T_QrLogoShape; label: string }> = [
  { value: 'original', label: '原图' },
  { value: 'square', label: '矩形' },
  { value: 'rounded', label: '圆角矩形' },
  { value: 'circle', label: '圆形' },
]

const ERROR_LEVEL_OPTIONS: Array<{ value: T_QrErrorLevel; label: string; desc: string }> = [
  { value: 'L', label: 'L · 7%', desc: '最简洁' },
  { value: 'M', label: 'M · 15%', desc: '常规' },
  { value: 'Q', label: 'Q · 25%', desc: '较强' },
  { value: 'H', label: 'H · 30%', desc: 'Logo 推荐' },
]

const QR_VERSION_OPTIONS: Array<{ value: string; label: string }> = [
  { value: '0', label: '自动（按内容最简）' },
  ...Array.from({ length: 15 }, (_, idx) => {
    const v = idx + 1
    const modules = 17 + v * 4
    return { value: String(v), label: `V${v}（${modules}×${modules}）` }
  }),
]

const EXPORT_SIZE_OPTIONS = [300, 500, 1000, 2000]

const LOGO_TILE_LIST: Array<{ value: T_QrBuiltinLogo; label: string }> = [
  { value: 'none', label: '无 Logo' },
  ...BUILTIN_LOGO_GALLERY.map((item) => ({ value: item.value, label: item.label })),
  { value: 'custom', label: '自定义' },
]

export interface I_QrGeneratorPaneProps {
  content: I_QrContentState
  onContentChange: (next: I_QrContentState) => void
  style: I_QrStyleConfig
  onStyleChange: (next: I_QrStyleConfig) => void
  history: I_QrHistoryEntry[]
  onRecordHistory: (props: { mode: 'generate' | 'decode'; content: string; kindLabel: string }) => void
  onPickHistory: (entry: I_QrHistoryEntry) => void
  onRemoveHistory: (id: string) => void
  onClearHistory: () => void
}

function downloadBlobBrowser(blob: Blob, fileName: string): void {
  const url = URL.createObjectURL(blob)
  const link = document.createElement('a')
  link.href = url
  link.download = fileName
  link.click()
  window.setTimeout(() => URL.revokeObjectURL(url), 1000)
}

function rgbaToDataUrl(props: { rgba: Uint8Array; width: number; height: number }): string | null {
  const canvas = document.createElement('canvas')
  canvas.width = props.width
  canvas.height = props.height
  const ctx = canvas.getContext('2d')
  if (isNil(ctx)) return null
  const imageData = ctx.createImageData(props.width, props.height)
  imageData.data.set(props.rgba.subarray(0, props.width * props.height * 4))
  ctx.putImageData(imageData, 0, 0)
  return canvas.toDataURL('image/png')
}

async function readClipboardImageAsDataUrl(): Promise<string | null> {
  const desktopImg = await readClipboardImageDesktop()
  if (isNotNil(desktopImg)) {
    return rgbaToDataUrl(desktopImg)
  }
  if (isNotNil(navigator.clipboard?.read)) {
    const items = await navigator.clipboard.read()
    for (const item of items) {
      const imgType = item.types.find((t) => t.startsWith('image/'))
      if (isNotNil(imgType)) {
        const blob = await item.getType(imgType)
        return await new Promise<string | null>((resolve) => {
          const reader = new FileReader()
          reader.onload = () => resolve(isString(reader.result) ? reader.result : null)
          reader.onerror = () => resolve(null)
          reader.readAsDataURL(blob)
        })
      }
    }
  }
  return null
}

function readFileAsDataUrl(file: File, onDone: (dataUrl: string) => void): void {
  const reader = new FileReader()
  reader.onload = () => {
    if (isString(reader.result)) onDone(reader.result)
  }
  reader.readAsDataURL(file)
}

/** 将当前矢量 SVG 轻量光栅化到离屏画布并用本地解码引擎校验是否可稳定扫码 */
async function verifyQrSvgScannable(props: {
  svg: string
  width: number
  height: number
  expectedText: string
  isTransparentBg: boolean
}): Promise<boolean> {
  const targetW = 520
  const targetH = Math.max(1, Math.round((targetW * props.height) / props.width))
  const svgBlob = new Blob([props.svg], { type: 'image/svg+xml;charset=utf-8' })
  const url = URL.createObjectURL(svgBlob)
  try {
    const img = await new Promise<HTMLImageElement>((resolve, reject) => {
      const el = new Image()
      el.onload = () => resolve(el)
      el.onerror = () => reject(new Error('SVG 光栅化失败'))
      el.src = url
    })
    const canvas = document.createElement('canvas')
    canvas.width = targetW
    canvas.height = targetH
    const ctx = canvas.getContext('2d')
    if (isNil(ctx)) return false
    if (props.isTransparentBg) {
      ctx.fillStyle = '#FFFFFF'
      ctx.fillRect(0, 0, targetW, targetH)
    }
    ctx.drawImage(img, 0, 0, targetW, targetH)
    const decoded = await decodeQrFromCanvas(canvas)
    return decoded.items.some((item) => item.raw === props.expectedText)
  } finally {
    URL.revokeObjectURL(url)
  }
}

export function QrGeneratorPane({
  content,
  onContentChange,
  style,
  onStyleChange,
  history,
  onRecordHistory,
  onPickHistory,
  onRemoveHistory,
  onClearHistory,
}: I_QrGeneratorPaneProps) {
  const { savedStyles, saveStyle, removeSavedStyle } = useQrSavedStylesStore()
  const [activePresetId, setActivePresetId] = useState<string | null>('classic')
  const [isExporting, setIsExporting] = useState(false)
  const [isCopiedSvg, setIsCopiedSvg] = useState(false)
  const [isCopiedPng, setIsCopiedPng] = useState(false)
  const [scanCheckState, setScanCheckState] = useState<'idle' | 'checking' | 'pass' | 'fail'>('idle')
  const [isA4Open, setIsA4Open] = useState(false)
  const [isSavePopoverOpen, setIsSavePopoverOpen] = useState(false)
  const [saveStyleName, setSaveStyleName] = useState('')
  const [customSizeDraft, setCustomSizeDraft] = useState(String(style.exportSize))
  const [selectedBatchIdx, setSelectedBatchIdx] = useState(0)

  const logoInputRef = useRef<HTMLInputElement>(null)
  const fgImageInputRef = useRef<HTMLInputElement>(null)
  const bgImageInputRef = useRef<HTMLInputElement>(null)

  const batchItems = useMemo(
    () => (content.type === 'batch' ? parseBatchQrLines(content.batchLines, 60) : []),
    [content.type, content.batchLines],
  )

  useEffect(() => {
    setCustomSizeDraft(String(style.exportSize))
  }, [style.exportSize])

  useEffect(() => {
    if (selectedBatchIdx >= batchItems.length) {
      setSelectedBatchIdx(0)
    }
  }, [batchItems.length, selectedBatchIdx])

  const payloadText = useMemo(() => {
    if (content.type === 'batch') {
      return defaultTo(batchItems[selectedBatchIdx], '')
    }
    return buildQrPayloadText(content)
  }, [content, batchItems, selectedBatchIdx])

  const rendered = useMemo(() => {
    if (payloadText === '') return { result: null, error: null }
    try {
      return {
        result: renderStyledQrSvg({ text: payloadText, style }),
        error: null,
      }
    } catch (err: unknown) {
      return {
        result: null,
        error: err instanceof Error ? err.message : '内容超出二维码容量上限，请精简文本',
      }
    }
  }, [payloadText, style])

  const batchPreviewCards = useMemo(() => {
    if (content.type !== 'batch') return []
    return batchItems.slice(0, 12).map((line, index) => {
      try {
        const res = renderStyledQrSvg({ text: line, style })
        return { index, line, svg: res.svg, error: null }
      } catch {
        return { index, line, svg: null, error: '内容超容' }
      }
    })
  }, [content.type, batchItems, style])

  // 内容或样式每次变更时持续自动触发可扫性自检（240ms 防抖 + 竞态丢弃，不弹干扰提示）
  const renderedResult = rendered.result
  useEffect(() => {
    if (isNil(renderedResult) || payloadText === '') {
      setScanCheckState('idle')
      return
    }
    let isCancelled = false
    setScanCheckState('checking')
    const timer = window.setTimeout(() => {
      void verifyQrSvgScannable({
        svg: renderedResult.svg,
        width: renderedResult.width,
        height: renderedResult.height,
        expectedText: payloadText,
        isTransparentBg: style.isTransparentBg,
      })
        .then((isMatched) => {
          if (!isCancelled) {
            setScanCheckState(isMatched ? 'pass' : 'fail')
          }
        })
        .catch(() => {
          if (!isCancelled) {
            setScanCheckState('fail')
          }
        })
    }, 240)
    return () => {
      isCancelled = true
      window.clearTimeout(timer)
    }
  }, [renderedResult, payloadText, style.isTransparentBg])

  const patchStyle = (patch: Partial<I_QrStyleConfig>, presetId?: string | null) => {
    onStyleChange({ ...style, ...patch })
    if (!isUndefined(presetId)) {
      setActivePresetId(presetId)
    }
  }

  /** 套用内置预设时干净重置视觉字段，保留用户的容错/版本/边距/导出像素设定，避免前一套 Logo 或自定义色残留 */
  const applyPreset = (patch: Partial<I_QrStyleConfig>, presetId: string) => {
    onStyleChange({
      ...DEFAULT_QR_STYLE,
      errorLevel: style.errorLevel,
      qrVersion: style.qrVersion,
      margin: style.margin,
      exportSize: style.exportSize,
      ...patch,
    })
    setActivePresetId(presetId)
  }

  const recordCurrent = () => {
    if (payloadText === '') return
    const parsed = parseQrContent(payloadText)
    onRecordHistory({ mode: 'generate', content: payloadText, kindLabel: parsed.kindLabel })
  }

  const handleDownloadPng = async () => {
    if (isNil(rendered.result)) return
    setIsExporting(true)
    try {
      const { blob, bytes } = await rasterizeQrSvgToPng({
        svg: rendered.result.svg,
        width: rendered.result.width,
        height: rendered.result.height,
        exportWidthPx: style.exportSize,
      })
      const fileName = `expub-qr-${style.exportSize}px.png`
      const desktopPath = await saveFileDesktop({ fileName, data: bytes })
      if (isNil(desktopPath)) {
        downloadBlobBrowser(blob, fileName)
        toast.success(`已导出 ${style.exportSize}px 高清 PNG`)
      } else if (desktopPath !== '') {
        toast.success('已保存高清 PNG')
      }
      recordCurrent()
    } catch (err: unknown) {
      toast.error(err instanceof Error ? err.message : '导出 PNG 失败')
    } finally {
      setIsExporting(false)
    }
  }

  const handleCopyPng = async () => {
    if (isNil(rendered.result)) return
    setIsExporting(true)
    try {
      const { blob, bytes } = await rasterizeQrSvgToPng({
        svg: rendered.result.svg,
        width: rendered.result.width,
        height: rendered.result.height,
        exportWidthPx: style.exportSize,
      })
      const desktopDone = await copyImageDesktop({ data: bytes })
      if (isNil(desktopDone)) {
        const ClipboardItemCtor = globalThis.ClipboardItem
        if (isNil(ClipboardItemCtor) || isNil(navigator.clipboard?.write)) {
          throw new Error('当前浏览器不支持复制图片，请点击「下载 PNG」')
        }
        await navigator.clipboard.write([new ClipboardItemCtor({ 'image/png': blob })])
      }
      setIsCopiedPng(true)
      toast.success('二维码 PNG 已复制到剪贴板')
      recordCurrent()
      window.setTimeout(() => setIsCopiedPng(false), 1600)
    } catch (err: unknown) {
      toast.error(err instanceof Error ? err.message : '复制图片失败')
    } finally {
      setIsExporting(false)
    }
  }

  const handleDownloadSvg = async () => {
    if (isNil(rendered.result)) return
    const fileName = 'expub-qr-vector.svg'
    const bytes = new TextEncoder().encode(rendered.result.svg)
    const desktopPath = await saveFileDesktop({ fileName, data: bytes })
    if (isNil(desktopPath)) {
      const blob = new Blob([rendered.result.svg], { type: 'image/svg+xml;charset=utf-8' })
      downloadBlobBrowser(blob, fileName)
      toast.success('已导出矢量 SVG')
    } else if (desktopPath !== '') {
      toast.success('已保存矢量 SVG')
    }
    recordCurrent()
  }

  const handleCopySvgCode = async () => {
    if (isNil(rendered.result)) return
    try {
      await navigator.clipboard.writeText(rendered.result.svg)
      setIsCopiedSvg(true)
      toast.success('SVG 代码已复制')
      recordCurrent()
      window.setTimeout(() => setIsCopiedSvg(false), 1600)
    } catch {
      toast.error('复制 SVG 代码失败')
    }
  }

  const handleSelfScanCheck = async () => {
    if (isNil(rendered.result)) return
    setScanCheckState('checking')
    try {
      const isMatched = await verifyQrSvgScannable({
        svg: rendered.result.svg,
        width: rendered.result.width,
        height: rendered.result.height,
        expectedText: payloadText,
        isTransparentBg: style.isTransparentBg,
      })
      if (isMatched) {
        setScanCheckState('pass')
        toast.success('自检通过：该样式可稳定扫码识别')
      } else {
        setScanCheckState('fail')
        toast.warning('当前配色、前景图或 Logo 可能影响扫码，建议提高对比度')
      }
    } catch {
      setScanCheckState('fail')
      toast.warning('可读性自检未通过，请调高前/背景对比度')
    }
  }

  const handlePasteAssetImage = async (target: 'logo' | 'fg' | 'bg') => {
    try {
      const dataUrl = await readClipboardImageAsDataUrl()
      if (isNil(dataUrl)) {
        toast.warning('剪贴板里没有检测到图片')
        return
      }
      if (target === 'logo') {
        patchStyle({ logoType: 'custom', customLogoDataUrl: dataUrl }, null)
        toast.success('已从剪贴板粘贴 Logo')
      } else if (target === 'fg') {
        patchStyle({ fgMode: 'image', fgImageDataUrl: dataUrl }, null)
        toast.success('已应用剪贴板前景图')
      } else {
        patchStyle({ bgImageDataUrl: dataUrl, isTransparentBg: false }, null)
        toast.success('已应用剪贴板背景图')
      }
    } catch {
      toast.error('读取剪贴板图片失败，请点击上传文件')
    }
  }

  const handleSaveCurrentStyle = () => {
    const saved = saveStyle({
      name: saveStyleName.trim() !== '' ? saveStyleName.trim() : `我的样式 ${savedStyles.length + 1}`,
      style,
    })
    setActivePresetId(saved.id)
    setSaveStyleName('')
    setIsSavePopoverOpen(false)
    toast.success(`已收藏样式「${saved.name}」`)
  }

  const commitCustomExportSize = () => {
    const parsed = Number.parseInt(customSizeDraft, 10)
    if (Number.isNaN(parsed)) {
      setCustomSizeDraft(String(style.exportSize))
      return
    }
    const clamped = clamp(parsed, 200, 3000)
    patchStyle({ exportSize: clamped }, null)
    setCustomSizeDraft(String(clamped))
  }

  const hasLogoActive =
    style.logoType !== 'none' &&
    (style.logoType !== 'custom' || style.customLogoDataUrl !== '')

  const effectiveErrorLevel: T_QrErrorLevel =
    hasLogoActive && (style.errorLevel === 'L' || style.errorLevel === 'M')
      ? 'H'
      : style.errorLevel

  // A4 打印条目列表：批量模式传入全部多行，普通模式传当前单条（自动铺满整页）
  const a4Entries = useMemo(() => {
    if (content.type === 'batch') {
      return batchItems.map((line) => ({ text: line, caption: line }))
    }
    if (payloadText === '') return []
    return [{ text: payloadText, caption: payloadText }]
  }, [content.type, batchItems, payloadText])

  // Accordion 折叠态摘要文本
  const activePresetName = defaultTo(
    QR_STYLE_PRESETS.find((item) => item.id === activePresetId)?.name,
    defaultTo(
      savedStyles.find((item) => item.id === activePresetId)?.name,
      '自定义',
    ),
  )
  const activeDotLabel = defaultTo(
    DOT_OPTIONS.find((item) => item.value === style.dotStyle)?.label,
    '方块',
  )
  const activeEyeLabel = defaultTo(
    EYE_OPTIONS.find((item) => item.value === style.eyeStyle)?.label,
    '方正',
  )
  const activeColorSummary =
    style.fgMode === 'image'
      ? '前景图'
      : style.fgMode === 'gradient'
        ? defaultTo(
            GRADIENT_DIR_OPTIONS.find((d) => d.value === style.gradientDirection)?.label,
            '渐变',
          ) + '渐变'
        : '纯色'
  const activeLogoLabel = defaultTo(
    LOGO_TILE_LIST.find((item) => item.value === style.logoType)?.label,
    '无 Logo',
  )
  const activeFrameLabel = defaultTo(
    FRAME_OPTIONS.find((item) => item.value === style.frameStyle)?.label,
    '无外框',
  )
  const isLandscapeFrame =
    style.frameStyle === 'horizontal-info' || style.frameStyle === 'wechat-banner'

  return (
    <>
      <div className="grid min-w-0 grid-cols-1 items-start gap-4 md:grid-cols-[minmax(0,1fr)_280px] lg:grid-cols-[minmax(0,1fr)_328px] lg:gap-5 xl:grid-cols-[minmax(0,1fr)_344px]">
        {/* 区域 1：二维码内容（无底槽轻量胶囊自由换行 + 7 类输入） */}
        <Frame className="@container min-w-0 md:col-start-1 md:row-start-1">
          <FrameHeader className="px-3.5 py-2">
            <FrameTitle>二维码内容</FrameTitle>
            <span className="shrink-0 font-mono text-[11px] text-muted-foreground tabular-nums">
              {content.type === 'batch' ? `${batchItems.length} 条批量` : `${payloadText.length} 字符`}
            </span>
          </FrameHeader>

          <FramePanel className="space-y-3.5 p-3.5 sm:p-4">
            <div
              role="tablist"
              aria-label="二维码内容类型"
              className="flex flex-wrap items-center gap-1.5"
            >
              {CONTENT_TABS.map((tab) => {
                const Icon = tab.icon
                const isActive = content.type === tab.id
                return (
                  <button
                    key={tab.id}
                    type="button"
                    role="tab"
                    aria-selected={isActive}
                    onClick={() => onContentChange({ ...content, type: tab.id })}
                    className={cn(
                      'inline-flex h-8 cursor-pointer items-center gap-1.5 rounded-full border px-3 text-xs font-medium whitespace-nowrap transition-colors outline-none focus-visible:ring-2 focus-visible:ring-ring',
                      isActive
                        ? 'border-primary/35 bg-primary/10 text-primary'
                        : 'border-border/75 bg-transparent text-muted-foreground hover:border-border hover:bg-muted/50 hover:text-foreground',
                    )}
                  >
                    <Icon className="size-3.5 shrink-0" />
                    <span>{tab.label}</span>
                  </button>
                )
              })}
            </div>

            {/* 1. 文本 / 网址（统一入口，网址即纯文本） */}
            {content.type === 'text' && (
              <div className="space-y-2">
                <div className="relative">
                  <Textarea
                    id="qr-text-input"
                    rows={3}
                    value={content.text}
                    onChange={(e) => onContentChange({ ...content, text: e.target.value })}
                    placeholder="输入网址（https://...）或任意文本，实时生成二维码…"
                    spellCheck={false}
                    className="pr-8 font-mono text-xs leading-relaxed"
                  />
                  {content.text !== '' && (
                    <button
                      type="button"
                      aria-label="清空内容"
                      onClick={() => onContentChange({ ...content, text: '' })}
                      className="absolute top-2 right-2 flex size-6 cursor-pointer items-center justify-center rounded-md text-muted-foreground transition-colors hover:bg-muted hover:text-foreground"
                    >
                      <X className="size-3.5" />
                    </button>
                  )}
                </div>

                {content.text.trim() !== '' &&
                  !content.text.includes('\n') &&
                  /^(?:www\.|[a-z0-9-]+\.(?:com|cn|net|org|io|dev|top|app|pages\.dev))/i.test(
                    content.text.trim(),
                  ) &&
                  !/^[a-z][a-z0-9+.-]*:/i.test(content.text.trim()) && (
                    <div className="flex flex-wrap items-center justify-between gap-2 rounded-lg border border-border/70 bg-muted/35 px-3 py-1.5 text-xs text-muted-foreground">
                      <span>检测到疑似域名，补全协议头后扫码可直接打开网页</span>
                      <Button
                        type="button"
                        size="xs"
                        variant="outline"
                        onClick={() =>
                          onContentChange({ ...content, text: `https://${content.text.trim()}` })
                        }
                      >
                        补全 https://
                      </Button>
                    </div>
                  )}
              </div>
            )}

            {/* 3. Wi-Fi */}
            {content.type === 'wifi' && (
              <div className="space-y-3">
                <div className="grid grid-cols-1 gap-3 @[420px]:grid-cols-2">
                  <div className="space-y-1.5">
                    <Label htmlFor="qr-wifi-ssid" className="text-xs">
                      Wi-Fi 名称 (SSID)
                    </Label>
                    <Input
                      id="qr-wifi-ssid"
                      value={content.wifi.ssid}
                      onChange={(e) =>
                        onContentChange({
                          ...content,
                          wifi: { ...content.wifi, ssid: e.target.value },
                        })
                      }
                      placeholder="例如 Studio-5G"
                    />
                  </div>
                  <div className="space-y-1.5">
                    <Label className="text-xs">加密方式</Label>
                    <div className="flex flex-wrap gap-1.5">
                      {(
                        [
                          { value: 'WPA', label: 'WPA/2' },
                          { value: 'WEP', label: 'WEP' },
                          { value: 'nopass', label: '无密码' },
                        ] as const
                      ).map((opt) => {
                        const isActive = content.wifi.encryption === opt.value
                        return (
                          <button
                            key={opt.value}
                            type="button"
                            onClick={() =>
                              onContentChange({
                                ...content,
                                wifi: { ...content.wifi, encryption: opt.value },
                              })
                            }
                            className={cn(
                              'h-8 flex-1 cursor-pointer rounded-lg border px-2.5 text-xs font-medium transition-colors',
                              isActive
                                ? 'border-primary/35 bg-primary/10 text-primary'
                                : 'border-border/75 bg-transparent text-muted-foreground hover:bg-muted/50 hover:text-foreground',
                            )}
                          >
                            {opt.label}
                          </button>
                        )
                      })}
                    </div>
                  </div>
                </div>
                {content.wifi.encryption !== 'nopass' && (
                  <div className="space-y-1.5">
                    <Label htmlFor="qr-wifi-pass" className="text-xs">
                      连接密码
                    </Label>
                    <Input
                      id="qr-wifi-pass"
                      value={content.wifi.password}
                      onChange={(e) =>
                        onContentChange({
                          ...content,
                          wifi: { ...content.wifi, password: e.target.value },
                        })
                      }
                      placeholder="输入 Wi-Fi 密码"
                      className="font-mono text-xs"
                    />
                  </div>
                )}
                <div className="flex items-center justify-between rounded-lg border border-border/70 bg-muted/25 px-3 py-2">
                  <span className="text-xs text-muted-foreground">隐藏网络（不广播 SSID）</span>
                  <Switch
                    size="sm"
                    checked={content.wifi.isHidden}
                    onCheckedChange={(checked) =>
                      onContentChange({
                        ...content,
                        wifi: { ...content.wifi, isHidden: checked },
                      })
                    }
                  />
                </div>
              </div>
            )}

            {/* 4. 电子名片 */}
            {content.type === 'vcard' && (
              <div className="space-y-3">
                <div className="grid grid-cols-1 gap-3 @[420px]:grid-cols-2">
                  <div className="space-y-1.5">
                    <Label htmlFor="qr-vc-name" className="text-xs">姓名</Label>
                    <Input
                      id="qr-vc-name"
                      value={content.vcard.fullName}
                      onChange={(e) =>
                        onContentChange({
                          ...content,
                          vcard: { ...content.vcard, fullName: e.target.value },
                        })
                      }
                      placeholder="张三"
                    />
                  </div>
                  <div className="space-y-1.5">
                    <Label htmlFor="qr-vc-phone" className="text-xs">手机号</Label>
                    <Input
                      id="qr-vc-phone"
                      value={content.vcard.phone}
                      onChange={(e) =>
                        onContentChange({
                          ...content,
                          vcard: { ...content.vcard, phone: e.target.value },
                        })
                      }
                      placeholder="138 0000 0000"
                    />
                  </div>
                  <div className="space-y-1.5">
                    <Label htmlFor="qr-vc-org" className="text-xs">公司 / 组织</Label>
                    <Input
                      id="qr-vc-org"
                      value={content.vcard.org}
                      onChange={(e) =>
                        onContentChange({
                          ...content,
                          vcard: { ...content.vcard, org: e.target.value },
                        })
                      }
                      placeholder="ExPub Studio"
                    />
                  </div>
                  <div className="space-y-1.5">
                    <Label htmlFor="qr-vc-title" className="text-xs">职位</Label>
                    <Input
                      id="qr-vc-title"
                      value={content.vcard.title}
                      onChange={(e) =>
                        onContentChange({
                          ...content,
                          vcard: { ...content.vcard, title: e.target.value },
                        })
                      }
                      placeholder="产品设计师"
                    />
                  </div>
                  <div className="space-y-1.5">
                    <Label htmlFor="qr-vc-email" className="text-xs">邮箱</Label>
                    <Input
                      id="qr-vc-email"
                      value={content.vcard.email}
                      onChange={(e) =>
                        onContentChange({
                          ...content,
                          vcard: { ...content.vcard, email: e.target.value },
                        })
                      }
                      placeholder="hello@example.com"
                    />
                  </div>
                  <div className="space-y-1.5">
                    <Label htmlFor="qr-vc-url" className="text-xs">主页网址</Label>
                    <Input
                      id="qr-vc-url"
                      value={content.vcard.url}
                      onChange={(e) =>
                        onContentChange({
                          ...content,
                          vcard: { ...content.vcard, url: e.target.value },
                        })
                      }
                      placeholder="https://example.com"
                    />
                  </div>
                </div>
                <div className="space-y-1.5">
                  <Label htmlFor="qr-vc-addr" className="text-xs">地址（可选）</Label>
                  <Input
                    id="qr-vc-addr"
                    value={content.vcard.address}
                    onChange={(e) =>
                      onContentChange({
                        ...content,
                        vcard: { ...content.vcard, address: e.target.value },
                      })
                    }
                    placeholder="上海市徐汇区…"
                  />
                </div>
              </div>
            )}

            {/* 5. 邮箱 */}
            {content.type === 'email' && (
              <div className="space-y-3">
                <div className="grid grid-cols-1 gap-3 @[420px]:grid-cols-2">
                  <div className="space-y-1.5">
                    <Label htmlFor="qr-mail-to" className="text-xs">收件人邮箱</Label>
                    <Input
                      id="qr-mail-to"
                      value={content.email.to}
                      onChange={(e) =>
                        onContentChange({
                          ...content,
                          email: { ...content.email, to: e.target.value },
                        })
                      }
                      placeholder="contact@example.com"
                    />
                  </div>
                  <div className="space-y-1.5">
                    <Label htmlFor="qr-mail-sub" className="text-xs">邮件主题</Label>
                    <Input
                      id="qr-mail-sub"
                      value={content.email.subject}
                      onChange={(e) =>
                        onContentChange({
                          ...content,
                          email: { ...content.email, subject: e.target.value },
                        })
                      }
                      placeholder="合作咨询"
                    />
                  </div>
                </div>
                <div className="space-y-1.5">
                  <Label htmlFor="qr-mail-body" className="text-xs">邮件正文（可选）</Label>
                  <Textarea
                    id="qr-mail-body"
                    rows={2}
                    value={content.email.body}
                    onChange={(e) =>
                      onContentChange({
                        ...content,
                        email: { ...content.email, body: e.target.value },
                      })
                    }
                    placeholder="预设邮件内容…"
                  />
                </div>
              </div>
            )}

            {/* 6. 电话 / 短信 */}
            {content.type === 'sms' && (
              <div className="space-y-3">
                <div className="space-y-1.5">
                  <Label htmlFor="qr-sms-phone" className="text-xs">电话 / 手机号</Label>
                  <Input
                    id="qr-sms-phone"
                    value={content.sms.phone}
                    onChange={(e) =>
                      onContentChange({
                        ...content,
                        sms: { ...content.sms, phone: e.target.value },
                      })
                    }
                    placeholder="留空下方短信内容时生成「一键拨号」二维码"
                  />
                </div>
                <div className="space-y-1.5">
                  <Label htmlFor="qr-sms-msg" className="text-xs">短信内容（可选）</Label>
                  <Textarea
                    id="qr-sms-msg"
                    rows={2}
                    value={content.sms.message}
                    onChange={(e) =>
                      onContentChange({
                        ...content,
                        sms: { ...content.sms, message: e.target.value },
                      })
                    }
                    placeholder="填写后扫码将打开短信并预填内容"
                  />
                </div>
              </div>
            )}

            {/* 7. 批量多行生码 */}
            {content.type === 'batch' && (
              <div className="space-y-3">
                <Textarea
                  id="qr-batch-input"
                  rows={4}
                  value={content.batchLines}
                  onChange={(e) => onContentChange({ ...content, batchLines: e.target.value })}
                  placeholder="每行输入一条网址、序列号或文本，最多支持 60 条同时拼版打印…"
                  className="font-mono text-xs"
                />
                <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-muted-foreground">
                  <span>
                    点击下方任意卡片可在右侧放大预览导出；整批可直接拼版到 A4 纸打印。
                  </span>
                  <Button
                    type="button"
                    size="xs"
                    disabled={batchItems.length === 0}
                    onClick={() => setIsA4Open(true)}
                  >
                    <Printer className="size-3" />
                    全部 {batchItems.length} 枚排版到 A4
                  </Button>
                </div>

                {batchPreviewCards.length > 0 && (
                  <div className="grid grid-cols-2 gap-2 @[440px]:grid-cols-3 @[600px]:grid-cols-4">
                    {batchPreviewCards.map((item) => {
                      const isSelected = selectedBatchIdx === item.index
                      return (
                        <button
                          key={`${item.index}-${item.line}`}
                          type="button"
                          onClick={() => setSelectedBatchIdx(item.index)}
                          className={cn(
                            'flex min-w-0 cursor-pointer flex-col items-center gap-1.5 rounded-xl border p-2 text-left transition-all',
                            isSelected
                              ? 'border-primary bg-primary/5 ring-1 ring-primary/25'
                              : 'border-border/75 bg-muted/15 hover:border-border hover:bg-muted/35',
                          )}
                        >
                          {isNotNil(item.svg) ? (
                            <div
                              className="w-full max-w-[96px] overflow-hidden rounded-md [&_svg]:block [&_svg]:h-auto [&_svg]:w-full"
                              dangerouslySetInnerHTML={{ __html: item.svg }}
                            />
                          ) : (
                            <div className="flex size-20 items-center justify-center rounded-md bg-muted text-[11px] text-destructive">
                              {item.error}
                            </div>
                          )}
                          <span className="w-full truncate text-center font-mono text-[10.5px] text-muted-foreground">
                            #{item.index + 1} {item.line}
                          </span>
                        </button>
                      )
                    })}
                  </div>
                )}
                {batchItems.length > 12 && (
                  <p className="text-[11px] text-muted-foreground">
                    仅缩略预览前 12 条，点击「排版到 A4」可排布全部 {batchItems.length} 条。
                  </p>
                )}
              </div>
            )}
          </FramePanel>
        </Frame>

        {/* 区域 2：单张统一分割 Card（上半区二维码直出无套框，全宽分隔线，下半区整块操作） */}
        <aside className="min-w-0 md:sticky md:top-20 md:col-start-2 md:row-span-2 md:row-start-1">
          <Card className="overflow-hidden p-0">
            <div className="flex flex-col items-center justify-center gap-2 bg-card p-4 sm:p-5">
              {isNotNil(rendered.error) ? (
                <Alert variant="error" className="w-full">
                  <AlertTitle>无法生成二维码</AlertTitle>
                  <AlertDescription>{rendered.error}</AlertDescription>
                </Alert>
              ) : isNotNil(rendered.result) ? (
                <>
                  <div
                    className={cn(
                      'relative w-full overflow-hidden rounded-xl [&_svg]:relative [&_svg]:z-10 [&_svg]:block [&_svg]:h-auto [&_svg]:w-full',
                      isLandscapeFrame ? 'max-w-[336px]' : 'max-w-[264px]',
                      style.isTransparentBg && 'ring-1 ring-border/60',
                    )}
                  >
                    {style.isTransparentBg && (
                      <ColorCheckerboard className="pointer-events-none absolute inset-0 rounded-none opacity-65" />
                    )}
                    <div dangerouslySetInnerHTML={{ __html: rendered.result.svg }} />
                  </div>
                  {rendered.result.isVersionFallback && (
                    <p className="text-center text-[11px] text-warning-foreground">
                      内容超出所锁版本 V{style.qrVersion} 容量，已自动升至 V{rendered.result.version}
                    </p>
                  )}
                </>
              ) : (
                <div className="flex aspect-square w-full max-w-[232px] items-center justify-center rounded-xl border border-dashed border-border text-xs text-muted-foreground">
                  输入内容后实时生成
                </div>
              )}
            </div>

            {/* 下半区：一整块全宽分隔的操作面板 */}
            <div className="space-y-2.5 border-t border-border/80 bg-muted/25 p-3.5 sm:p-4">
              <Button
                type="button"
                size="default"
                className="w-full"
                disabled={isNil(rendered.result) || isExporting}
                onClick={() => void handleDownloadPng()}
              >
                <Download className="size-4" />
                下载高清 PNG（{style.exportSize}px）
              </Button>

              <div className="grid grid-cols-2 gap-1.5 sm:gap-2">
                <Button
                  type="button"
                  size="sm"
                  variant="outline"
                  disabled={isNil(rendered.result) || isExporting}
                  onClick={() => void handleCopyPng()}
                  className="gap-1.5 bg-card px-2 text-xs whitespace-nowrap"
                >
                  {isCopiedPng ? (
                    <Check className="size-3.5 shrink-0 text-success-foreground" />
                  ) : (
                    <Copy className="size-3.5 shrink-0" />
                  )}
                  <span>{isCopiedPng ? '已复制图片' : '复制图片'}</span>
                </Button>
                <Button
                  type="button"
                  size="sm"
                  variant="outline"
                  disabled={isNil(rendered.result)}
                  onClick={() => void handleDownloadSvg()}
                  className="gap-1.5 bg-card px-2 text-xs whitespace-nowrap"
                >
                  <Download className="size-3.5 shrink-0" />
                  <span>导出 SVG</span>
                </Button>
                <Button
                  type="button"
                  size="sm"
                  variant="outline"
                  disabled={isNil(rendered.result)}
                  onClick={() => void handleCopySvgCode()}
                  className="gap-1.5 bg-card px-2 text-xs whitespace-nowrap"
                >
                  {isCopiedSvg ? (
                    <Check className="size-3.5 shrink-0 text-success-foreground" />
                  ) : (
                    <Code2 className="size-3.5 shrink-0" />
                  )}
                  <span>{isCopiedSvg ? '已复制代码' : '复制代码'}</span>
                </Button>
                <Button
                  type="button"
                  size="sm"
                  variant="outline"
                  disabled={a4Entries.length === 0}
                  onClick={() => setIsA4Open(true)}
                  className="gap-1.5 bg-card px-2 text-xs whitespace-nowrap"
                >
                  <Printer className="size-3.5 shrink-0" />
                  <span>排版 A4</span>
                </Button>
              </div>

              {/* 精致规格条 + 实时持续自动可扫性状态徽章 */}
              <div className="space-y-2 border-t border-border/65 pt-2.5">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  {isNotNil(rendered.result) ? (
                    <div
                      className="inline-flex h-6.5 items-stretch divide-x divide-border/75 overflow-hidden rounded-lg border border-border/75 bg-card font-mono text-[11px] leading-none tabular-nums shadow-2xs"
                      title={`二维码版本 V${rendered.result.version}，矩阵 ${rendered.result.moduleCount}×${rendered.result.moduleCount}，容错等级 ${effectiveErrorLevel}`}
                    >
                      <span className="inline-flex items-center px-2 font-semibold text-foreground">
                        V{rendered.result.version}
                      </span>
                      <span className="inline-flex items-center px-2 text-muted-foreground">
                        {rendered.result.moduleCount}×{rendered.result.moduleCount}
                      </span>
                      <span className="inline-flex items-center gap-1 px-2 text-muted-foreground">
                        <span>容错</span>
                        <strong className="font-semibold text-foreground">
                          {effectiveErrorLevel}
                        </strong>
                      </span>
                    </div>
                  ) : (
                    <span className="font-mono text-[11px] text-muted-foreground">等待输入内容</span>
                  )}

                  {isNotNil(rendered.result) && (
                    <button
                      type="button"
                      disabled={scanCheckState === 'checking'}
                      onClick={() => void handleSelfScanCheck()}
                      title="每次修改内容或样式均自动执行本地解码校验，点击可立即复检"
                      className={cn(
                        'inline-flex h-6.5 shrink-0 cursor-pointer items-center gap-1.5 rounded-full border px-2.5 text-[11px] leading-none font-medium transition-colors disabled:cursor-wait',
                        scanCheckState === 'pass' &&
                          'border-emerald-500/30 bg-emerald-500/10 text-emerald-700 hover:bg-emerald-500/15 dark:text-emerald-400',
                        scanCheckState === 'fail' &&
                          'border-amber-500/40 bg-amber-500/12 text-amber-700 hover:bg-amber-500/18 dark:text-amber-400',
                        (scanCheckState === 'checking' || scanCheckState === 'idle') &&
                          'border-border/75 bg-card text-muted-foreground',
                      )}
                    >
                      {scanCheckState === 'checking' ? (
                        <>
                          <Loader2 className="size-3 animate-spin" />
                          <span>自动检测中</span>
                        </>
                      ) : scanCheckState === 'pass' ? (
                        <>
                          <ShieldCheck className="size-3.5 shrink-0" />
                          <span>可稳定扫码</span>
                        </>
                      ) : scanCheckState === 'fail' ? (
                        <>
                          <AlertTriangle className="size-3.5 shrink-0" />
                          <span>识别风险</span>
                        </>
                      ) : (
                        <span>待检测</span>
                      )}
                    </button>
                  )}
                </div>

                {scanCheckState === 'fail' && (
                  <p className="rounded-lg border border-amber-500/30 bg-amber-500/8 px-2.5 py-1.5 text-[11px] leading-relaxed text-amber-800 dark:text-amber-300">
                    自动解码校验未通过：建议加深前景色、提高背景对比度或缩小中心 Logo 占比。
                  </p>
                )}
              </div>
            </div>
          </Card>
        </aside>

        {/* 区域 3：外观样式（coss 原生 Accordion 按需展开 + 另存为我的样式） */}
        <div className="min-w-0 space-y-4 md:col-start-1 md:row-start-2">
          <Frame className="@container min-w-0">
            <FrameHeader className="px-3.5 py-2">
              <FrameTitle>外观样式</FrameTitle>
              <div className="flex shrink-0 items-center gap-1">
                <Popover open={isSavePopoverOpen} onOpenChange={setIsSavePopoverOpen}>
                  <PopoverTrigger asChild>
                    <Button
                      type="button"
                      size="xs"
                      variant="ghost"
                      className="text-muted-foreground hover:text-foreground"
                    >
                      <BookmarkPlus className="size-3" />
                      存为我的样式
                    </Button>
                  </PopoverTrigger>
                  <PopoverContent align="end" className="w-64 space-y-2.5 p-3">
                    <div className="space-y-1">
                      <Label htmlFor="qr-save-style-name" className="text-xs">
                        收藏当前样式
                      </Label>
                      <Input
                        id="qr-save-style-name"
                        size="sm"
                        value={saveStyleName}
                        onChange={(e) => setSaveStyleName(e.target.value)}
                        onKeyDown={(e) => {
                          if (e.key === 'Enter') handleSaveCurrentStyle()
                        }}
                        placeholder={`例如：品牌蓝卡 ${savedStyles.length + 1}`}
                      />
                    </div>
                    <div className="flex justify-end gap-1.5">
                      <Button
                        type="button"
                        size="xs"
                        variant="ghost"
                        onClick={() => setIsSavePopoverOpen(false)}
                      >
                        取消
                      </Button>
                      <Button type="button" size="xs" onClick={handleSaveCurrentStyle}>
                        保存收藏
                      </Button>
                    </div>
                  </PopoverContent>
                </Popover>

                <Button
                  type="button"
                  size="xs"
                  variant="ghost"
                  onClick={() => {
                    onStyleChange(DEFAULT_QR_STYLE)
                    setActivePresetId('classic')
                    toast.success('已恢复默认样式')
                  }}
                  className="text-muted-foreground hover:text-foreground"
                >
                  <RotateCcw className="size-3" />
                  恢复默认
                </Button>
              </div>
            </FrameHeader>

            <FramePanel className="overflow-hidden p-0">
              <Accordion
                defaultValue={['presets']}
                multiple
                className="divide-y divide-border/75"
              >
                {/* 1. 预设风格与我的收藏 */}
                <AccordionItem value="presets">
                  <AccordionTrigger className="px-4 py-3 text-[13px] font-semibold hover:bg-muted/35">
                    <span className="inline-flex min-w-0 items-center gap-2">
                      <Sparkles className="size-3.5 shrink-0 text-primary" />
                      <span className="truncate">预设风格</span>
                    </span>
                    <span className="ml-auto mr-1 truncate text-xs font-normal text-muted-foreground">
                      {activePresetName}
                    </span>
                  </AccordionTrigger>
                  <AccordionPanel className="space-y-3.5 px-4 pt-1 pb-4 text-foreground">
                    {/* 用户收藏的个人样式 */}
                    {savedStyles.length > 0 && (
                      <div className="space-y-2">
                        <Label className="text-xs text-muted-foreground">
                          我的样式（{savedStyles.length}）
                        </Label>
                        <div className="grid grid-cols-2 gap-2 @[520px]:grid-cols-3">
                          {savedStyles.map((saved) => {
                            const isActive = activePresetId === saved.id
                            return (
                              <div
                                key={saved.id}
                                className={cn(
                                  'group relative flex min-w-0 items-center gap-2 rounded-xl border p-2 transition-all',
                                  isActive
                                    ? 'border-primary bg-primary/5 ring-1 ring-primary/25'
                                    : 'border-border/80 bg-muted/20 hover:border-border hover:bg-muted/45',
                                )}
                              >
                                <button
                                  type="button"
                                  onClick={() => {
                                    onStyleChange({ ...DEFAULT_QR_STYLE, ...saved.style })
                                    setActivePresetId(saved.id)
                                  }}
                                  className="flex min-w-0 flex-1 cursor-pointer items-center gap-2 text-left"
                                >
                                  <PresetMiniQr id={saved.id} patch={saved.style} />
                                  <div className="min-w-0 flex-1">
                                    <p className="truncate text-xs font-semibold text-foreground">
                                      {saved.name}
                                    </p>
                                    <p className="mt-0.5 truncate text-[10.5px] text-muted-foreground">
                                      自定义收藏
                                    </p>
                                  </div>
                                </button>
                                <button
                                  type="button"
                                  aria-label={`删除样式 ${saved.name}`}
                                  onClick={() => {
                                    removeSavedStyle(saved.id)
                                    if (activePresetId === saved.id) setActivePresetId(null)
                                    toast.success(`已删除「${saved.name}」`)
                                  }}
                                  className="flex size-5 shrink-0 cursor-pointer items-center justify-center rounded-md text-muted-foreground opacity-65 transition-opacity hover:bg-destructive/10 hover:text-destructive sm:opacity-0 sm:group-hover:opacity-100"
                                >
                                  <X className="size-3" />
                                </button>
                              </div>
                            )
                          })}
                        </div>
                      </div>
                    )}

                    {/* 9 套草料风精选默认样式 */}
                    <div className="grid grid-cols-2 gap-2.5 @[520px]:grid-cols-3">
                      {QR_STYLE_PRESETS.map((preset) => {
                        const isActive = activePresetId === preset.id
                        return (
                          <button
                            key={preset.id}
                            type="button"
                            onClick={() => applyPreset(preset.patch, preset.id)}
                            className={cn(
                              'relative flex min-w-0 cursor-pointer items-center gap-2.5 rounded-xl border p-2.5 text-left transition-all outline-none focus-visible:ring-2 focus-visible:ring-ring',
                              isActive
                                ? 'border-primary bg-primary/5 ring-1 ring-primary/25'
                                : 'border-border/80 bg-muted/20 hover:border-border hover:bg-muted/45',
                            )}
                          >
                            <PresetMiniQr
                              id={preset.id}
                              patch={preset.patch}
                              fallbackColor={preset.swatch}
                            />
                            <div className="min-w-0 flex-1">
                              <p className="truncate text-xs font-semibold text-foreground">
                                {preset.name}
                              </p>
                              <p className="mt-0.5 truncate text-[11px] text-muted-foreground">
                                {preset.subtitle}
                              </p>
                            </div>
                            {isActive && (
                              <span className="flex size-4 shrink-0 items-center justify-center rounded-full bg-primary text-primary-foreground">
                                <Check className="size-2.5" strokeWidth={3} />
                              </span>
                            )}
                          </button>
                        )
                      })}
                    </div>
                  </AccordionPanel>
                </AccordionItem>

                {/* 2. 码点与码眼（12 种码点 + 10 种码眼） */}
                <AccordionItem value="shapes">
                  <AccordionTrigger className="px-4 py-3 text-[13px] font-semibold hover:bg-muted/35">
                    <span className="inline-flex min-w-0 items-center gap-2">
                      <Shapes className="size-3.5 shrink-0 text-muted-foreground" />
                      <span className="truncate">码点与码眼</span>
                    </span>
                    <span className="ml-auto mr-1 truncate text-xs font-normal text-muted-foreground">
                      {activeDotLabel} · {activeEyeLabel}
                    </span>
                  </AccordionTrigger>
                  <AccordionPanel className="space-y-4 px-4 pt-1 pb-4 text-foreground">
                    <div className="space-y-2">
                      <Label className="text-xs text-muted-foreground">码点造型（12 种）</Label>
                      <div className="grid grid-cols-3 gap-2 @[440px]:grid-cols-4 @[580px]:grid-cols-6">
                        {DOT_OPTIONS.map((opt) => {
                          const isActive = style.dotStyle === opt.value
                          return (
                            <button
                              key={opt.value}
                              type="button"
                              onClick={() => patchStyle({ dotStyle: opt.value }, null)}
                              className={cn(
                                'flex cursor-pointer flex-col items-center gap-1.5 rounded-xl border px-1.5 py-2.5 transition-all outline-none focus-visible:ring-2 focus-visible:ring-ring',
                                isActive
                                  ? 'border-primary bg-primary/5 text-primary ring-1 ring-primary/25'
                                  : 'border-border/80 bg-muted/20 text-muted-foreground hover:border-border hover:bg-muted/45 hover:text-foreground',
                              )}
                            >
                              <DotThumb kind={opt.value} />
                              <span className="text-[11px] font-medium text-foreground">
                                {opt.label}
                              </span>
                            </button>
                          )
                        })}
                      </div>
                    </div>

                    <div className="space-y-2">
                      <Label className="text-xs text-muted-foreground">定位码眼（10 种）</Label>
                      <div className="grid grid-cols-2 gap-2 @[380px]:grid-cols-4 @[540px]:grid-cols-5">
                        {EYE_OPTIONS.map((opt) => {
                          const isActive = style.eyeStyle === opt.value
                          return (
                            <button
                              key={opt.value}
                              type="button"
                              onClick={() => patchStyle({ eyeStyle: opt.value }, null)}
                              className={cn(
                                'flex cursor-pointer flex-col items-center gap-1.5 rounded-xl border px-1.5 py-2.5 transition-all outline-none focus-visible:ring-2 focus-visible:ring-ring',
                                isActive
                                  ? 'border-primary bg-primary/5 text-primary ring-1 ring-primary/25'
                                  : 'border-border/80 bg-muted/20 text-muted-foreground hover:border-border hover:bg-muted/45 hover:text-foreground',
                              )}
                            >
                              <EyeThumb kind={opt.value} />
                              <span className="text-[11px] font-medium text-foreground">
                                {opt.label}
                              </span>
                            </button>
                          )
                        })}
                      </div>
                    </div>
                  </AccordionPanel>
                </AccordionItem>

                {/* 3. 配色、渐变、前景图与背景图 */}
                <AccordionItem value="colors">
                  <AccordionTrigger className="px-4 py-3 text-[13px] font-semibold hover:bg-muted/35">
                    <span className="inline-flex min-w-0 items-center gap-2">
                      <Palette className="size-3.5 shrink-0 text-muted-foreground" />
                      <span className="truncate">配色与渐变</span>
                    </span>
                    <span className="ml-auto mr-1 inline-flex shrink-0 items-center gap-1.5 text-xs font-normal text-muted-foreground">
                      <span
                        className="size-3 rounded-full border border-black/15"
                        style={{
                          background:
                            style.fgMode === 'gradient'
                              ? `linear-gradient(135deg, ${style.fgColor}, ${style.fgColorEnd})`
                              : style.fgColor,
                        }}
                      />
                      <span>
                        {style.isTransparentBg ? `${activeColorSummary} · 透明` : activeColorSummary}
                      </span>
                    </span>
                  </AccordionTrigger>
                  <AccordionPanel className="space-y-4 px-4 pt-1 pb-4 text-foreground">
                    {/* 前景上色模式：纯色 / 渐变色 / 前景图 */}
                    <div className="space-y-2">
                      <Label className="text-xs text-muted-foreground">码点上色模式</Label>
                      <div className="flex flex-wrap gap-1.5">
                        {FG_MODE_OPTIONS.map((opt) => {
                          const isActive = style.fgMode === opt.value
                          return (
                            <button
                              key={opt.value}
                              type="button"
                              onClick={() => {
                                if (opt.value === 'gradient') {
                                  patchStyle(
                                    {
                                      fgMode: 'gradient',
                                      gradientDirection:
                                        style.gradientDirection === 'none'
                                          ? 'diagonal'
                                          : style.gradientDirection,
                                    },
                                    null,
                                  )
                                } else if (opt.value === 'solid') {
                                  patchStyle({ fgMode: 'solid', gradientDirection: 'none' }, null)
                                } else {
                                  patchStyle(
                                    { fgMode: 'image', isCustomEyeColor: false },
                                    null,
                                  )
                                }
                              }}
                              className={cn(
                                'h-8 cursor-pointer rounded-full border px-3 text-xs font-medium transition-colors',
                                isActive
                                  ? 'border-primary/35 bg-primary/10 text-primary'
                                  : 'border-border/75 bg-transparent text-muted-foreground hover:bg-muted/50 hover:text-foreground',
                              )}
                            >
                              {opt.label}
                            </button>
                          )
                        })}
                      </div>
                    </div>

                    {/* 模式 A：纯色精选色板 */}
                    {style.fgMode === 'solid' && (
                      <div className="space-y-2">
                        <Label className="text-xs text-muted-foreground">草料精选高可读色板</Label>
                        <div className="flex flex-wrap gap-1.5">
                          {QR_SOLID_SWATCHES.map((hex) => {
                            const isPicked = style.fgColor.toUpperCase() === hex.toUpperCase()
                            return (
                              <button
                                key={hex}
                                type="button"
                                title={hex}
                                aria-label={`选择前景色 ${hex}`}
                                onClick={() => patchStyle({ fgColor: hex }, null)}
                                className={cn(
                                  'size-6 cursor-pointer rounded-full border transition-transform hover:scale-110',
                                  isPicked
                                    ? 'border-foreground ring-2 ring-primary/40 ring-offset-1'
                                    : 'border-black/15',
                                )}
                                style={{ backgroundColor: hex }}
                              />
                            )
                          })}
                        </div>
                      </div>
                    )}

                    {/* 模式 B：渐变方向 + 12 组精选渐变色板 */}
                    {style.fgMode === 'gradient' && (
                      <div className="space-y-3">
                        <div className="space-y-2">
                          <Label className="text-xs text-muted-foreground">渐变方向</Label>
                          <div className="flex flex-wrap gap-1.5">
                            {GRADIENT_DIR_OPTIONS.map((opt) => {
                              const isActive = style.gradientDirection === opt.value
                              return (
                                <button
                                  key={opt.value}
                                  type="button"
                                  onClick={() => patchStyle({ gradientDirection: opt.value }, null)}
                                  className={cn(
                                    'h-7 cursor-pointer rounded-full border px-2.5 text-xs font-medium transition-colors',
                                    isActive
                                      ? 'border-primary/35 bg-primary/10 text-primary'
                                      : 'border-border/75 bg-transparent text-muted-foreground hover:bg-muted/50 hover:text-foreground',
                                  )}
                                >
                                  {opt.label}
                                </button>
                              )
                            })}
                          </div>
                        </div>

                        <div className="space-y-2">
                          <Label className="text-xs text-muted-foreground">精选双色渐变</Label>
                          <div className="flex flex-wrap gap-1.5">
                            {QR_GRADIENT_SWATCHES.map((sw) => {
                              const isPicked =
                                style.fgColor.toUpperCase() === sw.start.toUpperCase() &&
                                style.fgColorEnd.toUpperCase() === sw.end.toUpperCase()
                              return (
                                <button
                                  key={sw.name}
                                  type="button"
                                  title={sw.name}
                                  onClick={() =>
                                    patchStyle({ fgColor: sw.start, fgColorEnd: sw.end }, null)
                                  }
                                  className={cn(
                                    'inline-flex h-7 cursor-pointer items-center gap-1.5 rounded-full border px-2 text-[11px] transition-colors',
                                    isPicked
                                      ? 'border-primary/40 bg-primary/8 font-medium text-foreground'
                                      : 'border-border/70 bg-transparent text-muted-foreground hover:bg-muted/40 hover:text-foreground',
                                  )}
                                >
                                  <span
                                    className="size-3.5 rounded-full border border-black/15"
                                    style={{
                                      background: `linear-gradient(135deg, ${sw.start}, ${sw.end})`,
                                    }}
                                  />
                                  <span>{sw.name}</span>
                                </button>
                              )
                            })}
                          </div>
                        </div>
                      </div>
                    )}

                    {/* 模式 C：前景图填充码点 */}
                    {style.fgMode === 'image' && (
                      <div className="space-y-2 rounded-xl border border-dashed border-border bg-muted/20 p-3">
                        <input
                          ref={fgImageInputRef}
                          type="file"
                          accept="image/*"
                          className="hidden"
                          onChange={(e) => {
                            const file = e.target.files?.[0]
                            if (isNotNil(file)) {
                              readFileAsDataUrl(file, (url) => {
                                patchStyle({ fgMode: 'image', fgImageDataUrl: url }, null)
                                toast.success('已上传码点前景图')
                              })
                            }
                            e.target.value = ''
                          }}
                        />
                        <div className="flex flex-wrap items-center gap-2">
                          {style.fgImageDataUrl !== '' && (
                            <img
                              src={style.fgImageDataUrl}
                              alt="前景图预览"
                              className="size-9 rounded-lg border border-border object-cover"
                            />
                          )}
                          <Button
                            type="button"
                            size="sm"
                            variant="outline"
                            onClick={() => fgImageInputRef.current?.click()}
                          >
                            <ImagePlus className="size-3.5" />
                            上传前景图
                          </Button>
                          <Button
                            type="button"
                            size="sm"
                            variant="outline"
                            onClick={() => void handlePasteAssetImage('fg')}
                          >
                            <ClipboardPaste className="size-3.5" />
                            粘贴剪贴板
                          </Button>
                          {style.fgImageDataUrl !== '' && (
                            <Button
                              type="button"
                              size="sm"
                              variant="ghost"
                              onClick={() =>
                                patchStyle({ fgMode: 'solid', fgImageDataUrl: '' }, null)
                              }
                            >
                              移除
                            </Button>
                          )}
                        </div>
                        <p className="text-[11px] text-muted-foreground">
                          图片将按二维码点阵蒙版精准填充；建议选用深色高饱和图片并点右侧「自检」确认可扫性。
                        </p>
                      </div>
                    )}

                    {/* 前景/背景取色器 */}
                    {style.fgMode !== 'image' && (
                      <div className="grid grid-cols-1 gap-3 @[420px]:grid-cols-2">
                        <ColorPicker
                          size="sm"
                          label={style.fgMode === 'solid' ? '码点前景色' : '渐变起始色'}
                          value={style.fgColor}
                          onChange={(hex) => patchStyle({ fgColor: hex }, null)}
                        />
                        {style.fgMode === 'gradient' ? (
                          <ColorPicker
                            size="sm"
                            label="渐变终点色"
                            value={style.fgColorEnd}
                            onChange={(hex) => patchStyle({ fgColorEnd: hex }, null)}
                          />
                        ) : (
                          <ColorPicker
                            size="sm"
                            label="背景底色"
                            value={style.bgColor}
                            disabled={style.isTransparentBg}
                            onChange={(hex) => patchStyle({ bgColor: hex }, null)}
                          />
                        )}
                      </div>
                    )}

                    {(style.fgMode === 'gradient' || style.fgMode === 'image') && (
                      <ColorPicker
                        size="sm"
                        label="背景底色"
                        value={style.bgColor}
                        disabled={style.isTransparentBg}
                        onChange={(hex) => patchStyle({ bgColor: hex }, null)}
                      />
                    )}

                    {/* 背景图上传 + 开关区 */}
                    <div className="divide-y divide-border/70 overflow-hidden rounded-xl border border-border/75 bg-muted/15">
                      <div className="flex items-center justify-between gap-3 px-3.5 py-2.5">
                        <div className="min-w-0">
                          <p className="text-xs font-medium text-foreground">透明背景</p>
                          <p className="text-[11px] text-muted-foreground">
                            导出无底色透明 PNG 与矢量 SVG
                          </p>
                        </div>
                        <Switch
                          size="sm"
                          checked={style.isTransparentBg}
                          onCheckedChange={(checked) =>
                            patchStyle({ isTransparentBg: checked }, null)
                          }
                        />
                      </div>

                      <div className="space-y-2.5 px-3.5 py-2.5">
                        <input
                          ref={bgImageInputRef}
                          type="file"
                          accept="image/*"
                          className="hidden"
                          onChange={(e) => {
                            const file = e.target.files?.[0]
                            if (isNotNil(file)) {
                              readFileAsDataUrl(file, (url) => {
                                patchStyle(
                                  { bgImageDataUrl: url, isTransparentBg: false },
                                  null,
                                )
                                toast.success('已上传二维码背景图')
                              })
                            }
                            e.target.value = ''
                          }}
                        />
                        <div className="flex flex-wrap items-center justify-between gap-2">
                          <div className="min-w-0">
                            <p className="text-xs font-medium text-foreground">二维码背景图</p>
                            <p className="text-[11px] text-muted-foreground">
                              叠加在纯色底之上、码点之下，可调淡化透明度
                            </p>
                          </div>
                          <div className="flex shrink-0 items-center gap-1.5">
                            <Button
                              type="button"
                              size="xs"
                              variant="outline"
                              onClick={() => bgImageInputRef.current?.click()}
                            >
                              上传底图
                            </Button>
                            {style.bgImageDataUrl !== '' && (
                              <Button
                                type="button"
                                size="xs"
                                variant="ghost"
                                onClick={() => patchStyle({ bgImageDataUrl: '' }, null)}
                              >
                                移除
                              </Button>
                            )}
                          </div>
                        </div>
                        {style.bgImageDataUrl !== '' && !style.isTransparentBg && (
                          <div className="space-y-1.5 pt-1">
                            <div className="flex items-center justify-between text-[11px] text-muted-foreground">
                              <span>背景图不透明度</span>
                              <span className="font-mono">
                                {Math.round(style.bgImageOpacity * 100)}%
                              </span>
                            </div>
                            <Slider
                              min={8}
                              max={55}
                              step={1}
                              value={[Math.round(style.bgImageOpacity * 100)]}
                              onValueChange={(val) =>
                                patchStyle(
                                  { bgImageOpacity: defaultTo(val[0], 22) / 100 },
                                  null,
                                )
                              }
                            />
                          </div>
                        )}
                      </div>

                      <div className="flex items-center justify-between gap-3 px-3.5 py-2.5">
                        <div className="min-w-0">
                          <p className="text-xs font-medium text-foreground">码眼独立配色</p>
                          <p className="text-[11px] text-muted-foreground">
                            {style.fgMode === 'image'
                              ? '前景图模式下不支持单独设置码眼色'
                              : '为三个定位角外框与中心单独指定颜色'}
                          </p>
                        </div>
                        <Switch
                          size="sm"
                          disabled={style.fgMode === 'image'}
                          checked={style.isCustomEyeColor && style.fgMode !== 'image'}
                          onCheckedChange={(checked) =>
                            patchStyle({ isCustomEyeColor: checked }, null)
                          }
                        />
                      </div>
                    </div>

                    {style.isCustomEyeColor && style.fgMode !== 'image' && (
                      <div className="grid grid-cols-1 gap-3 @[420px]:grid-cols-2">
                        <ColorPicker
                          size="sm"
                          label="码眼外框色"
                          value={style.eyeOuterColor}
                          onChange={(hex) => patchStyle({ eyeOuterColor: hex }, null)}
                        />
                        <ColorPicker
                          size="sm"
                          label="码眼中心色"
                          value={style.eyeInnerColor}
                          onChange={(hex) => patchStyle({ eyeInnerColor: hex }, null)}
                        />
                      </div>
                    )}
                  </AccordionPanel>
                </AccordionItem>

                {/* 4. Logo 嵌入（11 款内置图库 + 自定义 + 形状与挖空） */}
                <AccordionItem value="logo">
                  <AccordionTrigger className="px-4 py-3 text-[13px] font-semibold hover:bg-muted/35">
                    <span className="inline-flex min-w-0 items-center gap-2">
                      <ImageIcon className="size-3.5 shrink-0 text-muted-foreground" />
                      <span className="truncate">Logo 图库与嵌入</span>
                    </span>
                    <span className="ml-auto mr-1 truncate text-xs font-normal text-muted-foreground">
                      {hasLogoActive
                        ? `${activeLogoLabel} · ${Math.round(style.logoScale * 100)}%`
                        : activeLogoLabel}
                    </span>
                  </AccordionTrigger>
                  <AccordionPanel className="space-y-4 px-4 pt-1 pb-4 text-foreground">
                    <div className="grid grid-cols-3 gap-2 @[420px]:grid-cols-5 @[580px]:grid-cols-7">
                      {LOGO_TILE_LIST.map((opt) => {
                        const isActive = style.logoType === opt.value
                        return (
                          <button
                            key={opt.value}
                            type="button"
                            onClick={() => patchStyle({ logoType: opt.value }, null)}
                            className={cn(
                              'flex cursor-pointer flex-col items-center gap-1.5 rounded-xl border px-1.5 py-2 transition-all outline-none focus-visible:ring-2 focus-visible:ring-ring',
                              isActive
                                ? 'border-primary bg-primary/5 ring-1 ring-primary/25'
                                : 'border-border/80 bg-muted/20 hover:border-border hover:bg-muted/45',
                            )}
                          >
                            <LogoThumb kind={opt.value} />
                            <span className="truncate text-[11px] font-medium text-foreground">
                              {opt.label}
                            </span>
                          </button>
                        )
                      })}
                    </div>

                    {style.logoType === 'custom' && (
                      <div className="flex flex-wrap items-center gap-2 rounded-xl border border-dashed border-border bg-muted/20 p-3">
                        <input
                          ref={logoInputRef}
                          type="file"
                          accept="image/*"
                          className="hidden"
                          onChange={(e) => {
                            const file = e.target.files?.[0]
                            if (isNotNil(file)) {
                              readFileAsDataUrl(file, (url) => {
                                patchStyle({ logoType: 'custom', customLogoDataUrl: url }, null)
                                toast.success('已嵌入自定义 Logo（自动启用 H 级容错）')
                              })
                            }
                            e.target.value = ''
                          }}
                        />
                        {style.customLogoDataUrl !== '' && (
                          <img
                            src={style.customLogoDataUrl}
                            alt="Logo 预览"
                            className="size-9 rounded-lg border border-border object-cover"
                          />
                        )}
                        <Button
                          type="button"
                          size="sm"
                          variant="outline"
                          onClick={() => logoInputRef.current?.click()}
                        >
                          <ImagePlus className="size-3.5" />
                          上传图片
                        </Button>
                        <Button
                          type="button"
                          size="sm"
                          variant="outline"
                          onClick={() => void handlePasteAssetImage('logo')}
                        >
                          <ClipboardPaste className="size-3.5" />
                          粘贴剪贴板
                        </Button>
                        {style.customLogoDataUrl !== '' && (
                          <Button
                            type="button"
                            size="sm"
                            variant="ghost"
                            onClick={() =>
                              patchStyle({ logoType: 'none', customLogoDataUrl: '' }, null)
                            }
                          >
                            移除
                          </Button>
                        )}
                      </div>
                    )}

                    {hasLogoActive && (
                      <div className="space-y-3.5 rounded-xl border border-border/75 bg-muted/15 p-3.5">
                        <div className="space-y-2">
                          <Label className="text-xs text-muted-foreground">Logo 裁切形态</Label>
                          <div className="flex flex-wrap gap-1.5">
                            {LOGO_SHAPE_OPTIONS.map((opt) => {
                              const isActive = style.logoShape === opt.value
                              return (
                                <button
                                  key={opt.value}
                                  type="button"
                                  onClick={() => patchStyle({ logoShape: opt.value }, null)}
                                  className={cn(
                                    'h-7 cursor-pointer rounded-full border px-2.5 text-xs font-medium transition-colors',
                                    isActive
                                      ? 'border-primary/35 bg-primary/10 text-primary'
                                      : 'border-border/75 bg-transparent text-muted-foreground hover:bg-muted/50 hover:text-foreground',
                                  )}
                                >
                                  {opt.label}
                                </button>
                              )
                            })}
                          </div>
                        </div>

                        <div className="grid grid-cols-1 gap-4 @[420px]:grid-cols-2">
                          <div className="space-y-2">
                            <div className="flex items-center justify-between text-xs">
                              <span className="text-muted-foreground">Logo 占比</span>
                              <Badge variant="secondary" size="sm" className="font-mono">
                                {Math.round(style.logoScale * 100)}%
                              </Badge>
                            </div>
                            <Slider
                              min={14}
                              max={26}
                              step={1}
                              value={[Math.round(style.logoScale * 100)]}
                              onValueChange={(val) =>
                                patchStyle({ logoScale: defaultTo(val[0], 20) / 100 }, null)
                              }
                            />
                          </div>
                          {style.logoShape === 'rounded' && (
                            <div className="space-y-2">
                              <div className="flex items-center justify-between text-xs">
                                <span className="text-muted-foreground">圆角幅度</span>
                                <Badge variant="secondary" size="sm" className="font-mono">
                                  {style.logoRadius}%
                                </Badge>
                              </div>
                              <Slider
                                min={4}
                                max={44}
                                step={2}
                                value={[style.logoRadius]}
                                onValueChange={(val) =>
                                  patchStyle({ logoRadius: defaultTo(val[0], 16) }, null)
                                }
                              />
                            </div>
                          )}
                        </div>

                        <div className="flex items-center justify-between border-t border-border/60 pt-2.5">
                          <span className="text-xs text-muted-foreground">
                            居中底色安全挖空（并自动保持 H 级 30% 容错）
                          </span>
                          <Switch
                            size="sm"
                            checked={style.isLogoBgCutout}
                            onCheckedChange={(checked) =>
                              patchStyle({ isLogoBgCutout: checked }, null)
                            }
                          />
                        </div>
                      </div>
                    )}
                  </AccordionPanel>
                </AccordionItem>

                {/* 5. 外框与标签模板（8 款含横版信息卡、公众号横卡、竖版海报） */}
                <AccordionItem value="frame">
                  <AccordionTrigger className="px-4 py-3 text-[13px] font-semibold hover:bg-muted/35">
                    <span className="inline-flex min-w-0 items-center gap-2">
                      <FrameIcon className="size-3.5 shrink-0 text-muted-foreground" />
                      <span className="truncate">外框与标签样式</span>
                    </span>
                    <span className="ml-auto mr-1 truncate text-xs font-normal text-muted-foreground">
                      {activeFrameLabel}
                    </span>
                  </AccordionTrigger>
                  <AccordionPanel className="space-y-4 px-4 pt-1 pb-4 text-foreground">
                    <div className="grid grid-cols-2 gap-2 @[400px]:grid-cols-4">
                      {FRAME_OPTIONS.map((opt) => {
                        const isActive = style.frameStyle === opt.value
                        return (
                          <button
                            key={opt.value}
                            type="button"
                            onClick={() => patchStyle({ frameStyle: opt.value }, null)}
                            className={cn(
                              'flex cursor-pointer flex-col items-center gap-1.5 rounded-xl border px-2 py-2.5 transition-all outline-none focus-visible:ring-2 focus-visible:ring-ring',
                              isActive
                                ? 'border-primary bg-primary/5 ring-1 ring-primary/25'
                                : 'border-border/80 bg-muted/20 hover:border-border hover:bg-muted/45',
                            )}
                          >
                            <FrameThumb kind={opt.value} />
                            <span className="text-[11px] font-medium text-foreground">
                              {opt.label}
                            </span>
                          </button>
                        )
                      })}
                    </div>

                    {style.frameStyle !== 'none' && (
                      <div className="space-y-3">
                        <div className="grid grid-cols-1 gap-3 @[420px]:grid-cols-2">
                          {(style.frameStyle === 'top-bottom' ||
                            style.frameStyle === 'scan-box' ||
                            style.frameStyle === 'horizontal-info' ||
                            style.frameStyle === 'wechat-banner' ||
                            style.frameStyle === 'poster') && (
                            <div className="space-y-1.5">
                              <Label htmlFor="qr-frame-title" className="text-xs">
                                {style.frameStyle === 'scan-box' ? '顶栏标语' : '主标题'}
                              </Label>
                              <Input
                                id="qr-frame-title"
                                value={style.frameTitle}
                                onChange={(e) => patchStyle({ frameTitle: e.target.value }, null)}
                                placeholder="例如 微信扫一扫"
                              />
                            </div>
                          )}
                          {style.frameStyle !== 'scan-box' && (
                            <div className="space-y-1.5">
                              <Label htmlFor="qr-frame-sub" className="text-xs">
                                {style.frameStyle === 'poster' ? '副标题说明' : '底部引导标语'}
                              </Label>
                              <Input
                                id="qr-frame-sub"
                                value={style.frameSubtitle}
                                onChange={(e) =>
                                  patchStyle({ frameSubtitle: e.target.value }, null)
                                }
                                placeholder="微信扫一扫查看"
                              />
                            </div>
                          )}
                        </div>

                        {(style.frameStyle === 'horizontal-info' ||
                          style.frameStyle === 'poster') && (
                          <div className="space-y-1.5">
                            <Label htmlFor="qr-frame-lines" className="text-xs">
                              {style.frameStyle === 'poster'
                                ? '海报底部注脚'
                                : '信息卡多行字段（每行一条，最多 5 行）'}
                            </Label>
                            <Textarea
                              id="qr-frame-lines"
                              rows={style.frameStyle === 'poster' ? 1 : 3}
                              value={style.frameExtraLines}
                              onChange={(e) =>
                                patchStyle({ frameExtraLines: e.target.value }, null)
                              }
                              placeholder="编号：EP-2026-01&#10;说明：扫码查看详细资料"
                              className="text-xs"
                            />
                          </div>
                        )}

                        <div className="grid grid-cols-1 gap-3 @[420px]:grid-cols-2">
                          <ColorPicker
                            size="sm"
                            label={style.frameStyle === 'poster' ? '主题横幅色' : '外框底色'}
                            value={style.frameBgColor}
                            onChange={(hex) => patchStyle({ frameBgColor: hex }, null)}
                          />
                          <ColorPicker
                            size="sm"
                            label="标语文字色"
                            value={style.frameTextColor}
                            onChange={(hex) => patchStyle({ frameTextColor: hex }, null)}
                          />
                        </div>
                      </div>
                    )}
                  </AccordionPanel>
                </AccordionItem>

                {/* 6. 容错、码版本锁定与导出规格 */}
                <AccordionItem value="spec">
                  <AccordionTrigger className="px-4 py-3 text-[13px] font-semibold hover:bg-muted/35">
                    <span className="inline-flex min-w-0 items-center gap-2">
                      <SlidersHorizontal className="size-3.5 shrink-0 text-muted-foreground" />
                      <span className="truncate">容错与导出规格</span>
                    </span>
                    <span className="ml-auto mr-1 truncate font-mono text-[11px] font-normal text-muted-foreground tabular-nums">
                      {effectiveErrorLevel} 级
                      {style.qrVersion > 0 ? ` · V${style.qrVersion}` : ''} · {style.exportSize}px
                    </span>
                  </AccordionTrigger>
                  <AccordionPanel className="space-y-4 px-4 pt-1 pb-4 text-foreground">
                    <div className="space-y-2">
                      <Label className="text-xs text-muted-foreground">纠错等级</Label>
                      <div className="grid grid-cols-2 gap-1.5 @[420px]:grid-cols-4">
                        {ERROR_LEVEL_OPTIONS.map((opt) => {
                          const isActive = style.errorLevel === opt.value
                          return (
                            <button
                              key={opt.value}
                              type="button"
                              onClick={() => patchStyle({ errorLevel: opt.value }, null)}
                              className={cn(
                                'flex cursor-pointer flex-col items-center gap-0.5 rounded-lg border px-2 py-2 text-xs transition-all',
                                isActive
                                  ? 'border-primary bg-primary/8 font-semibold text-foreground ring-1 ring-primary/25'
                                  : 'border-border/80 bg-muted/15 text-foreground/85 hover:border-border hover:bg-muted/40',
                              )}
                            >
                              <span className="font-mono">{opt.label}</span>
                              <span className="text-[10px] text-muted-foreground">{opt.desc}</span>
                            </button>
                          )
                        })}
                      </div>
                    </div>

                    <div className="grid grid-cols-1 gap-4 @[420px]:grid-cols-2">
                      <div className="space-y-1.5">
                        <Label className="text-xs text-muted-foreground">
                          码版本（统一颗粒密度）
                        </Label>
                        <Select
                          value={String(style.qrVersion)}
                          onValueChange={(val) =>
                            patchStyle({ qrVersion: Number(val) || 0 }, null)
                          }
                        >
                          <SelectTrigger size="sm" className="w-full font-mono text-xs">
                            <SelectValue />
                          </SelectTrigger>
                          <SelectContent>
                            {QR_VERSION_OPTIONS.map((opt) => (
                              <SelectItem
                                key={opt.value}
                                value={opt.value}
                                className="font-mono text-xs"
                              >
                                {opt.label}
                              </SelectItem>
                            ))}
                          </SelectContent>
                        </Select>
                      </div>

                      <div className="space-y-2">
                        <div className="flex items-center justify-between text-xs">
                          <span className="text-muted-foreground">静区留白（码边距）</span>
                          <Badge variant="secondary" size="sm" className="font-mono">
                            {style.margin} 色块
                          </Badge>
                        </div>
                        <Slider
                          min={0}
                          max={8}
                          step={1}
                          value={[style.margin]}
                          onValueChange={(val) =>
                            patchStyle({ margin: defaultTo(val[0], 2) }, null)
                          }
                        />
                      </div>
                    </div>

                    <div className="space-y-2">
                      <Label className="text-xs text-muted-foreground">
                        PNG 导出分辨率（200–3000px）
                      </Label>
                      <div className="flex flex-wrap items-center gap-1.5">
                        {EXPORT_SIZE_OPTIONS.map((px) => {
                          const isActive = style.exportSize === px
                          return (
                            <button
                              key={px}
                              type="button"
                              onClick={() => patchStyle({ exportSize: px }, null)}
                              className={cn(
                                'h-8 cursor-pointer rounded-full border px-3 font-mono text-xs font-medium transition-colors',
                                isActive
                                  ? 'border-primary/35 bg-primary/10 text-primary'
                                  : 'border-border/75 bg-transparent text-muted-foreground hover:bg-muted/50 hover:text-foreground',
                              )}
                            >
                              {px}px
                            </button>
                          )
                        })}
                        <div className="inline-flex items-center gap-1">
                          <Input
                            size="sm"
                            type="number"
                            min={200}
                            max={3000}
                            step={50}
                            aria-label="自定义 PNG 导出像素"
                            value={customSizeDraft}
                            onChange={(e) => setCustomSizeDraft(e.target.value)}
                            onBlur={commitCustomExportSize}
                            onKeyDown={(e) => {
                              if (e.key === 'Enter') commitCustomExportSize()
                            }}
                            className="h-8 w-24 font-mono text-xs"
                          />
                          <span className="font-mono text-xs text-muted-foreground">px</span>
                        </div>
                      </div>
                    </div>
                  </AccordionPanel>
                </AccordionItem>
              </Accordion>
            </FramePanel>
          </Frame>

          {/* 最近记录 */}
          {history.length > 0 && (
            <Frame className="min-w-0">
              <FrameHeader className="px-3.5 py-2">
                <FrameTitle className="inline-flex items-center gap-1.5">
                  <History className="size-3.5 text-muted-foreground" />
                  最近记录
                </FrameTitle>
                <Button
                  type="button"
                  size="xs"
                  variant="ghost"
                  onClick={onClearHistory}
                  className="text-muted-foreground hover:text-destructive"
                >
                  清空
                </Button>
              </FrameHeader>
              <FramePanel className="max-h-44 space-y-1 overflow-y-auto p-2">
                {history.map((entry) => (
                  <div
                    key={entry.id}
                    className="group flex items-center gap-1.5 rounded-lg px-2 py-1.5 text-xs transition-colors hover:bg-muted/60"
                  >
                    <button
                      type="button"
                      onClick={() => onPickHistory(entry)}
                      className="flex min-w-0 flex-1 cursor-pointer items-center gap-2 text-left"
                      title={entry.content}
                    >
                      <Badge variant="secondary" size="sm" className="shrink-0 text-[10px]">
                        {entry.mode === 'decode' ? '识' : '生'} · {entry.kindLabel}
                      </Badge>
                      <span className="min-w-0 flex-1 truncate font-mono text-[11px] text-foreground/90">
                        {entry.content}
                      </span>
                    </button>
                    <Button
                      type="button"
                      size="icon-xs"
                      variant="ghost"
                      onClick={() => onRemoveHistory(entry.id)}
                      aria-label="删除记录"
                      className="size-5 shrink-0 opacity-70 transition-opacity hover:opacity-100 sm:opacity-0 sm:group-hover:opacity-100"
                    >
                      <Trash2 className="size-3 text-muted-foreground" />
                    </Button>
                  </div>
                ))}
              </FramePanel>
            </Frame>
          )}
        </div>
      </div>

      {/* 「排版到 A4 纸上」独立弹窗 */}
      <QrA4PrintDialog
        open={isA4Open}
        onOpenChange={setIsA4Open}
        entries={a4Entries}
        style={style}
      />
    </>
  )
}
