/** @jsxImportSource react */
/**
 * 草料风「二维码生成」工作台：
 * - 左侧：6 类内容录入（网址 / 文本 / Wi-Fi / 名片 / 邮箱 / 电话短信）+ 6 组精细美化配置；
 * - 右侧：吸顶实时矢量预览、扫码可读性自检、PNG/SVG 一键下载与剪贴板复制、最近记录。
 */
import { useEffect, useMemo, useRef, useState } from 'react'
import {
  Check,
  Code2,
  Contact,
  Copy,
  Download,
  Frame,
  Globe,
  History,
  ImagePlus,
  Mail,
  Palette,
  Phone,
  RotateCcw,
  ScanSearch,
  ShieldCheck,
  SlidersHorizontal,
  Sparkles,
  Trash2,
  Type,
  Wifi,
  ClipboardPaste,
} from 'lucide-react'
import { defaultTo } from 'es-toolkit/compat'
import { isNil, isNotNil, isString } from 'es-toolkit/predicate'
import { Alert, AlertDescription, AlertTitle } from '@shadcn/components/ui/alert.tsx'
import { Badge } from '@shadcn/components/ui/badge.tsx'
import { Button } from '@shadcn/components/ui/button.tsx'
import { ColorCheckerboard } from '@shadcn/components/ui/color-canvas.tsx'
import { ColorPicker } from '@shadcn/components/ui/color-picker.tsx'
import { Input } from '@shadcn/components/ui/input.tsx'
import { Label } from '@shadcn/components/ui/label.tsx'
import { Separator } from '@shadcn/components/ui/separator.tsx'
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
  { value: 'square', label: '经典方块' },
  { value: 'rounded', label: '圆角方块' },
  { value: 'dots', label: '圆点点阵' },
  { value: 'liquid', label: '液态粘连' },
  { value: 'diamond', label: '菱格点阵' },
]

const EYE_OPTIONS: Array<{ value: T_QrEyeStyle; label: string }> = [
  { value: 'square', label: '经典方眼' },
  { value: 'rounded', label: '圆角方眼' },
  { value: 'circle', label: '圆形码眼' },
  { value: 'leaf', label: '液滴叶眼' },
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
  { value: 'M', label: 'M · 15%', desc: '常规推荐' },
  { value: 'Q', label: 'Q · 25%', desc: '较强容错' },
  { value: 'H', label: 'H · 30%', desc: 'Logo 推荐' },
]

const EXPORT_SIZE_OPTIONS = [300, 500, 1000, 2000]

const LOGO_OPTIONS: Array<{ value: T_QrBuiltinLogo; label: string }> = [
  { value: 'none', label: '无 Logo' },
  { value: 'wechat', label: '微信图标' },
  { value: 'expub', label: 'ExPub' },
  { value: 'custom', label: '自定义图片' },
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

  // 内容或样式变化时重置可读性校验标记
  useEffect(() => {
    setScanCheckState('idle')
  }, [payloadText, style])

  const patchStyle = (patch: Partial<I_QrStyleConfig>) => {
    onStyleChange({ ...style, ...patch })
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
        patchStyle({ logoType: 'custom', customLogoDataUrl: reader.result })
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
          patchStyle({ logoType: 'custom', customLogoDataUrl: dataUrl })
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
    <div className="grid grid-cols-1 items-start gap-5 lg:grid-cols-[minmax(0,1fr)_360px]">
      {/* 左列：内容表单 + 美化面板 */}
      <div className="min-w-0 space-y-5">
        {/* 卡片 1：内容录入（草料 6 类） */}
        <section className="rounded-xl border border-border bg-card p-4 shadow-xs/5 sm:p-5">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h2 className="text-sm font-semibold text-foreground">二维码内容</h2>
            <Badge variant="secondary" size="sm" className="font-mono text-[11px]">
              {payloadText.length} 字符
            </Badge>
          </div>

          <Tabs
            value={content.type}
            onValueChange={(next) =>
              onContentChange({ ...content, type: next as T_QrContentType })
            }
            className="mt-3 w-full"
          >
            <TabsList size="sm" className="flex w-full flex-wrap justify-start gap-1 bg-muted/70 p-1">
              {CONTENT_TABS.map((tab) => {
                const Icon = tab.icon
                return (
                  <TabsTrigger
                    key={tab.id}
                    value={tab.id}
                    className="flex-none gap-1.5 px-2.5 text-xs"
                  >
                    <Icon className="size-3.5" />
                    <span>{tab.label}</span>
                  </TabsTrigger>
                )
              })}
            </TabsList>

            <TabsContent value="url" className="mt-3.5 space-y-2.5">
              <div className="space-y-1.5">
                <Label htmlFor="qr-url-input" className="text-xs">
                  网页链接（支持 http / https / 小程序或自定义 Scheme）
                </Label>
                <div className="flex gap-2">
                  <Input
                    id="qr-url-input"
                    value={content.url}
                    onChange={(e) => onContentChange({ ...content, url: e.target.value })}
                    placeholder="https://example.com"
                    spellCheck={false}
                    className="font-mono text-xs"
                  />
                  {content.url !== '' && (
                    <Button
                      type="button"
                      size="sm"
                      variant="outline"
                      onClick={() => onContentChange({ ...content, url: '' })}
                    >
                      清空
                    </Button>
                  )}
                </div>
              </div>
              {content.url.trim() !== '' && !/^[a-z][a-z0-9+.-]*:/i.test(content.url.trim()) && (
                <div className="flex items-center justify-between gap-2 rounded-lg border border-border/70 bg-muted/40 px-3 py-1.5 text-xs text-muted-foreground">
                  <span>未包含协议头，微信等扫码端可能按纯文本识别</span>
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

            <TabsContent value="text" className="mt-3.5 space-y-1.5">
              <Label htmlFor="qr-text-input" className="text-xs">
                文本内容（支持多行中文、JSON、密钥或备注）
              </Label>
              <Textarea
                id="qr-text-input"
                rows={4}
                value={content.text}
                onChange={(e) => onContentChange({ ...content, text: e.target.value })}
                placeholder="输入任意文本，右侧实时生成二维码…"
                className="text-sm"
              />
            </TabsContent>

            <TabsContent value="wifi" className="mt-3.5 space-y-3">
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
                        { value: 'WPA', label: 'WPA/WPA2' },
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
                    Wi-Fi 密码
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
                    placeholder="输入连接密码"
                    className="font-mono text-xs"
                  />
                </div>
              )}
              <div className="flex items-center justify-between rounded-lg border border-border/70 bg-muted/30 px-3 py-2">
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

            <TabsContent value="vcard" className="mt-3.5 space-y-3">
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

            <TabsContent value="email" className="mt-3.5 space-y-3">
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

            <TabsContent value="sms" className="mt-3.5 space-y-3">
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
          </Tabs>
        </section>

        {/* 卡片 2：草料风精细美化设置 */}
        <section className="rounded-xl border border-border bg-card p-4 shadow-xs/5 sm:p-5">
          <div className="flex items-center justify-between gap-2">
            <h2 className="text-sm font-semibold text-foreground">样式美化</h2>
            <Button
              type="button"
              size="xs"
              variant="ghost"
              onClick={() => {
                onStyleChange(DEFAULT_QR_STYLE)
                toast.success('已重置为默认样式')
              }}
              className="text-muted-foreground hover:text-foreground"
            >
              <RotateCcw className="size-3" />
              还原默认
            </Button>
          </div>

          <Tabs value={styleTab} onValueChange={setStyleTab} className="mt-3 w-full">
            <TabsList size="sm" className="flex w-full flex-wrap justify-start gap-1 bg-muted/70 p-1">
              <TabsTrigger value="presets" className="flex-none gap-1 px-2.5 text-xs">
                <Sparkles className="size-3.5" />
                预设
              </TabsTrigger>
              <TabsTrigger value="shapes" className="flex-none gap-1 px-2.5 text-xs">
                <SlidersHorizontal className="size-3.5" />
                码点码眼
              </TabsTrigger>
              <TabsTrigger value="colors" className="flex-none gap-1 px-2.5 text-xs">
                <Palette className="size-3.5" />
                配色渐变
              </TabsTrigger>
              <TabsTrigger value="logo" className="flex-none gap-1 px-2.5 text-xs">
                <ImagePlus className="size-3.5" />
                Logo
              </TabsTrigger>
              <TabsTrigger value="frame" className="flex-none gap-1 px-2.5 text-xs">
                <Frame className="size-3.5" />
                外框标语
              </TabsTrigger>
              <TabsTrigger value="spec" className="flex-none gap-1 px-2.5 text-xs">
                <ShieldCheck className="size-3.5" />
                容错规格
              </TabsTrigger>
            </TabsList>

            {/* 1. 预设模板 */}
            <TabsContent value="presets" className="mt-3.5">
              <div className="grid grid-cols-2 gap-2.5 sm:grid-cols-3">
                {QR_STYLE_PRESETS.map((preset) => (
                  <button
                    key={preset.id}
                    type="button"
                    onClick={() => patchStyle(preset.patch)}
                    className="group flex cursor-pointer items-center gap-2.5 rounded-xl border border-border/80 bg-muted/25 px-3 py-2.5 text-left transition-colors hover:border-primary/50 hover:bg-muted/55"
                  >
                    <span
                      className="size-6 shrink-0 rounded-lg border border-black/10 shadow-xs"
                      style={{ backgroundColor: preset.swatch }}
                    />
                    <span className="truncate text-xs font-medium text-foreground">
                      {preset.name}
                    </span>
                  </button>
                ))}
              </div>
            </TabsContent>

            {/* 2. 码点与码眼 */}
            <TabsContent value="shapes" className="mt-3.5 space-y-4">
              <div className="space-y-2">
                <Label className="text-xs text-muted-foreground">码点造型</Label>
                <div className="grid grid-cols-2 gap-2 sm:grid-cols-5">
                  {DOT_OPTIONS.map((opt) => (
                    <Button
                      key={opt.value}
                      type="button"
                      size="sm"
                      variant={style.dotStyle === opt.value ? 'default' : 'outline'}
                      onClick={() => patchStyle({ dotStyle: opt.value })}
                      className="text-xs"
                    >
                      {opt.label}
                    </Button>
                  ))}
                </div>
              </div>

              <div className="space-y-2">
                <Label className="text-xs text-muted-foreground">定位码眼造型</Label>
                <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
                  {EYE_OPTIONS.map((opt) => (
                    <Button
                      key={opt.value}
                      type="button"
                      size="sm"
                      variant={style.eyeStyle === opt.value ? 'default' : 'outline'}
                      onClick={() => patchStyle({ eyeStyle: opt.value })}
                      className="text-xs"
                    >
                      {opt.label}
                    </Button>
                  ))}
                </div>
              </div>
            </TabsContent>

            {/* 3. 配色与渐变 */}
            <TabsContent value="colors" className="mt-3.5 space-y-4">
              <div className="space-y-2">
                <Label className="text-xs text-muted-foreground">前景渐变方向</Label>
                <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
                  {GRADIENT_OPTIONS.map((opt) => (
                    <Button
                      key={opt.value}
                      type="button"
                      size="sm"
                      variant={style.gradientDirection === opt.value ? 'default' : 'outline'}
                      onClick={() => patchStyle({ gradientDirection: opt.value })}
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
                  onChange={(hex) => patchStyle({ fgColor: hex })}
                />
                {style.gradientDirection !== 'none' ? (
                  <ColorPicker
                    size="sm"
                    label="渐变终点色"
                    value={style.fgColorEnd}
                    onChange={(hex) => patchStyle({ fgColorEnd: hex })}
                  />
                ) : (
                  <ColorPicker
                    size="sm"
                    label="背景底色"
                    value={style.bgColor}
                    disabled={style.isTransparentBg}
                    onChange={(hex) => patchStyle({ bgColor: hex })}
                  />
                )}
              </div>

              {style.gradientDirection !== 'none' && (
                <ColorPicker
                  size="sm"
                  label="背景底色"
                  value={style.bgColor}
                  disabled={style.isTransparentBg}
                  onChange={(hex) => patchStyle({ bgColor: hex })}
                />
              )}

              <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2">
                <div className="flex items-center justify-between rounded-lg border border-border/70 bg-muted/30 px-3 py-2">
                  <span className="text-xs text-foreground">透明背景（适合贴图）</span>
                  <Switch
                    size="sm"
                    checked={style.isTransparentBg}
                    onCheckedChange={(checked) => patchStyle({ isTransparentBg: checked })}
                  />
                </div>
                <div className="flex items-center justify-between rounded-lg border border-border/70 bg-muted/30 px-3 py-2">
                  <span className="text-xs text-foreground">码眼独立配色</span>
                  <Switch
                    size="sm"
                    checked={style.isCustomEyeColor}
                    onCheckedChange={(checked) => patchStyle({ isCustomEyeColor: checked })}
                  />
                </div>
              </div>

              {style.isCustomEyeColor && (
                <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                  <ColorPicker
                    size="sm"
                    label="码眼外框色"
                    value={style.eyeOuterColor}
                    onChange={(hex) => patchStyle({ eyeOuterColor: hex })}
                  />
                  <ColorPicker
                    size="sm"
                    label="码眼中心色"
                    value={style.eyeInnerColor}
                    onChange={(hex) => patchStyle({ eyeInnerColor: hex })}
                  />
                </div>
              )}
            </TabsContent>

            {/* 4. Logo 嵌入 */}
            <TabsContent value="logo" className="mt-3.5 space-y-4">
              <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
                {LOGO_OPTIONS.map((opt) => (
                  <Button
                    key={opt.value}
                    type="button"
                    size="sm"
                    variant={style.logoType === opt.value ? 'default' : 'outline'}
                    onClick={() => patchStyle({ logoType: opt.value })}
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
                    粘贴剪贴板图片
                  </Button>
                  {style.customLogoDataUrl !== '' && (
                    <Button
                      type="button"
                      size="sm"
                      variant="ghost"
                      onClick={() => patchStyle({ logoType: 'none', customLogoDataUrl: '' })}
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
                        patchStyle({ logoScale: defaultTo(val[0], 20) / 100 })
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
                        patchStyle({ logoRadius: defaultTo(val[0], 12) })
                      }
                    />
                  </div>
                </div>
              )}

              {hasLogoActive && (
                <p className="text-xs text-muted-foreground">
                  已开启 Logo 居中安全挖空，并自动保证 H 级（30%）容错率以防扫码失败。
                </p>
              )}
            </TabsContent>

            {/* 5. 外框与标语 */}
            <TabsContent value="frame" className="mt-3.5 space-y-4">
              <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
                {FRAME_OPTIONS.map((opt) => (
                  <Button
                    key={opt.value}
                    type="button"
                    size="sm"
                    variant={style.frameStyle === opt.value ? 'default' : 'outline'}
                    onClick={() => patchStyle({ frameStyle: opt.value })}
                    className="text-xs"
                  >
                    {opt.label}
                  </Button>
                ))}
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
                          onChange={(e) => patchStyle({ frameTitle: e.target.value })}
                          placeholder="例如 ExPubGo"
                        />
                      </div>
                    )}
                    <div className="space-y-1.5">
                      <Label htmlFor="qr-frame-sub" className="text-xs">底部引导标语</Label>
                      <Input
                        id="qr-frame-sub"
                        value={style.frameSubtitle}
                        onChange={(e) => patchStyle({ frameSubtitle: e.target.value })}
                        placeholder="微信扫一扫"
                      />
                    </div>
                  </div>
                  <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                    <ColorPicker
                      size="sm"
                      label="外框底色"
                      value={style.frameBgColor}
                      onChange={(hex) => patchStyle({ frameBgColor: hex })}
                    />
                    <ColorPicker
                      size="sm"
                      label="标语文字色"
                      value={style.frameTextColor}
                      onChange={(hex) => patchStyle({ frameTextColor: hex })}
                    />
                  </div>
                </div>
              )}
            </TabsContent>

            {/* 6. 容错与规格 */}
            <TabsContent value="spec" className="mt-3.5 space-y-4">
              <div className="space-y-2">
                <Label className="text-xs text-muted-foreground">纠错等级（越高越抗遮挡与污损）</Label>
                <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
                  {ERROR_LEVEL_OPTIONS.map((opt) => (
                    <Button
                      key={opt.value}
                      type="button"
                      size="sm"
                      variant={style.errorLevel === opt.value ? 'default' : 'outline'}
                      onClick={() => patchStyle({ errorLevel: opt.value })}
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
                  onValueChange={(val) => patchStyle({ margin: defaultTo(val[0], 3) })}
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
                      onClick={() => patchStyle({ exportSize: px })}
                      className="font-mono text-xs"
                    >
                      {px}px
                    </Button>
                  ))}
                </div>
              </div>
            </TabsContent>
          </Tabs>
        </section>
      </div>

      {/* 右列：吸顶高清预览与导出 */}
      <aside className="space-y-4 lg:sticky lg:top-20">
        <section className="rounded-xl border border-border bg-card p-4 shadow-xs/5">
          <div className="flex items-center justify-between gap-2">
            <span className="text-sm font-semibold text-foreground">实时预览</span>
            {isNotNil(rendered.result) && (
              <div className="flex items-center gap-1.5">
                <Badge variant="secondary" size="sm" className="font-mono text-[10.5px]">
                  V{rendered.result.version} · {rendered.result.moduleCount}×
                  {rendered.result.moduleCount}
                </Badge>
                <Badge variant="secondary" size="sm" className="font-mono text-[10.5px]">
                  {effectiveErrorLevel}
                </Badge>
              </div>
            )}
          </div>

          {/* 二维码画布舞台 */}
          <div className="relative mt-3 flex min-h-[268px] items-center justify-center overflow-hidden rounded-xl border border-border/70 bg-muted/35 p-4">
            {style.isTransparentBg && (
              <ColorCheckerboard className="pointer-events-none absolute inset-0 rounded-none opacity-60" />
            )}
            {isNotNil(rendered.error) ? (
              <Alert variant="error" className="relative z-10 w-full">
                <AlertTitle>无法生成二维码</AlertTitle>
                <AlertDescription>{rendered.error}</AlertDescription>
              </Alert>
            ) : isNotNil(rendered.result) ? (
              <div
                className="relative z-10 w-full max-w-[260px] drop-shadow-xs [&>svg]:block [&>svg]:h-auto [&>svg]:w-full"
                dangerouslySetInnerHTML={{ __html: rendered.result.svg }}
              />
            ) : (
              <p className="relative z-10 text-xs text-muted-foreground">
                在左侧输入内容后实时生成二维码
              </p>
            )}
          </div>

          {/* 导出操作按钮组 */}
          <div className="mt-3.5 grid grid-cols-2 gap-2">
            <Button
              type="button"
              size="sm"
              disabled={isNil(rendered.result) || isExporting}
              onClick={() => void handleDownloadPng()}
            >
              <Download className="size-3.5" />
              下载 PNG
            </Button>
            <Button
              type="button"
              size="sm"
              variant="outline"
              disabled={isNil(rendered.result) || isExporting}
              onClick={() => void handleCopyPng()}
            >
              {isCopiedPng ? (
                <Check className="size-3.5 text-success-foreground" />
              ) : (
                <Copy className="size-3.5" />
              )}
              {isCopiedPng ? '已复制图片' : '复制图片'}
            </Button>
            <Button
              type="button"
              size="sm"
              variant="outline"
              disabled={isNil(rendered.result)}
              onClick={() => void handleDownloadSvg()}
            >
              <Download className="size-3.5" />
              下载 SVG
            </Button>
            <Button
              type="button"
              size="sm"
              variant="outline"
              disabled={isNil(rendered.result)}
              onClick={() => void handleCopySvgCode()}
            >
              {isCopiedSvg ? (
                <Check className="size-3.5 text-success-foreground" />
              ) : (
                <Code2 className="size-3.5" />
              )}
              {isCopiedSvg ? '已复制代码' : '复制 SVG'}
            </Button>
          </div>

          <Separator className="my-3" />

          {/* 扫码可读性自检 */}
          <div className="flex items-center justify-between gap-2">
            <span className="text-xs text-muted-foreground">
              {scanCheckState === 'pass'
                ? '可读性自检通过'
                : scanCheckState === 'fail'
                  ? '对比度偏低或遮挡过大'
                  : '一键检测当前样式是否易扫'}
            </span>
            <Button
              type="button"
              size="xs"
              variant={scanCheckState === 'pass' ? 'secondary' : 'outline'}
              disabled={isNil(rendered.result) || scanCheckState === 'checking'}
              onClick={() => void handleSelfScanCheck()}
              className={cn(
                scanCheckState === 'pass' && 'text-success-foreground',
                scanCheckState === 'fail' && 'text-warning-foreground',
              )}
            >
              <ScanSearch className="size-3" />
              {scanCheckState === 'checking'
                ? '检测中…'
                : scanCheckState === 'pass'
                  ? '可稳定识别'
                  : '自检可扫性'}
            </Button>
          </div>
        </section>

        {/* 最近记录 */}
        {history.length > 0 && (
          <section className="rounded-xl border border-border bg-card p-3.5 shadow-xs/5">
            <div className="flex items-center justify-between gap-2">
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
            <div className="mt-2 max-h-52 space-y-1 overflow-y-auto">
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
