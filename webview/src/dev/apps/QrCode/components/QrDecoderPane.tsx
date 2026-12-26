/** @jsxImportSource react */
/**
 * 草料风「二维码识别 / 解码」工作台（coss Frame 体系，全宽度响应式）：
 * - 支持全页 Command+V / Ctrl+V 直接粘贴截图、单/多图拖放与批量选择解码；
 * - 支持粘贴图片网址（URL）拉取解码（桌面端自动走免跨域原生 HTTP 通道）；
 * - 支持摄像头实时扫码（自动释放摄像头，识别即自动归档到结果列表）；
 * - 自动结构化解析网址 / Wi-Fi / 电子名片 / 邮箱 / 电话短信，一键复制全部或带入美化重生成。
 */
import { useEffect, useRef, useState } from 'react'
import {
  AlertCircle,
  Camera,
  CameraOff,
  Check,
  ClipboardPaste,
  Copy,
  Download,
  ExternalLink,
  ImageUp,
  Link2,
  Loader2,
  ScanLine,
  Sparkles,
  Trash2,
} from 'lucide-react'
import { defaultTo } from 'es-toolkit/compat'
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
import { Frame, FrameHeader, FramePanel, FrameTitle } from '@shadcn/components/ui/frame.tsx'
import {
  InputGroup,
  InputGroupAddon,
  InputGroupButton,
  InputGroupInput,
} from '@shadcn/components/ui/input-group.tsx'
import { toast } from '@shadcn/lib/toast'
import { cn } from '@shadcn/lib/utils'
import { saveFileDesktop } from '@dev/desktop'
import { decodeQrFromCanvas, type I_QrDecodeOutput } from '../utils/qrDecoder'
import { parseQrContent } from '../utils/payload'

export interface I_QrDecodeRecord {
  id: string
  label: string
  output: I_QrDecodeOutput | null
  error: string | null
}

export interface I_QrDecoderPaneProps {
  isDecoding: boolean
  records: I_QrDecodeRecord[]
  activeRecordId: string | null
  onSelectRecord: (id: string) => void
  onDecodeFiles: (files: Array<{ blob: Blob; label: string }>) => void
  onDecodeImageUrl: (url: string) => Promise<void>
  onCameraDecoded: (output: I_QrDecodeOutput, label: string) => void
  onPasteFromClipboardButton: () => void
  onClearResults: () => void
  onRebeautify: (rawContent: string) => void
}

function downloadTextBrowser(text: string, fileName: string): void {
  const blob = new Blob([text], { type: 'text/plain;charset=utf-8' })
  const url = URL.createObjectURL(blob)
  const link = document.createElement('a')
  link.href = url
  link.download = fileName
  link.click()
  window.setTimeout(() => URL.revokeObjectURL(url), 1000)
}

export function QrDecoderPane({
  isDecoding,
  records,
  activeRecordId,
  onSelectRecord,
  onDecodeFiles,
  onDecodeImageUrl,
  onCameraDecoded,
  onPasteFromClipboardButton,
  onClearResults,
  onRebeautify,
}: I_QrDecoderPaneProps) {
  const fileInputRef = useRef<HTMLInputElement>(null)
  const videoRef = useRef<HTMLVideoElement>(null)
  const streamRef = useRef<MediaStream | null>(null)
  const lastCamRawRef = useRef('')

  const [isDragging, setIsDragging] = useState(false)
  const [copiedKey, setCopiedKey] = useState<string | null>(null)
  const [imageUrlInput, setImageUrlInput] = useState('')
  const [isUrlLoading, setIsUrlLoading] = useState(false)
  const [isCameraActive, setIsCameraActive] = useState(false)
  const [cameraError, setCameraError] = useState<string | null>(null)

  const activeRecord = defaultTo(
    records.find((r) => r.id === activeRecordId),
    records.length > 0 ? records[0] : null,
  )
  const decodeOutput = isNotNil(activeRecord) ? activeRecord.output : null
  const decodeError = isNotNil(activeRecord) ? activeRecord.error : null
  const sourceLabel = isNotNil(activeRecord) ? activeRecord.label : ''

  const allDecodedRawLines = records.flatMap((rec) =>
    isNotNil(rec.output) ? rec.output.items.map((item) => item.raw) : [],
  )

  const stopCamera = () => {
    if (isNotNil(streamRef.current)) {
      for (const track of streamRef.current.getTracks()) {
        track.stop()
      }
      streamRef.current = null
    }
    setIsCameraActive(false)
  }

  useEffect(() => {
    return () => {
      if (isNotNil(streamRef.current)) {
        for (const track of streamRef.current.getTracks()) {
          track.stop()
        }
        streamRef.current = null
      }
    }
  }, [])

  // 摄像头逐帧扫描循环（240ms 间隔，避免高 CPU 占用）
  useEffect(() => {
    if (!isCameraActive) return
    let isCancelled = false
    let timerId: number | null = null
    const offscreen = document.createElement('canvas')

    const scanTick = async () => {
      if (isCancelled) return
      const video = videoRef.current
      if (
        isNotNil(video) &&
        video.readyState >= 2 &&
        video.videoWidth > 0 &&
        video.videoHeight > 0
      ) {
        offscreen.width = video.videoWidth
        offscreen.height = video.videoHeight
        const ctx = offscreen.getContext('2d')
        if (isNotNil(ctx)) {
          ctx.drawImage(video, 0, 0, offscreen.width, offscreen.height)
          try {
            const output = await decodeQrFromCanvas(offscreen)
            if (!isCancelled && output.items.length > 0) {
              const firstRaw = output.items[0].raw
              if (firstRaw !== lastCamRawRef.current) {
                lastCamRawRef.current = firstRaw
                onCameraDecoded(output, `摄像头扫码 ${new Date().toLocaleTimeString()}`)
              }
            }
          } catch {
            // 单帧解码失败忽略，继续下一帧
          }
        }
      }
      if (!isCancelled) {
        timerId = window.setTimeout(() => void scanTick(), 240)
      }
    }

    timerId = window.setTimeout(() => void scanTick(), 300)
    return () => {
      isCancelled = true
      if (isNotNil(timerId)) window.clearTimeout(timerId)
    }
  }, [isCameraActive, onCameraDecoded])

  const handleToggleCamera = async () => {
    if (isCameraActive) {
      stopCamera()
      return
    }
    setCameraError(null)
    lastCamRawRef.current = ''
    if (isNil(navigator.mediaDevices?.getUserMedia)) {
      setCameraError('当前运行环境不支持调用摄像头，请使用粘贴截图或选图解码。')
      return
    }
    try {
      const stream = await navigator.mediaDevices.getUserMedia({
        video: { facingMode: 'environment' },
        audio: false,
      })
      streamRef.current = stream
      setIsCameraActive(true)
      window.setTimeout(() => {
        if (isNotNil(videoRef.current)) {
          videoRef.current.srcObject = stream
          void videoRef.current.play().catch(() => {})
        }
      }, 60)
    } catch {
      setCameraError('未能获得摄像头权限或设备无可用摄像头。')
    }
  }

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

  const handleExportAllTxt = async () => {
    if (allDecodedRawLines.length === 0) return
    const text = allDecodedRawLines.join('\n')
    const fileName = `expub-qr-decoded-${allDecodedRawLines.length}.txt`
    const bytes = new TextEncoder().encode(text)
    const desktopPath = await saveFileDesktop({ fileName, data: bytes })
    if (isNil(desktopPath)) {
      downloadTextBrowser(text, fileName)
      toast.success(`已导出 ${allDecodedRawLines.length} 条解码结果`)
    } else if (desktopPath !== '') {
      toast.success('已保存解码结果文本')
    }
  }

  const handleDrop = (event: React.DragEvent<HTMLDivElement>) => {
    event.preventDefault()
    setIsDragging(false)
    const imageFiles = Array.from(event.dataTransfer.files).filter((item) =>
      item.type.startsWith('image/'),
    )
    if (imageFiles.length === 0) {
      toast.warning('请拖入图片文件（PNG / JPG / WebP / GIF）')
      return
    }
    onDecodeFiles(imageFiles.map((file) => ({ blob: file, label: file.name })))
  }

  const handleSubmitUrl = async () => {
    const trimmed = imageUrlInput.trim()
    if (trimmed === '') return
    setIsUrlLoading(true)
    try {
      await onDecodeImageUrl(trimmed)
      setImageUrlInput('')
    } finally {
      setIsUrlLoading(false)
    }
  }

  return (
    <div className="grid min-w-0 grid-cols-1 items-start gap-4 md:grid-cols-2 lg:gap-5">
      {/* 左列：粘贴 / 批量拖放选图 / 网址解码 / 摄像头实时扫码 */}
      <Frame className="min-w-0">
        <FrameHeader className="px-3.5 py-2">
          <div className="flex min-w-0 items-center gap-2">
            <FrameTitle>二维码图片</FrameTitle>
            <Badge variant="secondary" size="sm" className="shrink-0 font-mono text-[10.5px]">
              ⌘V / 批量多图
            </Badge>
          </div>
          <div className="flex shrink-0 items-center gap-1">
            <Button
              type="button"
              size="xs"
              variant={isCameraActive ? 'default' : 'ghost'}
              onClick={() => void handleToggleCamera()}
              className={cn(!isCameraActive && 'text-muted-foreground hover:text-foreground')}
            >
              {isCameraActive ? (
                <>
                  <CameraOff className="size-3" />
                  停止扫码
                </>
              ) : (
                <>
                  <Camera className="size-3" />
                  摄像头
                </>
              )}
            </Button>
            {records.length > 0 && (
              <Button
                type="button"
                size="xs"
                variant="ghost"
                onClick={onClearResults}
                className="text-muted-foreground hover:text-foreground"
              >
                <Trash2 className="size-3" />
                清空
              </Button>
            )}
          </div>
        </FrameHeader>

        <input
          ref={fileInputRef}
          type="file"
          accept="image/*"
          multiple
          className="hidden"
          onChange={(e) => {
            const list = Array.from(defaultTo(e.target.files, []))
            if (list.length > 0) {
              onDecodeFiles(list.map((file) => ({ blob: file, label: file.name })))
            }
            e.target.value = ''
          }}
        />

        <FramePanel className="space-y-3 p-3.5 sm:p-4">
          {isNotNil(cameraError) && (
            <Alert variant="warning">
              <AlertCircle />
              <AlertTitle>摄像头不可用</AlertTitle>
              <AlertDescription className="col-span-full [svg~&]:col-start-1">
                {cameraError}
              </AlertDescription>
            </Alert>
          )}

          {isCameraActive ? (
            <div className="space-y-2.5">
              <div className="relative overflow-hidden rounded-xl border border-border bg-black">
                <video
                  ref={videoRef}
                  playsInline
                  muted
                  className="block aspect-video w-full object-cover"
                />
                <div className="pointer-events-none absolute inset-0 flex items-center justify-center">
                  <div className="size-44 rounded-2xl border-2 border-emerald-400/90 shadow-[0_0_0_9999px_rgba(0,0,0,0.32)]" />
                </div>
              </div>
              <p className="text-center text-xs text-muted-foreground">
                将二维码对准取景框，识别成功后自动归档到右侧结果列表（支持连续扫多个码）
              </p>
            </div>
          ) : (
            <div
              onDragOver={(e) => {
                e.preventDefault()
                setIsDragging(true)
              }}
              onDragLeave={() => setIsDragging(false)}
              onDrop={handleDrop}
              className={cn(
                'flex min-h-[248px] flex-col items-center justify-center rounded-xl border border-dashed p-4 text-center transition-colors sm:min-h-[280px] sm:p-5',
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
                  <div className="relative mx-auto flex max-h-[300px] w-full items-center justify-center overflow-hidden rounded-lg border border-border/80 bg-background/80 p-2">
                    <div className="relative inline-block max-h-[280px] max-w-full">
                      <img
                        src={decodeOutput.previewDataUrl}
                        alt="待识别二维码"
                        className="block max-h-[280px] max-w-full rounded object-contain"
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
                    <span className="min-w-0 truncate font-mono text-[11px]">
                      {sourceLabel} · {decodeOutput.imageWidth}×{decodeOutput.imageHeight}
                    </span>
                    <div className="flex shrink-0 items-center gap-1.5">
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
                        选图/批量
                      </Button>
                    </div>
                  </div>
                </div>
              ) : (
                <div className="flex flex-col items-center py-3">
                  <div className="flex size-12 items-center justify-center rounded-2xl border border-border bg-card text-primary shadow-xs">
                    <ScanLine className="size-6" />
                  </div>
                  <p className="mt-3.5 text-sm font-semibold text-foreground">
                    按{' '}
                    <kbd className="rounded-md border border-border bg-card px-1.5 py-0.5 font-mono text-xs shadow-2xs">
                      ⌘V
                    </kbd>{' '}
                    粘贴截图，或拖入多张图片
                  </p>
                  <p className="mt-1.5 max-w-xs text-xs leading-relaxed text-balance text-muted-foreground">
                    全本地离线解码，支持批量多图、全屏截图、反白码与单图多码定位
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
                      选择本地图片（可多选）
                    </Button>
                  </div>
                </div>
              )}
            </div>
          )}

          {/* 多图批量切换缩略带 */}
          {records.length > 1 && (
            <div className="space-y-1.5">
              <div className="flex items-center justify-between text-[11px] text-muted-foreground">
                <span>已解码图片队列（{records.length} 张）</span>
                <span>点击缩略图切换定位框</span>
              </div>
              <div className="flex flex-wrap gap-1.5">
                {records.map((rec, idx) => {
                  const isCurrent = isNotNil(activeRecord) && rec.id === activeRecord.id
                  const count = isNotNil(rec.output) ? rec.output.items.length : 0
                  return (
                    <button
                      key={rec.id}
                      type="button"
                      onClick={() => onSelectRecord(rec.id)}
                      className={cn(
                        'inline-flex h-8 max-w-[160px] cursor-pointer items-center gap-1.5 rounded-lg border px-2 text-[11px] transition-colors',
                        isCurrent
                          ? 'border-primary bg-primary/8 font-medium text-foreground'
                          : 'border-border/75 bg-muted/20 text-muted-foreground hover:bg-muted/45 hover:text-foreground',
                      )}
                    >
                      <span className="font-mono">#{idx + 1}</span>
                      <span className="truncate">{rec.label}</span>
                      <Badge
                        variant="secondary"
                        size="sm"
                        className={cn(
                          'shrink-0 px-1 text-[10px]',
                          count > 0 ? 'bg-success/15 text-success-foreground' : 'text-warning-foreground',
                        )}
                      >
                        {count}
                      </Badge>
                    </button>
                  )
                })}
              </div>
            </div>
          )}

          {/* 图片网址（URL）直接拉取解码 */}
          <div className="space-y-1.5 border-t border-border/70 pt-3">
            <InputGroup size="sm">
              <InputGroupAddon align="inline-start">
                <Link2 className="size-3.5" />
              </InputGroupAddon>
              <InputGroupInput
                value={imageUrlInput}
                onChange={(e) => setImageUrlInput(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === 'Enter') void handleSubmitUrl()
                }}
                placeholder="或粘贴二维码图片网址（https://...）解码"
                spellCheck={false}
                className="font-mono text-xs"
              />
              <InputGroupAddon align="inline-end">
                <InputGroupButton
                  variant="secondary"
                  disabled={imageUrlInput.trim() === '' || isUrlLoading}
                  onClick={() => void handleSubmitUrl()}
                >
                  {isUrlLoading ? '拉取中…' : '解码'}
                </InputGroupButton>
              </InputGroupAddon>
            </InputGroup>
          </div>
        </FramePanel>
      </Frame>

      {/* 右列：识别结果（单图详情 + 批量一键复制/导出） */}
      <Frame className="min-w-0">
        <FrameHeader className="px-3.5 py-2">
          <div className="flex min-w-0 items-center gap-2">
            <FrameTitle>识别结果</FrameTitle>
            {allDecodedRawLines.length > 0 && (
              <Badge variant="secondary" size="sm" className="bg-success/15 text-success-foreground">
                共 {allDecodedRawLines.length} 枚
              </Badge>
            )}
          </div>
          {allDecodedRawLines.length > 1 && (
            <div className="flex shrink-0 items-center gap-1">
              <Button
                type="button"
                size="xs"
                variant="ghost"
                onClick={() =>
                  void copyValue('all-batch', allDecodedRawLines.join('\n'), '全部识别结果')
                }
                className="text-muted-foreground hover:text-foreground"
              >
                {copiedKey === 'all-batch' ? (
                  <Check className="size-3 text-success-foreground" />
                ) : (
                  <Copy className="size-3" />
                )}
                复制全部
              </Button>
              <Button
                type="button"
                size="xs"
                variant="ghost"
                onClick={() => void handleExportAllTxt()}
                className="text-muted-foreground hover:text-foreground"
              >
                <Download className="size-3" />
                导出 TXT
              </Button>
            </div>
          )}
        </FrameHeader>

        <FramePanel className="space-y-3 p-3.5 sm:p-4">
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
                            <span className="w-20 shrink-0 text-muted-foreground sm:w-24">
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
            <Empty className="min-h-[260px] border-solid bg-muted/15 py-10 sm:min-h-[300px]">
              <EmptyIcon>
                <ScanLine className="size-5" />
              </EmptyIcon>
              <EmptyHeader>
                <EmptyTitle>等待粘贴、拖入图片或摄像头扫码</EmptyTitle>
                <EmptyDescription>
                  截屏后直接按 ⌘V 即可解码，支持一次拖入多张图批量解析或粘贴图片网址
                </EmptyDescription>
              </EmptyHeader>
            </Empty>
          )}
        </FramePanel>
      </Frame>
    </div>
  )
}
