/** @jsxImportSource react */
/**
 * 二维码生成与识别工作台（草料风格，全本地离线）：
 * - 左 Tab「二维码生成」：6 类内容 + 码点/码眼/渐变/Logo/外框标语 + PNG/SVG 导出 + 自检；
 * - 右 Tab「二维码识别」：全局 Command+V / Ctrl+V 贴图、拖放、选图、原图定位框 + 智能解析 + 带入重生成。
 */
import { useCallback, useEffect, useRef, useState } from 'react'
import { useSearchParams } from 'react-router'
import { QrCode, ScanLine } from 'lucide-react'
import { isNil, isNotNil } from 'es-toolkit/predicate'
import { Badge } from '@shadcn/components/ui/badge.tsx'
import { PageContainer } from '@shadcn/components/ui/page-shell.tsx'
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@shadcn/components/ui/tabs.tsx'
import { toast } from '@shadcn/lib/toast'
import { readClipboardImageDesktop } from '@dev/desktop'
import { QrDecoderPane } from './components/QrDecoderPane'
import { QrGeneratorPane } from './components/QrGeneratorPane'
import { useQrHistoryStore } from './store/useQrHistoryStore'
import {
  DEFAULT_QR_CONTENT,
  DEFAULT_QR_STYLE,
  type I_QrContentState,
  type I_QrHistoryEntry,
  type I_QrStyleConfig,
} from './types'
import { contentStateFromDecodedText, parseQrContent } from './utils/payload'
import {
  decodeQrFromBlob,
  decodeQrFromRgba,
  type I_QrDecodeOutput,
} from './utils/qrDecoder'

function isEditableElement(target: EventTarget | null): boolean {
  if (!(target instanceof HTMLElement)) return false
  const tag = target.tagName.toUpperCase()
  return tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT' || target.isContentEditable
}

export default function QrCodeTool() {
  const [searchParams, setSearchParams] = useSearchParams()
  const activeTab = searchParams.get('tab') === 'decode' ? 'decode' : 'generate'

  const [content, setContent] = useState<I_QrContentState>(DEFAULT_QR_CONTENT)
  const [style, setStyle] = useState<I_QrStyleConfig>(DEFAULT_QR_STYLE)

  const [isDecoding, setIsDecoding] = useState(false)
  const [decodeOutput, setDecodeOutput] = useState<I_QrDecodeOutput | null>(null)
  const [decodeError, setDecodeError] = useState<string | null>(null)
  const [sourceLabel, setSourceLabel] = useState('')

  const lastDomPasteHandledAtRef = useRef(0)
  const { entries: history, record: recordHistory, removeEntry, clearHistory } = useQrHistoryStore()

  const switchTab = useCallback(
    (nextTab: string) => {
      if (nextTab === 'decode') {
        setSearchParams({ tab: 'decode' }, { replace: true })
      } else {
        setSearchParams({}, { replace: true })
      }
    },
    [setSearchParams],
  )

  const applyDecodeOutput = useCallback(
    (output: I_QrDecodeOutput, label: string) => {
      setSourceLabel(label)
      setDecodeOutput(output)
      if (output.items.length === 0) {
        setDecodeError('图片已加载，但未在画面中检测到有效二维码。')
        return
      }
      setDecodeError(null)
      for (const item of output.items) {
        const parsed = parseQrContent(item.raw)
        recordHistory({ mode: 'decode', content: item.raw, kindLabel: parsed.kindLabel })
      }
      toast.success(
        output.items.length > 1
          ? `识别成功，共发现 ${output.items.length} 个二维码`
          : '二维码识别成功',
      )
    },
    [recordHistory],
  )

  const runDecodeBlob = useCallback(
    async (blob: Blob, label: string) => {
      switchTab('decode')
      setIsDecoding(true)
      setDecodeError(null)
      try {
        const output = await decodeQrFromBlob(blob)
        applyDecodeOutput(output, label)
      } catch (err: unknown) {
        setDecodeOutput(null)
        setDecodeError(err instanceof Error ? err.message : '图片解码失败')
      } finally {
        setIsDecoding(false)
      }
    },
    [applyDecodeOutput, switchTab],
  )

  const runDecodeFromClipboardApi = useCallback(
    async (isSilentWhenEmpty: boolean) => {
      // 1. 桌面端优先读系统原生剪贴板图片（解决 macOS WKWebView 截图/图片不进 DOM paste 的问题）
      const desktopImg = await readClipboardImageDesktop()
      if (isNotNil(desktopImg)) {
        switchTab('decode')
        setIsDecoding(true)
        setDecodeError(null)
        try {
          const output = await decodeQrFromRgba(desktopImg)
          applyDecodeOutput(output, '剪贴板图片')
        } catch (err: unknown) {
          setDecodeOutput(null)
          setDecodeError(err instanceof Error ? err.message : '剪贴板图片解码失败')
        } finally {
          setIsDecoding(false)
        }
        return true
      }

      // 2. 浏览器 Clipboard API 兜底
      if (isNotNil(navigator.clipboard?.read)) {
        try {
          const clipboardItems = await navigator.clipboard.read()
          for (const clipItem of clipboardItems) {
            const imgType = clipItem.types.find((t) => t.startsWith('image/'))
            if (isNotNil(imgType)) {
              const blob = await clipItem.getType(imgType)
              await runDecodeBlob(blob, '剪贴板图片')
              return true
            }
          }
        } catch {
          if (!isSilentWhenEmpty) {
            toast.warning('浏览器未授权直接读取剪贴板，请直接按 ⌘V / Ctrl+V 粘贴图片')
          }
          return false
        }
      }

      if (!isSilentWhenEmpty) {
        toast.warning('剪贴板里没有检测到图片，请先截图或复制二维码图片后再粘贴')
      }
      return false
    },
    [applyDecodeOutput, runDecodeBlob, switchTab],
  )

  // 全局 Command+V / Ctrl+V 贴图识别（不干扰输入框里的普通文本粘贴）
  useEffect(() => {
    const handlePaste = (event: ClipboardEvent) => {
      const data = event.clipboardData
      if (isNil(data)) return

      let imageBlob: Blob | null = null
      for (const item of Array.from(data.items)) {
        if (item.type.startsWith('image/')) {
          imageBlob = item.getAsFile()
          if (isNotNil(imageBlob)) break
        }
      }
      if (isNil(imageBlob)) {
        const file = Array.from(data.files).find((f) => f.type.startsWith('image/'))
        if (isNotNil(file)) imageBlob = file
      }

      if (isNotNil(imageBlob)) {
        event.preventDefault()
        lastDomPasteHandledAtRef.current = Date.now()
        void runDecodeBlob(imageBlob, '剪贴板粘贴')
      }
    }

    const handleKeyDown = (event: KeyboardEvent) => {
      if (!(event.metaKey || event.ctrlKey) || event.altKey) return
      if (event.key.toLowerCase() !== 'v') return
      if (isEditableElement(event.target)) return

      // 留 60ms 给原生 DOM paste；若 WKWebView 未把系统图片塞进 clipboardData，则自动走原生剪贴板读图兜底
      window.setTimeout(() => {
        if (Date.now() - lastDomPasteHandledAtRef.current < 150) return
        void runDecodeFromClipboardApi(true)
      }, 60)
    }

    window.addEventListener('paste', handlePaste)
    window.addEventListener('keydown', handleKeyDown)
    return () => {
      window.removeEventListener('paste', handlePaste)
      window.removeEventListener('keydown', handleKeyDown)
    }
  }, [runDecodeBlob, runDecodeFromClipboardApi])

  const handleRebeautify = useCallback(
    (rawContent: string) => {
      setContent((prev) => contentStateFromDecodedText(rawContent, prev))
      switchTab('generate')
      toast.success('已带入识别内容，可继续美化导出')
    },
    [switchTab],
  )

  const handlePickHistory = useCallback(
    (entry: I_QrHistoryEntry) => {
      setContent((prev) => contentStateFromDecodedText(entry.content, prev))
      switchTab('generate')
      toast.success('已回填历史记录')
    },
    [switchTab],
  )

  return (
    <PageContainer
      width="wide"
      className="max-w-[1120px] min-w-0 overflow-x-clip gap-4 px-3.5 pt-3 pb-16 sm:px-6"
    >
      <Tabs value={activeTab} onValueChange={switchTab} className="w-full min-w-0">
        <div className="mx-auto w-full max-w-md">
          <TabsList
            size="default"
            className="grid h-10 w-full grid-cols-2 rounded-xl border border-border/80 bg-muted/75 p-1 shadow-xs/5 [&_[data-slot=tabs-indicator]]:rounded-lg [&_[data-slot=tabs-indicator]]:shadow-xs [&_[data-slot=tabs-indicator]]:ring-1 [&_[data-slot=tabs-indicator]]:ring-border/50"
          >
            <TabsTrigger
              value="generate"
              className="min-w-0 gap-1.5 rounded-lg px-2 text-xs font-medium sm:text-[13px]"
            >
              <QrCode className="size-4 shrink-0 opacity-80 transition-opacity group-data-active:opacity-100" />
              <span className="truncate">二维码生成</span>
            </TabsTrigger>
            <TabsTrigger
              value="decode"
              className="min-w-0 gap-1.5 rounded-lg px-2 text-xs font-medium sm:text-[13px]"
            >
              <ScanLine className="size-4 shrink-0 opacity-80 transition-opacity group-data-active:opacity-100" />
              <span className="truncate">二维码识别</span>
              <Badge
                variant="secondary"
                size="sm"
                className="shrink-0 bg-foreground/8 font-mono text-[10px] text-muted-foreground"
              >
                ⌘V
              </Badge>
            </TabsTrigger>
          </TabsList>
        </div>

        <TabsContent value="generate" className="mt-4 min-w-0">
          <QrGeneratorPane
            content={content}
            onContentChange={setContent}
            style={style}
            onStyleChange={setStyle}
            history={history}
            onRecordHistory={recordHistory}
            onPickHistory={handlePickHistory}
            onRemoveHistory={removeEntry}
            onClearHistory={clearHistory}
          />
        </TabsContent>

        <TabsContent value="decode" className="mt-4 min-w-0">
          <QrDecoderPane
            isDecoding={isDecoding}
            decodeOutput={decodeOutput}
            decodeError={decodeError}
            sourceLabel={sourceLabel}
            onDecodeFile={(file, label) => void runDecodeBlob(file, label)}
            onPasteFromClipboardButton={() => void runDecodeFromClipboardApi(false)}
            onClearResult={() => {
              setDecodeOutput(null)
              setDecodeError(null)
              setSourceLabel('')
            }}
            onRebeautify={handleRebeautify}
          />
        </TabsContent>
      </Tabs>
    </PageContainer>
  )
}
