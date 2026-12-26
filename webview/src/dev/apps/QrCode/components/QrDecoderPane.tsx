/** @jsxImportSource react */
/**
 * 草料风「二维码识别 / 解码」工作台：
 * - 跟随 SuiteKit 8 套主题主色（原图定位角点框保持高对比翠绿）；
 * - 支持全页 Command+V / Ctrl+V 直接粘贴截图、拖放、选图与原生剪贴板读图；
 * - 自动解析网址 / Wi-Fi / 电子名片 / 邮箱 / 电话短信，一键带入美化重生成。
 */
import { useRef, useState } from 'react'
import {
  AlertCircle,
  Check,
  ClipboardPaste,
  Copy,
  ExternalLink,
  ImageUp,
  Loader2,
  ScanLine,
  Sparkles,
  Trash2,
} from 'lucide-react'
import { isNil, isNotNil } from 'es-toolkit/predicate'
import { Alert, AlertDescription, AlertTitle } from '@shadcn/components/ui/alert.tsx'
import { Badge } from '@shadcn/components/ui/badge.tsx'
import { Button } from '@shadcn/components/ui/button.tsx'
import {
  Empty,
  EmptyDescription,
  EmptyHeader,
  EmptyIcon,
  EmptyTitle,
} from '@shadcn/components/ui/empty.tsx'
import { toast } from '@shadcn/lib/toast'
import { cn } from '@shadcn/lib/utils'
import type { I_QrDecodeOutput } from '../utils/qrDecoder'
import { parseQrContent } from '../utils/payload'

export interface I_QrDecoderPaneProps {
  isDecoding: boolean
  decodeOutput: I_QrDecodeOutput | null
  decodeError: string | null
  sourceLabel: string
  onDecodeFile: (file: Blob, label: string) => void
  onPasteFromClipboardButton: () => void
  onClearResult: () => void
  onRebeautify: (rawContent: string) => void
}

export function QrDecoderPane({
  isDecoding,
  decodeOutput,
  decodeError,
  sourceLabel,
  onDecodeFile,
  onPasteFromClipboardButton,
  onClearResult,
  onRebeautify,
}: I_QrDecoderPaneProps) {
  const fileInputRef = useRef<HTMLInputElement>(null)
  const [isDragging, setIsDragging] = useState(false)
  const [copiedKey, setCopiedKey] = useState<string | null>(null)

  const copyValue = async (key: string, text: string, label: string) => {
    try {
      await navigator.clipboard.writeText(text)
      setCopiedKey(key)
      toast.success(`已复制${label}`)
      window.setTimeout(() => {
        setCopiedKey((prev) => (prev === key ? null : prev))
      }, 1500)
    } catch {
      toast.error('复制失败')
    }
  }

  const handleDrop = (event: React.DragEvent<HTMLDivElement>) => {
    event.preventDefault()
    setIsDragging(false)
    const file = Array.from(event.dataTransfer.files).find((item) =>
      item.type.startsWith('image/'),
    )
    if (isNil(file)) {
      toast.warning('请拖入图片文件（PNG / JPG / WebP / GIF）')
      return
    }
    onDecodeFile(file, file.name)
  }

  return (
    <div className="grid grid-cols-1 items-start gap-5 lg:grid-cols-2">
      {/* 左列：粘贴 / 拖放 / 选图 + 定位框高亮 */}
      <section className="overflow-hidden rounded-2xl border border-border bg-card shadow-xs/5">
        <div className="flex items-center justify-between gap-2 border-b border-border/80 px-4 py-3 sm:px-5">
          <div className="flex items-center gap-2">
            <h2 className="text-sm font-semibold text-foreground">二维码图片</h2>
            <Badge variant="secondary" size="sm" className="font-mono text-[10.5px]">
              ⌘V / Ctrl+V
            </Badge>
          </div>
          {isNotNil(decodeOutput) && (
            <Button
              type="button"
              size="xs"
              variant="ghost"
              onClick={onClearResult}
              className="text-muted-foreground hover:text-foreground"
            >
              <Trash2 className="size-3" />
              清空
            </Button>
          )}
        </div>

        <input
          ref={fileInputRef}
          type="file"
          accept="image/*"
          className="hidden"
          onChange={(e) => {
            const file = e.target.files?.[0]
            if (isNotNil(file)) onDecodeFile(file, file.name)
            e.target.value = ''
          }}
        />

        <div className="p-4 sm:p-5">
          <div
            onDragOver={(e) => {
              e.preventDefault()
              setIsDragging(true)
            }}
            onDragLeave={() => setIsDragging(false)}
            onDrop={handleDrop}
            className={cn(
              'flex min-h-[300px] flex-col items-center justify-center rounded-xl border border-dashed p-5 text-center transition-colors',
              isDragging
                ? 'border-primary bg-primary/6'
                : 'border-border bg-muted/25 hover:border-primary/40',
            )}
          >
            {isDecoding ? (
              <div className="flex flex-col items-center gap-2.5 py-8">
                <Loader2 className="size-8 animate-spin text-primary" />
                <p className="text-sm font-medium text-foreground">正在识别二维码…</p>
              </div>
            ) : isNotNil(decodeOutput) ? (
              <div className="w-full space-y-3">
                <div className="relative mx-auto flex max-h-[340px] w-full items-center justify-center overflow-hidden rounded-lg border border-border/80 bg-background/80 p-2">
                  <div className="relative inline-block max-h-[320px] max-w-full">
                    <img
                      src={decodeOutput.previewDataUrl}
                      alt="待识别二维码"
                      className="block max-h-[320px] max-w-full rounded object-contain"
                    />
                    <svg
                      viewBox={`0 0 ${decodeOutput.imageWidth} ${decodeOutput.imageHeight}`}
                      className="pointer-events-none absolute inset-0 h-full w-full"
                      preserveAspectRatio="none"
                    >
                      {decodeOutput.items.map((item, idx) => {
                        if (isNil(item.corners)) return null
                        const pts = item.corners.map((p) => `${p.x},${p.y}`).join(' ')
                        const strokeW = Math.max(
                          3,
                          Math.round(
                            Math.max(decodeOutput.imageWidth, decodeOutput.imageHeight) * 0.008,
                          ),
                        )
                        return (
                          <polygon
                            key={`${item.raw}-${idx}`}
                            points={pts}
                            fill="#07C160"
                            fillOpacity="0.16"
                            stroke="#07C160"
                            strokeWidth={strokeW}
                            strokeLinejoin="round"
                          />
                        )
                      })}
                    </svg>
                  </div>
                </div>

                <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-muted-foreground">
                  <span className="truncate font-mono text-[11px]">
                    {sourceLabel} · {decodeOutput.imageWidth}×{decodeOutput.imageHeight}
                  </span>
                  <div className="flex items-center gap-1.5">
                    <Button
                      type="button"
                      size="xs"
                      variant="outline"
                      onClick={onPasteFromClipboardButton}
                    >
                      <ClipboardPaste className="size-3" />
                      粘贴新图
                    </Button>
                    <Button
                      type="button"
                      size="xs"
                      variant="outline"
                      onClick={() => fileInputRef.current?.click()}
                    >
                      <ImageUp className="size-3" />
                      换一张
                    </Button>
                  </div>
                </div>
              </div>
            ) : (
              <div className="flex flex-col items-center py-4">
                <div className="flex size-12 items-center justify-center rounded-2xl border border-border bg-card text-primary shadow-xs">
                  <ScanLine className="size-6" />
                </div>
                <p className="mt-3.5 text-sm font-semibold text-foreground">
                  按{' '}
                  <kbd className="rounded-md border border-border bg-card px-1.5 py-0.5 font-mono text-xs shadow-2xs">
                    ⌘V
                  </kbd>{' '}
                  粘贴截图，或拖入图片
                </p>
                <p className="mt-1.5 max-w-sm text-xs leading-relaxed text-muted-foreground">
                  全本地离线解码，支持全屏截图、反白码与单图多码定位
                </p>
                <div className="mt-4 flex flex-wrap items-center justify-center gap-2">
                  <Button type="button" size="sm" onClick={onPasteFromClipboardButton}>
                    <ClipboardPaste className="size-3.5" />
                    粘贴剪贴板图片
                  </Button>
                  <Button
                    type="button"
                    size="sm"
                    variant="outline"
                    onClick={() => fileInputRef.current?.click()}
                  >
                    <ImageUp className="size-3.5" />
                    选择本地图片
                  </Button>
                </div>
              </div>
            )}
          </div>
        </div>
      </section>

      {/* 右列：识别结果 */}
      <section className="overflow-hidden rounded-2xl border border-border bg-card shadow-xs/5">
        <div className="flex items-center justify-between gap-2 border-b border-border/80 px-4 py-3 sm:px-5">
          <h2 className="text-sm font-semibold text-foreground">识别结果</h2>
          {isNotNil(decodeOutput) && decodeOutput.items.length > 0 && (
            <Badge variant="secondary" size="sm" className="bg-success/15 text-success-foreground">
              {decodeOutput.items.length} 个二维码
            </Badge>
          )}
        </div>

        <div className="space-y-3 p-4 sm:p-5">
          {isNotNil(decodeError) ? (
            <Alert variant="warning" className="shadow-xs/5">
              <AlertCircle />
              <AlertTitle>未能识别到二维码</AlertTitle>
              <AlertDescription className="col-span-full [svg~&]:col-start-1">
                <p>{decodeError}</p>
                <p className="text-[11px] text-muted-foreground">
                  请确认三个定位角完整且画面清晰；若截图范围过大，可框选二维码局部后再按 ⌘V 粘贴。
                </p>
              </AlertDescription>
            </Alert>
          ) : isNotNil(decodeOutput) && decodeOutput.items.length > 0 ? (
            decodeOutput.items.map((item, idx) => {
              const parsed = parseQrContent(item.raw)
              const rawKey = `raw-${idx}`
              return (
                <div
                  key={`${item.raw}-${idx}`}
                  className="space-y-3 rounded-xl border border-border/80 bg-muted/20 p-3.5"
                >
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div className="flex items-center gap-2">
                      <Badge variant="secondary" size="sm">
                        {parsed.kindLabel}
                      </Badge>
                      <span className="font-mono text-[11px] text-muted-foreground">
                        {item.engine === 'barcode-detector' ? '原生视觉引擎' : 'jsQR'}
                      </span>
                    </div>
                    {decodeOutput.items.length > 1 && (
                      <span className="font-mono text-[11px] text-muted-foreground">
                        #{idx + 1}
                      </span>
                    )}
                  </div>

                  {parsed.fields.length > 0 && (
                    <div className="divide-y divide-border/60 overflow-hidden rounded-lg border border-border/70 bg-card">
                      {parsed.fields.map((field, fIdx) => {
                        const fieldKey = `${idx}-field-${fIdx}`
                        return (
                          <div key={fieldKey} className="flex items-center gap-2 px-3 py-2 text-xs">
                            <span className="w-24 shrink-0 text-muted-foreground">
                              {field.label}
                            </span>
                            <code className="min-w-0 flex-1 break-all font-mono text-xs text-foreground select-all">
                              {field.value}
                            </code>
                            <Button
                              type="button"
                              size="icon-xs"
                              variant="ghost"
                              onClick={() => void copyValue(fieldKey, field.value, field.label)}
                              aria-label={`复制${field.label}`}
                              className="shrink-0 text-muted-foreground hover:text-foreground"
                            >
                              {copiedKey === fieldKey ? (
                                <Check className="size-3.5 text-success-foreground" />
                              ) : (
                                <Copy className="size-3.5" />
                              )}
                            </Button>
                          </div>
                        )
                      })}
                    </div>
                  )}

                  <pre className="max-h-40 overflow-auto whitespace-pre-wrap break-all rounded-lg border border-border/70 bg-card px-3 py-2 font-mono text-xs leading-relaxed text-foreground select-all">
                    {item.raw}
                  </pre>

                  <div className="flex flex-wrap items-center gap-2">
                    <Button
                      type="button"
                      size="sm"
                      onClick={() => void copyValue(rawKey, item.raw, '二维码内容')}
                    >
                      {copiedKey === rawKey ? (
                        <Check className="size-3.5" />
                      ) : (
                        <Copy className="size-3.5" />
                      )}
                      {copiedKey === rawKey ? '已复制' : '复制结果'}
                    </Button>

                    {isNotNil(parsed.actionUrl) && (
                      <Button
                        size="sm"
                        variant="outline"
                        render={<a href={parsed.actionUrl} target="_blank" rel="noreferrer" />}
                      >
                        <ExternalLink className="size-3.5" />
                        {parsed.actionLabel}
                      </Button>
                    )}

                    <Button
                      type="button"
                      size="sm"
                      variant="outline"
                      onClick={() => onRebeautify(item.raw)}
                    >
                      <Sparkles className="size-3.5" />
                      带入美化重生成
                    </Button>
                  </div>
                </div>
              )
            })
          ) : (
            <Empty className="min-h-[300px] border-solid bg-muted/15 py-10">
              <EmptyIcon>
                <ScanLine className="size-5" />
              </EmptyIcon>
              <EmptyHeader>
                <EmptyTitle>等待粘贴或拖入图片</EmptyTitle>
                <EmptyDescription>
                  截屏后直接按 ⌘V 即可解码，自动拆解网址、Wi-Fi 密码与名片
                </EmptyDescription>
              </EmptyHeader>
            </Empty>
          )}
        </div>
      </section>
    </div>
  )
}
