/** @jsxImportSource react */
/**
 * 草料风「二维码生成」工作台（ExPub WebUI / coss 体系）：
 * - 二维码内容：无底槽轻量胶囊自由换行 + InputGroup，400px 至宽屏零截断、零滚动条；
 * - 外观样式：基于 coss 原生 Accordion 按需展开，折叠行右侧实时展示当前参数摘要；
 * - 右侧单张统一分割 Card（上半区二维码直出无套框、全宽分隔线、下半区整块导出与自检操作），
 *   窄屏自动排在内容输入区正下方。
 */
import { useEffect, useMemo, useRef, useState } from 'react'
import {
  Ban,
  Check,
  ClipboardPaste,
  Code2,
  Contact,
  Copy,
  Download,
  Frame as FrameIcon,
  Globe,
  History,
  Image as ImageIcon,
  ImagePlus,
  Mail,
  Palette,
  Phone,
  RotateCcw,
  ScanSearch,
  Shapes,
  SlidersHorizontal,
  Sparkles,
  Trash2,
  Type,
  Wifi,
  X,
} from 'lucide-react'
import { defaultTo } from 'es-toolkit/compat'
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
import {
  InputGroup,
  InputGroupAddon,
  InputGroupButton,
  InputGroupInput,
} from '@shadcn/components/ui/input-group.tsx'
import { Label } from '@shadcn/components/ui/label.tsx'
import { Slider } from '@shadcn/components/ui/slider.tsx'
import { Switch } from '@shadcn/components/ui/switch.tsx'
import { Textarea } from '@shadcn/components/ui/textarea.tsx'
import { toast } from '@shadcn/lib/toast'
import { cn } from '@shadcn/lib/utils'
import { copyImageDesktop, readClipboardImageDesktop, saveFileDesktop } from '@dev/desktop'
import {
  DEFAULT_QR_STYLE,
  QR_STYLE_PRESETS,
  type I_QrContentState,
  type I_QrHistoryEntry,
  type I_QrStyleConfig,
  type I_QrStylePreset,
  type T_QrBuiltinLogo,
  type T_QrContentType,
  type T_QrDotStyle,
  type T_QrErrorLevel,
  type T_QrEyeStyle,
  type T_QrFrameStyle,
  type T_QrGradientDirection,
} from '../types'
import { buildQrPayloadText, parseQrContent } from '../utils/payload'
import { decodeQrFromBlob } from '../utils/qrDecoder'
import { rasterizeQrSvgToPng, renderStyledQrSvg } from '../utils/qrSvgRenderer'

const CONTENT_TABS: Array<{ id: T_QrContentType; label: string; icon: typeof Globe }> = [
  { id: 'url', label: '网址', icon: Globe },
  { id: 'text', label: '文本', icon: Type },
  { id: 'wifi', label: 'Wi-Fi', icon: Wifi },
  { id: 'vcard', label: '名片', icon: Contact },
  { id: 'email', label: '邮箱', icon: Mail },
  { id: 'sms', label: '电话/短信', icon: Phone },
]

const DOT_OPTIONS: Array<{ value: T_QrDotStyle; label: string }> = [
  { value: 'square', label: '方块' },
  { value: 'rounded', label: '圆角' },
  { value: 'dots', label: '圆点' },
  { value: 'liquid', label: '液态' },
  { value: 'diamond', label: '菱格' },
]

const EYE_OPTIONS: Array<{ value: T_QrEyeStyle; label: string }> = [
  { value: 'square', label: '方眼' },
  { value: 'rounded', label: '圆角眼' },
  { value: 'circle', label: '圆眼' },
  { value: 'leaf', label: '叶形眼' },
]

const GRADIENT_OPTIONS: Array<{ value: T_QrGradientDirection; label: string }> = [
  { value: 'none', label: '纯色' },
  { value: 'horizontal', label: '左右渐变' },
  { value: 'vertical', label: '上下渐变' },
  { value: 'diagonal', label: '对角渐变' },
]

const FRAME_OPTIONS: Array<{ value: T_QrFrameStyle; label: string }> = [
  { value: 'none', label: '无外框' },
  { value: 'bottom-label', label: '底部标语' },
  { value: 'card', label: '展板卡片' },
  { value: 'top-bottom', label: '顶底双标' },
]

const ERROR_LEVEL_OPTIONS: Array<{ value: T_QrErrorLevel; label: string; desc: string }> = [
  { value: 'L', label: 'L · 7%', desc: '最简洁' },
  { value: 'M', label: 'M · 15%', desc: '常规' },
  { value: 'Q', label: 'Q · 25%', desc: '较强' },
  { value: 'H', label: 'H · 30%', desc: 'Logo 推荐' },
]

const EXPORT_SIZE_OPTIONS = [300, 500, 1000, 2000]

const LOGO_OPTIONS: Array<{ value: T_QrBuiltinLogo; label: string }> = [
  { value: 'none', label: '无 Logo' },
  { value: 'wechat', label: '微信' },
  { value: 'expub', label: 'ExPub' },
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

/** 预设卡片专用微缩二维码标本（真实反映该预设的底色、渐变、码点造型与码眼配色） */
function PresetMiniQr({ preset }: { preset: I_QrStylePreset }) {
  const gradId = `qr-preset-${preset.id}`
  const bg = defaultTo(preset.patch.bgColor, '#FFFFFF')
  const fgStart = defaultTo(preset.patch.fgColor, preset.swatch)
  const fgEnd = defaultTo(preset.patch.fgColorEnd, fgStart)
  const hasGrad = preset.patch.gradientDirection !== 'none' && isNotNil(preset.patch.fgColorEnd)
  const fillRef = hasGrad ? `url(#${gradId})` : fgStart
  const eyeColor = preset.patch.isCustomEyeColor
    ? defaultTo(preset.patch.eyeOuterColor, fgStart)
    : fillRef
  const dotStyle = defaultTo(preset.patch.dotStyle, 'square')
  const eyeRadius =
    preset.patch.eyeStyle === 'circle'
      ? 4.5
      : preset.patch.eyeStyle === 'rounded' || preset.patch.eyeStyle === 'leaf'
        ? 2.2
        : 0

  const renderDot = (cx: number, cy: number, key: string) => {
    if (dotStyle === 'dots') {
      return <circle key={key} cx={cx + 1.8} cy={cy + 1.8} r="1.65" fill={fillRef} />
    }
    if (dotStyle === 'diamond') {
      return (
        <polygon
          key={key}
          points={`${cx + 1.8},${cy} ${cx + 3.6},${cy + 1.8} ${cx + 1.8},${cy + 3.6} ${cx},${cy + 1.8}`}
          fill={fillRef}
        />
      )
    }
    const rx = dotStyle === 'rounded' || dotStyle === 'liquid' ? 1.1 : 0
    return <rect key={key} x={cx} y={cy} width="3.6" height="3.6" rx={rx} fill={fillRef} />
  }

  return (
    <svg
      viewBox="0 0 36 36"
      className="size-10 shrink-0 rounded-lg border border-black/10 shadow-2xs dark:border-white/15"
      aria-hidden
    >
      {hasGrad && (
        <defs>
          <linearGradient id={gradId} x1="0%" y1="0%" x2="100%" y2="100%">
            <stop offset="0%" stopColor={fgStart} />
            <stop offset="100%" stopColor={fgEnd} />
          </linearGradient>
        </defs>
      )}
      <rect width="36" height="36" fill={bg} />
      <rect x="4" y="4" width="10" height="10" rx={eyeRadius} fill="none" stroke={eyeColor} strokeWidth="2.2" />
      <rect x="7.2" y="7.2" width="3.6" height="3.6" rx={eyeRadius > 0 ? 1 : 0} fill={eyeColor} />

      <rect x="22" y="4" width="10" height="10" rx={eyeRadius} fill="none" stroke={eyeColor} strokeWidth="2.2" />
      <rect x="25.2" y="7.2" width="3.6" height="3.6" rx={eyeRadius > 0 ? 1 : 0} fill={eyeColor} />

      <rect x="4" y="22" width="10" height="10" rx={eyeRadius} fill="none" stroke={eyeColor} strokeWidth="2.2" />
      <rect x="7.2" y="25.2" width="3.6" height="3.6" rx={eyeRadius > 0 ? 1 : 0} fill={eyeColor} />

      {dotStyle === 'liquid' ? (
        <>
          <rect x="16.2" y="16.2" width="7.6" height="3.6" rx="1.8" fill={fillRef} />
          <rect x="20.2" y="20.2" width="3.6" height="11.6" rx="1.8" fill={fillRef} />
          <rect x="26.2" y="22.2" width="5.6" height="3.6" rx="1.8" fill={fillRef} />
          <circle cx="29" cy="30" r="1.8" fill={fillRef} />
        </>
      ) : (
        <>
          {renderDot(16.2, 16.2, 'd1')}
          {renderDot(21.2, 16.2, 'd2')}
          {renderDot(27.2, 16.2, 'd3')}
          {renderDot(16.2, 22.2, 'd4')}
          {renderDot(22.2, 22.2, 'd5')}
          {renderDot(28.2, 22.2, 'd6')}
          {renderDot(16.2, 28.2, 'd7')}
          {renderDot(27.2, 28.2, 'd8')}
        </>
      )}
    </svg>
  )
}

function DotThumb({ kind }: { kind: T_QrDotStyle }) {
  if (kind === 'square') {
    return (
      <svg viewBox="0 0 28 28" className="size-6 text-foreground">
        <rect x="3" y="3" width="6" height="6" fill="currentColor" />
        <rect x="11" y="3" width="6" height="6" fill="currentColor" />
        <rect x="19" y="11" width="6" height="6" fill="currentColor" />
        <rect x="3" y="11" width="6" height="6" fill="currentColor" />
        <rect x="11" y="19" width="6" height="6" fill="currentColor" />
        <rect x="19" y="19" width="6" height="6" fill="currentColor" />
      </svg>
    )
  }
  if (kind === 'rounded') {
    return (
      <svg viewBox="0 0 28 28" className="size-6 text-foreground">
        <rect x="3" y="3" width="6" height="6" rx="2" fill="currentColor" />
        <rect x="11" y="3" width="6" height="6" rx="2" fill="currentColor" />
        <rect x="19" y="11" width="6" height="6" rx="2" fill="currentColor" />
        <rect x="3" y="11" width="6" height="6" rx="2" fill="currentColor" />
        <rect x="11" y="19" width="6" height="6" rx="2" fill="currentColor" />
        <rect x="19" y="19" width="6" height="6" rx="2" fill="currentColor" />
      </svg>
    )
  }
  if (kind === 'dots') {
    return (
      <svg viewBox="0 0 28 28" className="size-6 text-foreground">
        <circle cx="6" cy="6" r="3" fill="currentColor" />
        <circle cx="14" cy="6" r="3" fill="currentColor" />
        <circle cx="22" cy="14" r="3" fill="currentColor" />
        <circle cx="6" cy="14" r="3" fill="currentColor" />
        <circle cx="14" cy="22" r="3" fill="currentColor" />
        <circle cx="22" cy="22" r="3" fill="currentColor" />
      </svg>
    )
  }
  if (kind === 'liquid') {
    return (
      <svg viewBox="0 0 28 28" className="size-6 text-foreground">
        <path
          d="M3 6a3 3 0 0 1 3-3h8a3 3 0 0 1 0 6H9v5a3 3 0 0 1-6 0V6Z"
          fill="currentColor"
        />
        <path
          d="M19 14a3 3 0 0 1 6 0v8a3 3 0 0 1-3 3h-8a3 3 0 0 1 0-6h5v-5Z"
          fill="currentColor"
        />
      </svg>
    )
  }
  return (
    <svg viewBox="0 0 28 28" className="size-6 text-foreground">
      <polygon points="6,2.8 9.2,6 6,9.2 2.8,6" fill="currentColor" />
      <polygon points="14,2.8 17.2,6 14,9.2 10.8,6" fill="currentColor" />
      <polygon points="22,10.8 25.2,14 22,17.2 18.8,14" fill="currentColor" />
      <polygon points="6,10.8 9.2,14 6,17.2 2.8,14" fill="currentColor" />
      <polygon points="14,18.8 17.2,22 14,25.2 10.8,22" fill="currentColor" />
      <polygon points="22,18.8 25.2,22 22,25.2 18.8,22" fill="currentColor" />
    </svg>
  )
}

function EyeThumb({ kind }: { kind: T_QrEyeStyle }) {
  if (kind === 'square') {
    return (
      <svg viewBox="0 0 28 28" className="size-6 text-foreground">
        <rect x="3.5" y="3.5" width="21" height="21" fill="none" stroke="currentColor" strokeWidth="3" />
        <rect x="9.5" y="9.5" width="9" height="9" fill="currentColor" />
      </svg>
    )
  }
  if (kind === 'rounded') {
    return (
      <svg viewBox="0 0 28 28" className="size-6 text-foreground">
        <rect x="3.5" y="3.5" width="21" height="21" rx="5" fill="none" stroke="currentColor" strokeWidth="3" />
        <rect x="9.5" y="9.5" width="9" height="9" rx="2.5" fill="currentColor" />
      </svg>
    )
  }
  if (kind === 'circle') {
    return (
      <svg viewBox="0 0 28 28" className="size-6 text-foreground">
        <circle cx="14" cy="14" r="10.5" fill="none" stroke="currentColor" strokeWidth="3" />
        <circle cx="14" cy="14" r="4.6" fill="currentColor" />
      </svg>
    )
  }
  return (
    <svg viewBox="0 0 28 28" className="size-6 text-foreground">
      <path
        d="M12 3.5h10.5a2 2 0 0 1 2 2V16a8.5 8.5 0 0 1-8.5 8.5H5.5a2 2 0 0 1-2-2V12A8.5 8.5 0 0 1 12 3.5Z"
        fill="none"
        stroke="currentColor"
        strokeWidth="3"
      />
      <path
        d="M13 9.5h4.5a1 1 0 0 1 1 1V15a3.5 3.5 0 0 1-3.5 3.5h-4.5a1 1 0 0 1-1-1V13A3.5 3.5 0 0 1 13 9.5Z"
        fill="currentColor"
      />
    </svg>
  )
}

function LogoThumb({ kind }: { kind: T_QrBuiltinLogo }) {
  if (kind === 'none') {
    return (
      <span className="flex size-7 items-center justify-center rounded-lg border border-border/80 bg-muted/40 text-muted-foreground">
        <Ban className="size-3.5" />
      </span>
    )
  }
  if (kind === 'wechat') {
    return (
      <svg viewBox="0 0 28 28" className="size-7 rounded-lg" aria-hidden>
        <rect width="28" height="28" rx="6" fill="#07C160" />
        <circle cx="11" cy="13" r="4.6" fill="#FFFFFF" />
        <circle cx="17.8" cy="16.2" r="3.8" fill="#FFFFFF" />
        <circle cx="9.6" cy="12.2" r="0.8" fill="#07C160" />
        <circle cx="12.6" cy="12.2" r="0.8" fill="#07C160" />
        <circle cx="16.6" cy="15.8" r="0.65" fill="#07C160" />
        <circle cx="19" cy="15.8" r="0.65" fill="#07C160" />
      </svg>
    )
  }
  if (kind === 'expub') {
    return (
      <svg viewBox="0 0 28 28" className="size-7 rounded-lg" aria-hidden>
        <rect width="28" height="28" rx="6" fill="#1D4ED8" />
        <path d="M8 9h12v3h-8.5v2.2h7v2.8h-7v2.5H20v3H8V9Z" fill="#FFFFFF" />
      </svg>
    )
  }
  return (
    <span className="flex size-7 items-center justify-center rounded-lg border border-dashed border-border bg-muted/40 text-foreground">
      <ImagePlus className="size-3.5" />
    </span>
  )
}

function FrameThumb({ kind }: { kind: T_QrFrameStyle }) {
  return (
    <svg viewBox="0 0 32 36" className="h-7 w-6 text-foreground">
      {kind === 'none' ? (
        <rect
          x="4"
          y="6"
          width="24"
          height="24"
          rx="2"
          fill="currentColor"
          fillOpacity="0.16"
          stroke="currentColor"
          strokeWidth="1.5"
        />
      ) : kind === 'bottom-label' ? (
        <>
          <rect x="2" y="2" width="28" height="32" rx="4" fill="none" stroke="currentColor" strokeWidth="1.5" />
          <rect x="6" y="5" width="20" height="20" rx="1.5" fill="currentColor" fillOpacity="0.18" />
          <rect x="9" y="28" width="14" height="2.4" rx="1.2" fill="currentColor" />
        </>
      ) : kind === 'card' ? (
        <>
          <rect
            x="2"
            y="2"
            width="28"
            height="32"
            rx="6"
            fill="currentColor"
            fillOpacity="0.08"
            stroke="currentColor"
            strokeWidth="1.5"
          />
          <rect x="6" y="6" width="20" height="19" rx="2" fill="currentColor" fillOpacity="0.22" />
          <rect x="10" y="28" width="12" height="2.4" rx="1.2" fill="currentColor" />
        </>
      ) : (
        <>
          <rect x="2" y="2" width="28" height="32" rx="4" fill="none" stroke="currentColor" strokeWidth="1.5" />
          <rect x="10" y="5" width="12" height="2" rx="1" fill="currentColor" />
          <rect x="6" y="9" width="20" height="17" rx="1.5" fill="currentColor" fillOpacity="0.18" />
          <rect x="9" y="29" width="14" height="2" rx="1" fill="currentColor" />
        </>
      )}
    </svg>
  )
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
  const [activePresetId, setActivePresetId] = useState<string | null>('classic')
  const [isExporting, setIsExporting] = useState(false)
  const [isCopiedSvg, setIsCopiedSvg] = useState(false)
  const [isCopiedPng, setIsCopiedPng] = useState(false)
  const [scanCheckState, setScanCheckState] = useState<'idle' | 'checking' | 'pass' | 'fail'>('idle')
  const logoInputRef = useRef<HTMLInputElement>(null)

  const payloadText = useMemo(() => buildQrPayloadText(content), [content])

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

  useEffect(() => {
    setScanCheckState('idle')
  }, [payloadText, style])

  const patchStyle = (patch: Partial<I_QrStyleConfig>, presetId?: string | null) => {
    onStyleChange({ ...style, ...patch })
    if (!isUndefined(presetId)) {
      setActivePresetId(presetId)
    }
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
      const { blob } = await rasterizeQrSvgToPng({
        svg: rendered.result.svg,
        width: rendered.result.width,
        height: rendered.result.height,
        exportWidthPx: 600,
      })
      const decoded = await decodeQrFromBlob(blob)
      const isMatched = decoded.items.some((item) => item.raw === payloadText)
      if (isMatched) {
        setScanCheckState('pass')
        toast.success('自检通过：该样式可稳定扫码识别')
      } else {
        setScanCheckState('fail')
        toast.warning('当前配色或 Logo 可能影响扫码，建议提高对比度或调小 Logo')
      }
    } catch {
      setScanCheckState('fail')
      toast.warning('可读性自检未通过，请调高前/背景对比度')
    }
  }

  const handleLogoFile = (file: File) => {
    const reader = new FileReader()
    reader.onload = () => {
      if (isString(reader.result)) {
        patchStyle({ logoType: 'custom', customLogoDataUrl: reader.result }, null)
        toast.success('已嵌入自定义 Logo（自动启用 H 级容错）')
      }
    }
    reader.readAsDataURL(file)
  }

  const handlePasteLogo = async () => {
    try {
      const desktopImg = await readClipboardImageDesktop()
      if (isNotNil(desktopImg)) {
        const dataUrl = rgbaToDataUrl(desktopImg)
        if (isNotNil(dataUrl)) {
          patchStyle({ logoType: 'custom', customLogoDataUrl: dataUrl }, null)
          toast.success('已从剪贴板粘贴 Logo')
          return
        }
      }
      if (isNotNil(navigator.clipboard?.read)) {
        const items = await navigator.clipboard.read()
        for (const item of items) {
          const imgType = item.types.find((t) => t.startsWith('image/'))
          if (isNotNil(imgType)) {
            const blob = await item.getType(imgType)
            const file = new File([blob], 'logo.png', { type: imgType })
            handleLogoFile(file)
            return
          }
        }
      }
      toast.warning('剪贴板里没有检测到图片')
    } catch {
      toast.error('读取剪贴板图片失败，请点击上传文件')
    }
  }

  const hasLogoActive =
    style.logoType === 'wechat' ||
    style.logoType === 'expub' ||
    (style.logoType === 'custom' && style.customLogoDataUrl !== '')

  const effectiveErrorLevel: T_QrErrorLevel =
    hasLogoActive && (style.errorLevel === 'L' || style.errorLevel === 'M')
      ? 'H'
      : style.errorLevel

  // Accordion 折叠态摘要文本
  const activePresetName = defaultTo(
    QR_STYLE_PRESETS.find((item) => item.id === activePresetId)?.name,
    '自定义',
  )
  const activeDotLabel = defaultTo(
    DOT_OPTIONS.find((item) => item.value === style.dotStyle)?.label,
    '方块',
  )
  const activeEyeLabel = defaultTo(
    EYE_OPTIONS.find((item) => item.value === style.eyeStyle)?.label,
    '方眼',
  )
  const activeGradientLabel = defaultTo(
    GRADIENT_OPTIONS.find((item) => item.value === style.gradientDirection)?.label,
    '纯色',
  )
  const activeLogoLabel = defaultTo(
    LOGO_OPTIONS.find((item) => item.value === style.logoType)?.label,
    '无 Logo',
  )
  const activeFrameLabel = defaultTo(
    FRAME_OPTIONS.find((item) => item.value === style.frameStyle)?.label,
    '无外框',
  )

  return (
    <div className="grid min-w-0 grid-cols-1 items-start gap-4 md:grid-cols-[minmax(0,1fr)_280px] lg:grid-cols-[minmax(0,1fr)_328px] lg:gap-5 xl:grid-cols-[minmax(0,1fr)_344px]">
      {/* 区域 1：二维码内容（无底槽轻量胶囊自由换行 + InputGroup） */}
      <Frame className="@container min-w-0 md:col-start-1 md:row-start-1">
        <FrameHeader className="px-3.5 py-2">
          <FrameTitle>二维码内容</FrameTitle>
          <span className="shrink-0 font-mono text-[11px] text-muted-foreground tabular-nums">
            {payloadText.length} 字符
          </span>
        </FrameHeader>

        <FramePanel className="space-y-3.5 p-3.5 sm:p-4">
          {/* 无外框灰槽的轻量胶囊切换，自动换行，全宽度零截断 */}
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

          {/* 1. 网址 */}
          {content.type === 'url' && (
            <div className="space-y-2.5">
              <InputGroup>
                <InputGroupAddon align="inline-start">
                  <Globe className="size-3.5" />
                </InputGroupAddon>
                <InputGroupInput
                  id="qr-url-input"
                  value={content.url}
                  onChange={(e) => onContentChange({ ...content, url: e.target.value })}
                  placeholder="https://expubgo.pages.dev/"
                  spellCheck={false}
                  className="font-mono text-xs"
                />
                {content.url !== '' && (
                  <InputGroupAddon align="inline-end">
                    <InputGroupButton
                      size="icon-xs"
                      aria-label="清空网址"
                      onClick={() => onContentChange({ ...content, url: '' })}
                    >
                      <X className="size-3.5" />
                    </InputGroupButton>
                  </InputGroupAddon>
                )}
              </InputGroup>

              {content.url.trim() !== '' &&
                !/^[a-z][a-z0-9+.-]*:/i.test(content.url.trim()) && (
                  <div className="flex flex-wrap items-center justify-between gap-2 rounded-lg border border-border/70 bg-muted/35 px-3 py-1.5 text-xs text-muted-foreground">
                    <span>未含协议头，部分扫码端会按纯文本处理</span>
                    <Button
                      type="button"
                      size="xs"
                      variant="outline"
                      onClick={() =>
                        onContentChange({ ...content, url: `https://${content.url.trim()}` })
                      }
                    >
                      补全 https://
                    </Button>
                  </div>
                )}
            </div>
          )}

          {/* 2. 文本 */}
          {content.type === 'text' && (
            <Textarea
              id="qr-text-input"
              rows={3}
              value={content.text}
              onChange={(e) => onContentChange({ ...content, text: e.target.value })}
              placeholder="输入任意多行文本、JSON、邀请码或备注，实时生成二维码…"
              className="text-sm"
            />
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
        </FramePanel>
      </Frame>

      {/* 区域 2：单张统一分割 Card（上半区二维码直出无套框，全宽分隔线，下半区整块操作） */}
      <aside className="min-w-0 md:sticky md:top-20 md:col-start-2 md:row-span-2 md:row-start-1">
        <Card className="overflow-hidden p-0">
          {/* 上半区：二维码本体直接呈现，无多余灰底舞台与套娃边框 */}
          <div className="flex items-center justify-center bg-card p-4 sm:p-5">
            {isNotNil(rendered.error) ? (
              <Alert variant="error" className="w-full">
                <AlertTitle>无法生成二维码</AlertTitle>
                <AlertDescription>{rendered.error}</AlertDescription>
              </Alert>
            ) : isNotNil(rendered.result) ? (
              <div
                className={cn(
                  'relative w-full max-w-[248px] overflow-hidden rounded-xl [&_svg]:relative [&_svg]:z-10 [&_svg]:block [&_svg]:h-auto [&_svg]:w-full',
                  (style.isTransparentBg || style.frameStyle !== 'none') &&
                    'ring-1 ring-border/60',
                )}
              >
                {style.isTransparentBg && (
                  <ColorCheckerboard className="pointer-events-none absolute inset-0 rounded-none opacity-65" />
                )}
                <div dangerouslySetInnerHTML={{ __html: rendered.result.svg }} />
              </div>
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

            <div className="grid grid-cols-3 gap-1.5 sm:gap-2">
              <Button
                type="button"
                size="sm"
                variant="outline"
                disabled={isNil(rendered.result) || isExporting}
                onClick={() => void handleCopyPng()}
                className="gap-1 bg-card px-1.5 text-xs whitespace-nowrap"
              >
                {isCopiedPng ? (
                  <Check className="size-3.5 shrink-0 text-success-foreground" />
                ) : (
                  <Copy className="size-3.5 shrink-0" />
                )}
                <span>{isCopiedPng ? '已复制' : '复制图'}</span>
              </Button>
              <Button
                type="button"
                size="sm"
                variant="outline"
                disabled={isNil(rendered.result)}
                onClick={() => void handleDownloadSvg()}
                className="gap-1 bg-card px-1.5 text-xs whitespace-nowrap"
              >
                <Download className="size-3.5 shrink-0" />
                <span>SVG</span>
              </Button>
              <Button
                type="button"
                size="sm"
                variant="outline"
                disabled={isNil(rendered.result)}
                onClick={() => void handleCopySvgCode()}
                className="gap-1 bg-card px-1.5 text-xs whitespace-nowrap"
              >
                {isCopiedSvg ? (
                  <Check className="size-3.5 shrink-0 text-success-foreground" />
                ) : (
                  <Code2 className="size-3.5 shrink-0" />
                )}
                <span>{isCopiedSvg ? '已复制' : '代码'}</span>
              </Button>
            </div>

            {/* 规格与可扫性自检行 */}
            <div className="flex items-center justify-between gap-2 pt-0.5 text-[11px] text-muted-foreground">
              <span className="truncate font-mono tabular-nums">
                {isNotNil(rendered.result)
                  ? `V${rendered.result.version} · ${rendered.result.moduleCount}×${rendered.result.moduleCount} · ${effectiveErrorLevel}`
                  : '等待内容'}
              </span>
              <button
                type="button"
                disabled={isNil(rendered.result) || scanCheckState === 'checking'}
                onClick={() => void handleSelfScanCheck()}
                className={cn(
                  'inline-flex shrink-0 cursor-pointer items-center gap-1 rounded-md px-1.5 py-0.5 text-[11px] font-medium transition-colors hover:bg-muted hover:text-foreground disabled:pointer-events-none disabled:opacity-50',
                  scanCheckState === 'pass' && 'text-success-foreground',
                  scanCheckState === 'fail' && 'text-warning-foreground',
                )}
              >
                <ScanSearch className="size-3" />
                <span>
                  {scanCheckState === 'checking'
                    ? '检测中…'
                    : scanCheckState === 'pass'
                      ? '可稳定扫码'
                      : scanCheckState === 'fail'
                        ? '建议调高对比度'
                        : '自检可扫性'}
                </span>
              </button>
            </div>
          </div>
        </Card>
      </aside>

      {/* 区域 3：外观样式（coss 原生 Accordion 按需展开，折叠态右侧带实时参数摘要） */}
      <div className="min-w-0 space-y-4 md:col-start-1 md:row-start-2">
        <Frame className="@container min-w-0">
          <FrameHeader className="px-3.5 py-2">
            <FrameTitle>外观样式</FrameTitle>
            <Button
              type="button"
              size="xs"
              variant="ghost"
              onClick={() => {
                onStyleChange(DEFAULT_QR_STYLE)
                setActivePresetId('classic')
                toast.success('已恢复默认样式')
              }}
              className="shrink-0 text-muted-foreground hover:text-foreground"
            >
              <RotateCcw className="size-3" />
              恢复默认
            </Button>
          </FrameHeader>

          <FramePanel className="overflow-hidden p-0">
            <Accordion
              defaultValue={['presets']}
              multiple
              className="divide-y divide-border/75"
            >
              {/* 1. 预设风格（默认展开） */}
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
                <AccordionPanel className="px-4 pt-1 pb-4 text-foreground">
                  <div className="grid grid-cols-2 gap-2.5 @[520px]:grid-cols-3">
                    {QR_STYLE_PRESETS.map((preset) => {
                      const isActive = activePresetId === preset.id
                      const subtitle =
                        preset.patch.dotStyle === 'liquid'
                          ? '液态 · 叶眼'
                          : preset.patch.dotStyle === 'dots'
                            ? '圆点 · 圆眼'
                            : preset.patch.dotStyle === 'diamond'
                              ? '菱格 · 双标'
                              : preset.patch.dotStyle === 'square'
                                ? '方块 · 无框'
                                : '圆角 · 精致'
                      return (
                        <button
                          key={preset.id}
                          type="button"
                          onClick={() => patchStyle(preset.patch, preset.id)}
                          className={cn(
                            'relative flex min-w-0 cursor-pointer items-center gap-2.5 rounded-xl border p-2.5 text-left transition-all outline-none focus-visible:ring-2 focus-visible:ring-ring',
                            isActive
                              ? 'border-primary bg-primary/5 ring-1 ring-primary/25'
                              : 'border-border/80 bg-muted/20 hover:border-border hover:bg-muted/45',
                          )}
                        >
                          <PresetMiniQr preset={preset} />
                          <div className="min-w-0 flex-1">
                            <p className="truncate text-xs font-semibold text-foreground">
                              {preset.name}
                            </p>
                            <p className="mt-0.5 truncate text-[11px] text-muted-foreground">
                              {subtitle}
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

              {/* 2. 码点与码眼 */}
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
                    <Label className="text-xs text-muted-foreground">码点造型</Label>
                    <div className="grid grid-cols-3 gap-2 @[460px]:grid-cols-5">
                      {DOT_OPTIONS.map((opt) => {
                        const isActive = style.dotStyle === opt.value
                        return (
                          <button
                            key={opt.value}
                            type="button"
                            onClick={() => patchStyle({ dotStyle: opt.value }, null)}
                            className={cn(
                              'flex cursor-pointer flex-col items-center gap-1.5 rounded-xl border px-2 py-2.5 transition-all outline-none focus-visible:ring-2 focus-visible:ring-ring',
                              isActive
                                ? 'border-primary bg-primary/5 text-primary ring-1 ring-primary/25'
                                : 'border-border/80 bg-muted/20 text-muted-foreground hover:border-border hover:bg-muted/45 hover:text-foreground',
                            )}
                          >
                            <DotThumb kind={opt.value} />
                            <span className="text-xs font-medium text-foreground">{opt.label}</span>
                          </button>
                        )
                      })}
                    </div>
                  </div>

                  <div className="space-y-2">
                    <Label className="text-xs text-muted-foreground">定位码眼</Label>
                    <div className="grid grid-cols-2 gap-2 @[400px]:grid-cols-4">
                      {EYE_OPTIONS.map((opt) => {
                        const isActive = style.eyeStyle === opt.value
                        return (
                          <button
                            key={opt.value}
                            type="button"
                            onClick={() => patchStyle({ eyeStyle: opt.value }, null)}
                            className={cn(
                              'flex cursor-pointer flex-col items-center gap-1.5 rounded-xl border px-2 py-2.5 transition-all outline-none focus-visible:ring-2 focus-visible:ring-ring',
                              isActive
                                ? 'border-primary bg-primary/5 text-primary ring-1 ring-primary/25'
                                : 'border-border/80 bg-muted/20 text-muted-foreground hover:border-border hover:bg-muted/45 hover:text-foreground',
                            )}
                          >
                            <EyeThumb kind={opt.value} />
                            <span className="text-xs font-medium text-foreground">{opt.label}</span>
                          </button>
                        )
                      })}
                    </div>
                  </div>
                </AccordionPanel>
              </AccordionItem>

              {/* 3. 配色与渐变 */}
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
                          style.gradientDirection !== 'none'
                            ? `linear-gradient(135deg, ${style.fgColor}, ${style.fgColorEnd})`
                            : style.fgColor,
                      }}
                    />
                    <span>{style.isTransparentBg ? `${activeGradientLabel} · 透明` : activeGradientLabel}</span>
                  </span>
                </AccordionTrigger>
                <AccordionPanel className="space-y-4 px-4 pt-1 pb-4 text-foreground">
                  <div className="space-y-2">
                    <Label className="text-xs text-muted-foreground">前景渐变</Label>
                    <div className="flex flex-wrap gap-1.5">
                      {GRADIENT_OPTIONS.map((opt) => {
                        const isActive = style.gradientDirection === opt.value
                        return (
                          <button
                            key={opt.value}
                            type="button"
                            onClick={() => patchStyle({ gradientDirection: opt.value }, null)}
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

                  <div className="grid grid-cols-1 gap-3 @[420px]:grid-cols-2">
                    <ColorPicker
                      size="sm"
                      label={style.gradientDirection === 'none' ? '码点前景色' : '渐变起始色'}
                      value={style.fgColor}
                      onChange={(hex) => patchStyle({ fgColor: hex }, null)}
                    />
                    {style.gradientDirection !== 'none' ? (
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

                  {style.gradientDirection !== 'none' && (
                    <ColorPicker
                      size="sm"
                      label="背景底色"
                      value={style.bgColor}
                      disabled={style.isTransparentBg}
                      onChange={(hex) => patchStyle({ bgColor: hex }, null)}
                    />
                  )}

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
                    <div className="flex items-center justify-between gap-3 px-3.5 py-2.5">
                      <div className="min-w-0">
                        <p className="text-xs font-medium text-foreground">码眼独立配色</p>
                        <p className="text-[11px] text-muted-foreground">
                          为三个定位角外框与中心单独指定颜色
                        </p>
                      </div>
                      <Switch
                        size="sm"
                        checked={style.isCustomEyeColor}
                        onCheckedChange={(checked) =>
                          patchStyle({ isCustomEyeColor: checked }, null)
                        }
                      />
                    </div>
                  </div>

                  {style.isCustomEyeColor && (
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

              {/* 4. Logo 嵌入 */}
              <AccordionItem value="logo">
                <AccordionTrigger className="px-4 py-3 text-[13px] font-semibold hover:bg-muted/35">
                  <span className="inline-flex min-w-0 items-center gap-2">
                    <ImageIcon className="size-3.5 shrink-0 text-muted-foreground" />
                    <span className="truncate">Logo 嵌入</span>
                  </span>
                  <span className="ml-auto mr-1 truncate text-xs font-normal text-muted-foreground">
                    {hasLogoActive
                      ? `${activeLogoLabel} · ${Math.round(style.logoScale * 100)}%`
                      : activeLogoLabel}
                  </span>
                </AccordionTrigger>
                <AccordionPanel className="space-y-4 px-4 pt-1 pb-4 text-foreground">
                  <div className="grid grid-cols-2 gap-2 @[400px]:grid-cols-4">
                    {LOGO_OPTIONS.map((opt) => {
                      const isActive = style.logoType === opt.value
                      return (
                        <button
                          key={opt.value}
                          type="button"
                          onClick={() => patchStyle({ logoType: opt.value }, null)}
                          className={cn(
                            'flex cursor-pointer flex-col items-center gap-1.5 rounded-xl border px-2 py-2.5 transition-all outline-none focus-visible:ring-2 focus-visible:ring-ring',
                            isActive
                              ? 'border-primary bg-primary/5 ring-1 ring-primary/25'
                              : 'border-border/80 bg-muted/20 hover:border-border hover:bg-muted/45',
                          )}
                        >
                          <LogoThumb kind={opt.value} />
                          <span className="text-xs font-medium text-foreground">{opt.label}</span>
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
                          if (isNotNil(file)) handleLogoFile(file)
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
                        onClick={() => void handlePasteLogo()}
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
                    <div className="space-y-3 rounded-xl border border-border/75 bg-muted/15 p-3.5">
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
                        <div className="space-y-2">
                          <div className="flex items-center justify-between text-xs">
                            <span className="text-muted-foreground">Logo 圆角</span>
                            <Badge variant="secondary" size="sm" className="font-mono">
                              {style.logoRadius}%
                            </Badge>
                          </div>
                          <Slider
                            min={0}
                            max={50}
                            step={2}
                            value={[style.logoRadius]}
                            onValueChange={(val) =>
                              patchStyle({ logoRadius: defaultTo(val[0], 12) }, null)
                            }
                          />
                        </div>
                      </div>
                      <p className="text-[11px] text-muted-foreground">
                        已自动开启居中安全挖空与 H 级（30%）高容错，确保 Logo 不遮挡有效扫码。
                      </p>
                    </div>
                  )}
                </AccordionPanel>
              </AccordionItem>

              {/* 5. 外框与标语 */}
              <AccordionItem value="frame">
                <AccordionTrigger className="px-4 py-3 text-[13px] font-semibold hover:bg-muted/35">
                  <span className="inline-flex min-w-0 items-center gap-2">
                    <FrameIcon className="size-3.5 shrink-0 text-muted-foreground" />
                    <span className="truncate">外框与标语</span>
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
                          <span className="text-xs font-medium text-foreground">{opt.label}</span>
                        </button>
                      )
                    })}
                  </div>

                  {style.frameStyle !== 'none' && (
                    <div className="space-y-3">
                      <div className="grid grid-cols-1 gap-3 @[420px]:grid-cols-2">
                        {style.frameStyle === 'top-bottom' && (
                          <div className="space-y-1.5">
                            <Label htmlFor="qr-frame-title" className="text-xs">顶部标题</Label>
                            <Input
                              id="qr-frame-title"
                              value={style.frameTitle}
                              onChange={(e) => patchStyle({ frameTitle: e.target.value }, null)}
                              placeholder="例如 ExPubGo"
                            />
                          </div>
                        )}
                        <div className="space-y-1.5">
                          <Label htmlFor="qr-frame-sub" className="text-xs">底部引导标语</Label>
                          <Input
                            id="qr-frame-sub"
                            value={style.frameSubtitle}
                            onChange={(e) => patchStyle({ frameSubtitle: e.target.value }, null)}
                            placeholder="微信扫一扫"
                          />
                        </div>
                      </div>
                      <div className="grid grid-cols-1 gap-3 @[420px]:grid-cols-2">
                        <ColorPicker
                          size="sm"
                          label="外框底色"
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

              {/* 6. 容错与导出规格 */}
              <AccordionItem value="spec">
                <AccordionTrigger className="px-4 py-3 text-[13px] font-semibold hover:bg-muted/35">
                  <span className="inline-flex min-w-0 items-center gap-2">
                    <SlidersHorizontal className="size-3.5 shrink-0 text-muted-foreground" />
                    <span className="truncate">容错与导出规格</span>
                  </span>
                  <span className="ml-auto mr-1 truncate font-mono text-[11px] font-normal text-muted-foreground tabular-nums">
                    {effectiveErrorLevel} 级 · 留白 {style.margin} · {style.exportSize}px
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

                  <div className="space-y-2">
                    <div className="flex items-center justify-between text-xs">
                      <span className="text-muted-foreground">静区留白（Margin）</span>
                      <Badge variant="secondary" size="sm" className="font-mono">
                        {style.margin} 格
                      </Badge>
                    </div>
                    <Slider
                      min={0}
                      max={8}
                      step={1}
                      value={[style.margin]}
                      onValueChange={(val) => patchStyle({ margin: defaultTo(val[0], 3) }, null)}
                    />
                  </div>

                  <div className="space-y-2">
                    <Label className="text-xs text-muted-foreground">PNG 导出分辨率</Label>
                    <div className="flex flex-wrap gap-1.5">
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
  )
}
