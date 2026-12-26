/** @jsxImportSource react */
/**
 * 草料风「二维码生成」工作台（ExPub WebUI / coss 视觉体系）：
 * - 顶层内容切换与美化分组均采用下划线 Tabs（告别套娃灰底药丸框）；
 * - 码点、码眼、外框均配真实 SVG 缩略图瓷砖，配色直接复用 ExPub WebUI ColorPicker；
 * - 右侧吸顶高质感预览台，主次按钮层级清晰（主按钮下载 PNG + 次按钮组复制图片/矢量 SVG）。
 */
import { useEffect, useMemo, useRef, useState } from 'react'
import {
  Check,
  ClipboardPaste,
  Code2,
  Contact,
  Copy,
  Download,
  Globe,
  History,
  ImagePlus,
  Mail,
  Phone,
  RotateCcw,
  ScanSearch,
  Trash2,
  Type,
  Wifi,
} from 'lucide-react'
import { defaultTo } from 'es-toolkit/compat'
import { isNil, isNotNil, isString, isUndefined } from 'es-toolkit/predicate'
import { Alert, AlertDescription, AlertTitle } from '@shadcn/components/ui/alert.tsx'
import { Badge } from '@shadcn/components/ui/badge.tsx'
import { Button } from '@shadcn/components/ui/button.tsx'
import { ColorCheckerboard } from '@shadcn/components/ui/color-canvas.tsx'
import { ColorPicker } from '@shadcn/components/ui/color-picker.tsx'
import { Input } from '@shadcn/components/ui/input.tsx'
import { Label } from '@shadcn/components/ui/label.tsx'
import { Slider } from '@shadcn/components/ui/slider.tsx'
import { Switch } from '@shadcn/components/ui/switch.tsx'
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@shadcn/components/ui/tabs.tsx'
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

function DotThumb({ kind }: { kind: T_QrDotStyle }) {
  if (kind === 'square') {
    return (
      <svg viewBox="0 0 28 28" className="size-7 text-foreground">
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
      <svg viewBox="0 0 28 28" className="size-7 text-foreground">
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
      <svg viewBox="0 0 28 28" className="size-7 text-foreground">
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
      <svg viewBox="0 0 28 28" className="size-7 text-foreground">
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
    <svg viewBox="0 0 28 28" className="size-7 text-foreground">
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
      <svg viewBox="0 0 28 28" className="size-7 text-foreground">
        <rect x="3.5" y="3.5" width="21" height="21" fill="none" stroke="currentColor" strokeWidth="3" />
        <rect x="9.5" y="9.5" width="9" height="9" fill="currentColor" />
      </svg>
    )
  }
  if (kind === 'rounded') {
    return (
      <svg viewBox="0 0 28 28" className="size-7 text-foreground">
        <rect x="3.5" y="3.5" width="21" height="21" rx="5" fill="none" stroke="currentColor" strokeWidth="3" />
        <rect x="9.5" y="9.5" width="9" height="9" rx="2.5" fill="currentColor" />
      </svg>
    )
  }
  if (kind === 'circle') {
    return (
      <svg viewBox="0 0 28 28" className="size-7 text-foreground">
        <circle cx="14" cy="14" r="10.5" fill="none" stroke="currentColor" strokeWidth="3" />
        <circle cx="14" cy="14" r="4.6" fill="currentColor" />
      </svg>
    )
  }
  return (
    <svg viewBox="0 0 28 28" className="size-7 text-foreground">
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

function FrameThumb({ kind }: { kind: T_QrFrameStyle }) {
  return (
    <svg viewBox="0 0 32 36" className="h-8 w-7 text-foreground">
      {kind === 'none' ? (
        <rect x="4" y="6" width="24" height="24" rx="2" fill="currentColor" fillOpacity="0.16" stroke="currentColor" strokeWidth="1.5" />
      ) : kind === 'bottom-label' ? (
        <>
          <rect x="2" y="2" width="28" height="32" rx="4" fill="none" stroke="currentColor" strokeWidth="1.5" />
          <rect x="6" y="5" width="20" height="20" rx="1.5" fill="currentColor" fillOpacity="0.18" />
          <rect x="9" y="28" width="14" height="2.4" rx="1.2" fill="currentColor" />
        </>
      ) : kind === 'card' ? (
        <>
          <rect x="2" y="2" width="28" height="32" rx="6" fill="currentColor" fillOpacity="0.08" stroke="currentColor" strokeWidth="1.5" />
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
  const [styleTab, setStyleTab] = useState('presets')
  const [activePresetId, setActivePresetId] = useState<string | null>(null)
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

  return (
    <div className="grid grid-cols-1 items-start gap-5 lg:grid-cols-[minmax(0,1fr)_372px]">
      {/* 左列：内容卡 + 美化卡 */}
      <div className="min-w-0 space-y-5">
        {/* 卡片 1：草料风下划线内容栏 */}
        <section className="overflow-hidden rounded-2xl border border-border bg-card shadow-xs/5">
          <Tabs
            value={content.type}
            onValueChange={(next) =>
              onContentChange({ ...content, type: next as T_QrContentType })
            }
            className="gap-0"
          >
            <div className="flex items-center justify-between gap-2 overflow-x-auto overflow-y-hidden border-b border-border/80 px-4 [scrollbar-width:none] sm:px-5 [&::-webkit-scrollbar]:hidden">
              <TabsList variant="underline" size="sm" className="w-auto gap-4 border-b-0">
                {CONTENT_TABS.map((tab) => {
                  const Icon = tab.icon
                  return (
                    <TabsTrigger
                      key={tab.id}
                      value={tab.id}
                      className="h-11 gap-1.5 px-0.5 text-[13px]"
                    >
                      <Icon className="size-3.5" />
                      <span>{tab.label}</span>
                    </TabsTrigger>
                  )
                })}
              </TabsList>
              <span className="hidden shrink-0 font-mono text-[11px] text-muted-foreground sm:inline">
                {payloadText.length} 字
              </span>
            </div>

            <div className="p-4 sm:p-5">
              <TabsContent value="url" className="space-y-2.5">
                <div className="flex gap-2">
                  <Input
                    id="qr-url-input"
                    value={content.url}
                    onChange={(e) => onContentChange({ ...content, url: e.target.value })}
                    placeholder="输入网址，例如 https://expubgo.pages.dev/"
                    spellCheck={false}
                    className="font-mono text-xs"
                  />
                  {content.url !== '' && (
                    <Button
                      type="button"
                      variant="outline"
                      onClick={() => onContentChange({ ...content, url: '' })}
                    >
                      清空
                    </Button>
                  )}
                </div>
                {content.url.trim() !== '' &&
                  !/^[a-z][a-z0-9+.-]*:/i.test(content.url.trim()) && (
                    <div className="flex items-center justify-between gap-2 rounded-lg border border-border/70 bg-muted/40 px-3 py-1.5 text-xs text-muted-foreground">
                      <span>未包含协议头，部分扫码端会按普通文本处理</span>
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
              </TabsContent>

              <TabsContent value="text">
                <Textarea
                  id="qr-text-input"
                  rows={4}
                  value={content.text}
                  onChange={(e) => onContentChange({ ...content, text: e.target.value })}
                  placeholder="输入任意多行文本、JSON、邀请码或备注，右侧实时生成…"
                  className="text-sm"
                />
              </TabsContent>

              <TabsContent value="wifi" className="space-y-3">
                <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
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
                    <div className="grid grid-cols-3 gap-1.5">
                      {(
                        [
                          { value: 'WPA', label: 'WPA/2' },
                          { value: 'WEP', label: 'WEP' },
                          { value: 'nopass', label: '无密码' },
                        ] as const
                      ).map((opt) => (
                        <Button
                          key={opt.value}
                          type="button"
                          size="sm"
                          variant={content.wifi.encryption === opt.value ? 'default' : 'outline'}
                          onClick={() =>
                            onContentChange({
                              ...content,
                              wifi: { ...content.wifi, encryption: opt.value },
                            })
                          }
                          className="px-2 text-xs"
                        >
                          {opt.label}
                        </Button>
                      ))}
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
              </TabsContent>

              <TabsContent value="vcard" className="space-y-3">
                <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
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
              </TabsContent>

              <TabsContent value="email" className="space-y-3">
                <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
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
              </TabsContent>

              <TabsContent value="sms" className="space-y-3">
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
              </TabsContent>
            </div>
          </Tabs>
        </section>

        {/* 卡片 2：可视化样式美化 */}
        <section className="overflow-hidden rounded-2xl border border-border bg-card shadow-xs/5">
          <Tabs value={styleTab} onValueChange={setStyleTab} className="gap-0">
            <div className="flex items-center justify-between gap-2 overflow-x-auto overflow-y-hidden border-b border-border/80 px-4 [scrollbar-width:none] sm:px-5 [&::-webkit-scrollbar]:hidden">
              <TabsList variant="underline" size="sm" className="w-auto gap-4 border-b-0">
                <TabsTrigger value="presets" className="h-11 px-0.5 text-[13px]">
                  预设风格
                </TabsTrigger>
                <TabsTrigger value="shapes" className="h-11 px-0.5 text-[13px]">
                  码点码眼
                </TabsTrigger>
                <TabsTrigger value="colors" className="h-11 px-0.5 text-[13px]">
                  配色渐变
                </TabsTrigger>
                <TabsTrigger value="logo" className="h-11 px-0.5 text-[13px]">
                  Logo
                </TabsTrigger>
                <TabsTrigger value="frame" className="h-11 px-0.5 text-[13px]">
                  外框标语
                </TabsTrigger>
                <TabsTrigger value="spec" className="h-11 px-0.5 text-[13px]">
                  容错规格
                </TabsTrigger>
              </TabsList>
              <Button
                type="button"
                size="xs"
                variant="ghost"
                onClick={() => {
                  onStyleChange(DEFAULT_QR_STYLE)
                  setActivePresetId(null)
                  toast.success('已重置默认样式')
                }}
                className="shrink-0 text-muted-foreground hover:text-foreground"
              >
                <RotateCcw className="size-3" />
                重置
              </Button>
            </div>

            <div className="p-4 sm:p-5">
              {/* 1. 预设风格 */}
              <TabsContent value="presets">
                <div className="grid grid-cols-2 gap-2.5 sm:grid-cols-3">
                  {QR_STYLE_PRESETS.map((preset) => {
                    const isActive = activePresetId === preset.id
                    const startColor = defaultTo(preset.patch.fgColor, preset.swatch)
                    const endColor = defaultTo(preset.patch.fgColorEnd, startColor)
                    const bgPreview = defaultTo(preset.patch.bgColor, '#FFFFFF')
                    const gradientBg =
                      preset.patch.gradientDirection !== 'none' && isNotNil(preset.patch.fgColorEnd)
                        ? `linear-gradient(135deg, ${startColor}, ${endColor})`
                        : startColor
                    return (
                      <button
                        key={preset.id}
                        type="button"
                        onClick={() => patchStyle(preset.patch, preset.id)}
                        className={cn(
                          'flex cursor-pointer items-center gap-3 rounded-xl border p-2.5 text-left transition-all',
                          isActive
                            ? 'border-primary bg-primary/6 ring-1 ring-primary/30'
                            : 'border-border/80 bg-muted/20 hover:border-border hover:bg-muted/45',
                        )}
                      >
                        <span
                          className="flex size-9 shrink-0 items-center justify-center rounded-lg border border-black/10 p-1.5 shadow-2xs"
                          style={{ backgroundColor: bgPreview }}
                        >
                          <span
                            className="size-full rounded-[4px]"
                            style={{ background: gradientBg }}
                          />
                        </span>
                        <div className="min-w-0">
                          <p className="truncate text-xs font-semibold text-foreground">
                            {preset.name}
                          </p>
                          <p className="mt-0.5 truncate text-[11px] text-muted-foreground">
                            {preset.patch.dotStyle === 'liquid'
                              ? '液态 · 叶眼'
                              : preset.patch.dotStyle === 'dots'
                                ? '圆点 · 圆眼'
                                : preset.patch.dotStyle === 'diamond'
                                  ? '菱格 · 双标'
                                  : preset.patch.dotStyle === 'square'
                                    ? '方块 · 无框'
                                    : '圆角 · 精致'}
                          </p>
                        </div>
                      </button>
                    )
                  })}
                </div>
              </TabsContent>

              {/* 2. 码点与码眼（真实矢量缩略图瓷砖） */}
              <TabsContent value="shapes" className="space-y-5">
                <div className="space-y-2.5">
                  <Label className="text-xs text-muted-foreground">码点造型</Label>
                  <div className="grid grid-cols-3 gap-2.5 sm:grid-cols-5">
                    {DOT_OPTIONS.map((opt) => {
                      const isActive = style.dotStyle === opt.value
                      return (
                        <button
                          key={opt.value}
                          type="button"
                          onClick={() => patchStyle({ dotStyle: opt.value }, null)}
                          className={cn(
                            'flex cursor-pointer flex-col items-center gap-1.5 rounded-xl border px-2 py-2.5 transition-all',
                            isActive
                              ? 'border-primary bg-primary/6 text-primary ring-1 ring-primary/30'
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

                <div className="space-y-2.5">
                  <Label className="text-xs text-muted-foreground">定位码眼</Label>
                  <div className="grid grid-cols-2 gap-2.5 sm:grid-cols-4">
                    {EYE_OPTIONS.map((opt) => {
                      const isActive = style.eyeStyle === opt.value
                      return (
                        <button
                          key={opt.value}
                          type="button"
                          onClick={() => patchStyle({ eyeStyle: opt.value }, null)}
                          className={cn(
                            'flex cursor-pointer flex-col items-center gap-1.5 rounded-xl border px-2 py-2.5 transition-all',
                            isActive
                              ? 'border-primary bg-primary/6 text-primary ring-1 ring-primary/30'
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
              </TabsContent>

              {/* 3. 配色与渐变 */}
              <TabsContent value="colors" className="space-y-4">
                <div className="space-y-2">
                  <Label className="text-xs text-muted-foreground">前景渐变</Label>
                  <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
                    {GRADIENT_OPTIONS.map((opt) => (
                      <Button
                        key={opt.value}
                        type="button"
                        size="sm"
                        variant={style.gradientDirection === opt.value ? 'default' : 'outline'}
                        onClick={() => patchStyle({ gradientDirection: opt.value }, null)}
                        className="text-xs"
                      >
                        {opt.label}
                      </Button>
                    ))}
                  </div>
                </div>

                <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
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

                <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2">
                  <div className="flex items-center justify-between rounded-lg border border-border/70 bg-muted/25 px-3 py-2">
                    <span className="text-xs text-foreground">透明背景</span>
                    <Switch
                      size="sm"
                      checked={style.isTransparentBg}
                      onCheckedChange={(checked) => patchStyle({ isTransparentBg: checked }, null)}
                    />
                  </div>
                  <div className="flex items-center justify-between rounded-lg border border-border/70 bg-muted/25 px-3 py-2">
                    <span className="text-xs text-foreground">码眼独立配色</span>
                    <Switch
                      size="sm"
                      checked={style.isCustomEyeColor}
                      onCheckedChange={(checked) => patchStyle({ isCustomEyeColor: checked }, null)}
                    />
                  </div>
                </div>

                {style.isCustomEyeColor && (
                  <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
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
              </TabsContent>

              {/* 4. Logo 嵌入 */}
              <TabsContent value="logo" className="space-y-4">
                <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
                  {LOGO_OPTIONS.map((opt) => (
                    <Button
                      key={opt.value}
                      type="button"
                      size="sm"
                      variant={style.logoType === opt.value ? 'default' : 'outline'}
                      onClick={() => patchStyle({ logoType: opt.value }, null)}
                      className="text-xs"
                    >
                      {opt.label}
                    </Button>
                  ))}
                </div>

                {style.logoType === 'custom' && (
                  <div className="flex flex-wrap items-center gap-2.5 rounded-xl border border-dashed border-border bg-muted/25 p-3">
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
                        className="size-10 rounded-lg border border-border object-cover"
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
                        onClick={() => patchStyle({ logoType: 'none', customLogoDataUrl: '' }, null)}
                      >
                        移除
                      </Button>
                    )}
                  </div>
                )}

                {hasLogoActive && (
                  <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                    <div className="space-y-2">
                      <div className="flex items-center justify-between text-xs">
                        <span className="text-muted-foreground">Logo 占比</span>
                        <span className="font-mono text-foreground">
                          {Math.round(style.logoScale * 100)}%
                        </span>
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
                        <span className="font-mono text-foreground">{style.logoRadius}%</span>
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
                )}

                {hasLogoActive && (
                  <p className="text-xs text-muted-foreground">
                    已开启居中安全挖空，并自动保证 H 级（30%）高容错以防扫码失败。
                  </p>
                )}
              </TabsContent>

              {/* 5. 外框与标语 */}
              <TabsContent value="frame" className="space-y-4">
                <div className="grid grid-cols-2 gap-2.5 sm:grid-cols-4">
                  {FRAME_OPTIONS.map((opt) => {
                    const isActive = style.frameStyle === opt.value
                    return (
                      <button
                        key={opt.value}
                        type="button"
                        onClick={() => patchStyle({ frameStyle: opt.value }, null)}
                        className={cn(
                          'flex cursor-pointer flex-col items-center gap-1.5 rounded-xl border px-2 py-2.5 transition-all',
                          isActive
                            ? 'border-primary bg-primary/6 ring-1 ring-primary/30'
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
                    <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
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
                    <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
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
              </TabsContent>

              {/* 6. 容错与规格 */}
              <TabsContent value="spec" className="space-y-4">
                <div className="space-y-2">
                  <Label className="text-xs text-muted-foreground">纠错等级</Label>
                  <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
                    {ERROR_LEVEL_OPTIONS.map((opt) => (
                      <Button
                        key={opt.value}
                        type="button"
                        size="sm"
                        variant={style.errorLevel === opt.value ? 'default' : 'outline'}
                        onClick={() => patchStyle({ errorLevel: opt.value }, null)}
                        className="h-auto flex-col gap-0.5 py-1.5 text-xs"
                      >
                        <span>{opt.label}</span>
                        <span className="text-[10px] opacity-75">{opt.desc}</span>
                      </Button>
                    ))}
                  </div>
                </div>

                <div className="space-y-2">
                  <div className="flex items-center justify-between text-xs">
                    <span className="text-muted-foreground">静区留白（Margin）</span>
                    <span className="font-mono text-foreground">{style.margin} 格</span>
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
                  <div className="grid grid-cols-4 gap-2">
                    {EXPORT_SIZE_OPTIONS.map((px) => (
                      <Button
                        key={px}
                        type="button"
                        size="sm"
                        variant={style.exportSize === px ? 'default' : 'outline'}
                        onClick={() => patchStyle({ exportSize: px }, null)}
                        className="font-mono text-xs"
                      >
                        {px}px
                      </Button>
                    ))}
                  </div>
                </div>
              </TabsContent>
            </div>
          </Tabs>
        </section>
      </div>

      {/* 右列：吸顶展台预览与清晰主次操作 */}
      <aside className="space-y-4 lg:sticky lg:top-20">
        <section className="overflow-hidden rounded-2xl border border-border bg-card shadow-xs/5">
          {/* 展台区 */}
          <div className="relative flex min-h-[296px] items-center justify-center bg-muted/35 p-6">
            {style.isTransparentBg && (
              <ColorCheckerboard className="pointer-events-none absolute inset-0 rounded-none opacity-65" />
            )}
            {isNotNil(rendered.error) ? (
              <Alert variant="error" className="relative z-10 w-full">
                <AlertTitle>无法生成二维码</AlertTitle>
                <AlertDescription>{rendered.error}</AlertDescription>
              </Alert>
            ) : isNotNil(rendered.result) ? (
              <div
                className={cn(
                  'relative z-10 w-full max-w-[252px] overflow-hidden transition-transform [&>svg]:block [&>svg]:h-auto [&>svg]:w-full',
                  style.frameStyle === 'none'
                    ? 'rounded-xl shadow-md ring-1 ring-black/6'
                    : 'drop-shadow-md',
                )}
                dangerouslySetInnerHTML={{ __html: rendered.result.svg }}
              />
            ) : (
              <p className="relative z-10 text-xs text-muted-foreground">
                在左侧输入内容后实时生成
              </p>
            )}
          </div>

          {/* 操作区 */}
          <div className="space-y-3 border-t border-border/80 p-4">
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

            <div className="grid grid-cols-3 gap-2">
              <Button
                type="button"
                size="sm"
                variant="outline"
                disabled={isNil(rendered.result) || isExporting}
                onClick={() => void handleCopyPng()}
                className="px-2 text-xs"
              >
                {isCopiedPng ? (
                  <Check className="size-3.5 text-success-foreground" />
                ) : (
                  <Copy className="size-3.5" />
                )}
                {isCopiedPng ? '已复制' : '复制图'}
              </Button>
              <Button
                type="button"
                size="sm"
                variant="outline"
                disabled={isNil(rendered.result)}
                onClick={() => void handleDownloadSvg()}
                className="px-2 text-xs"
              >
                <Download className="size-3.5" />
                SVG
              </Button>
              <Button
                type="button"
                size="sm"
                variant="outline"
                disabled={isNil(rendered.result)}
                onClick={() => void handleCopySvgCode()}
                className="px-2 text-xs"
              >
                {isCopiedSvg ? (
                  <Check className="size-3.5 text-success-foreground" />
                ) : (
                  <Code2 className="size-3.5" />
                )}
                {isCopiedSvg ? '已复制' : '代码'}
              </Button>
            </div>

            {/* 底部静默规格与自检行 */}
            <div className="flex items-center justify-between gap-2 pt-1 text-[11px] text-muted-foreground">
              <span className="font-mono">
                {isNotNil(rendered.result)
                  ? `V${rendered.result.version} · ${rendered.result.moduleCount}×${rendered.result.moduleCount} · ${effectiveErrorLevel}`
                  : '等待内容'}
              </span>
              <button
                type="button"
                disabled={isNil(rendered.result) || scanCheckState === 'checking'}
                onClick={() => void handleSelfScanCheck()}
                className={cn(
                  'inline-flex cursor-pointer items-center gap-1 rounded-md px-1.5 py-0.5 text-[11px] font-medium transition-colors hover:bg-muted hover:text-foreground disabled:pointer-events-none disabled:opacity-50',
                  scanCheckState === 'pass' && 'text-success-foreground',
                  scanCheckState === 'fail' && 'text-warning-foreground',
                )}
              >
                <ScanSearch className="size-3" />
                {scanCheckState === 'checking'
                  ? '检测中…'
                  : scanCheckState === 'pass'
                    ? '可稳定扫码'
                    : scanCheckState === 'fail'
                      ? '建议调高对比度'
                      : '自检可扫性'}
              </button>
            </div>
          </div>
        </section>

        {/* 最近记录 */}
        {history.length > 0 && (
          <section className="rounded-2xl border border-border bg-card p-3.5 shadow-xs/5">
            <div className="flex items-center justify-between gap-2 px-1">
              <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-foreground">
                <History className="size-3.5 text-muted-foreground" />
                最近记录
              </span>
              <Button
                type="button"
                size="xs"
                variant="ghost"
                onClick={onClearHistory}
                className="h-6 px-1.5 text-[11px] text-muted-foreground hover:text-destructive"
              >
                清空
              </Button>
            </div>
            <div className="mt-2 max-h-48 space-y-1 overflow-y-auto">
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
                    className="size-5 shrink-0 opacity-0 transition-opacity group-hover:opacity-100"
                  >
                    <Trash2 className="size-3 text-muted-foreground" />
                  </Button>
                </div>
              ))}
            </div>
          </section>
        )}
      </aside>
    </div>
  )
}
