/** @jsxImportSource react */
/**
 * 二维码生成与识别工作台（草料风格，全本地离线）：
 * - 左 Tab「二维码生成」：7 类内容（含批量多行）+ 12 码点/10 码眼/前景图/径向渐变/11 款内置 Logo/
 *   8 款标签外框/码版本锁定/另存为我的样式/A4 拼版打印；
 * - 右 Tab「二维码识别」：全局 Command+V / Ctrl+V 贴图、批量多图拖放/选图、图片网址解码、摄像头扫码、
 *   原图定位框 + 智能解析 + 一键带入重生成。
 */
import { useCallback, useEffect, useRef, useState } from 'react'
import { useSearchParams } from 'react-router'
import { QrCode, ScanLine } from 'lucide-react'
import { isNil, isNotNil } from 'es-toolkit/predicate'
import { Badge } from '@shadcn/components/ui/badge.tsx'
import { PageContainer } from '@shadcn/components/ui/page-shell.tsx'
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@shadcn/components/ui/tabs.tsx'
import { toast } from '@shadcn/lib/toast'
import { fetchHttpBytesDesktop, readClipboardImageDesktop } from '@dev/desktop'
import { QrDecoderPane, type I_QrDecodeRecord } from './components/QrDecoderPane'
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

function makeRecordId(): string {
  return `dec-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`
}

export default function QrCodeTool() {
  const [searchParams, setSearchParams] = useSearchParams()
  const activeTab = searchParams.get('tab') === 'decode' ? 'decode' : 'generate'

  const [content, setContent] = useState<I_QrContentState>(DEFAULT_QR_CONTENT)
  const [style, setStyle] = useState<I_QrStyleConfig>(DEFAULT_QR_STYLE)

  const [isDecoding, setIsDecoding] = useState(false)
  const [decodeRecords, setDecodeRecords] = useState<I_QrDecodeRecord[]>([])
  const [activeRecordId, setActiveRecordId] = useState<string | null>(null)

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

  const pushDecodeRecord = useCallback(
    (props: { label: string; output: I_QrDecodeOutput | null; error: string | null; isAppend: boolean }) => {
      const id = makeRecordId()
      const rec: I_QrDecodeRecord = {
        id,
        label: props.label,
        output: props.output,
        error: props.error,
      }
      setDecodeRecords((prev) => (props.isAppend ? [rec, ...prev].slice(0, 30) : [rec]))
      setActiveRecordId(id)
      if (isNotNil(props.output)) {
        for (const item of props.output.items) {
          const parsed = parseQrContent(item.raw)
          recordHistory({ mode: 'decode', content: item.raw, kindLabel: parsed.kindLabel })
        }
      }
    },
    [recordHistory],
  )

  const runDecodeFiles = useCallback(
    async (files: Array<{ blob: Blob; label: string }>) => {
      if (files.length === 0) return
      switchTab('decode')
      setIsDecoding(true)
      try {
        const nextRecords: I_QrDecodeRecord[] = []
        let totalFound = 0
        for (const file of files) {
          try {
            const output = await decodeQrFromBlob(file.blob)
            totalFound += output.items.length
            const err =
              output.items.length === 0
                ? '图片已加载，但未在画面中检测到有效二维码。'
                : null
            nextRecords.push({ id: makeRecordId(), label: file.label, output, error: err })
            for (const item of output.items) {
              const parsed = parseQrContent(item.raw)
              recordHistory({ mode: 'decode', content: item.raw, kindLabel: parsed.kindLabel })
            }
          } catch (err: unknown) {
            nextRecords.push({
              id: makeRecordId(),
              label: file.label,
              output: null,
              error: err instanceof Error ? err.message : '图片解码失败',
            })
          }
        }
        setDecodeRecords(nextRecords)
        setActiveRecordId(nextRecords[0].id)
        if (totalFound > 0) {
          toast.success(
            files.length > 1
              ? `批量解码完成：${files.length} 张图共识别 ${totalFound} 枚二维码`
              : totalFound > 1
                ? `识别成功，共发现 ${totalFound} 个二维码`
                : '二维码识别成功',
          )
        }
      } finally {
        setIsDecoding(false)
      }
    },
    [recordHistory, switchTab],
  )

  const runDecodeImageUrl = useCallback(
    async (rawUrl: string) => {
      const trimmed = rawUrl.trim()
      if (trimmed === '') return
      switchTab('decode')
      setIsDecoding(true)
      try {
        let blob: Blob
        const desktopBytes = await fetchHttpBytesDesktop(trimmed)
        if (isNotNil(desktopBytes)) {
          const copy = new Uint8Array(desktopBytes.data.byteLength)
          copy.set(desktopBytes.data)
          blob = new Blob([copy], {
            type: desktopBytes.contentType !== '' ? desktopBytes.contentType : 'image/png',
          })
        } else {
          const resp = await fetch(trimmed)
          if (!resp.ok) {
            throw new Error(`拉取图片失败（HTTP ${resp.status}）`)
          }
          blob = await resp.blob()
        }
        const output = await decodeQrFromBlob(blob)
        const err =
          output.items.length === 0 ? '图片已拉取，但未在画面中检测到有效二维码。' : null
        pushDecodeRecord({ label: '网址图片', output, error: err, isAppend: false })
        if (output.items.length > 0) {
          toast.success('网址图片识别成功')
        }
      } catch (err: unknown) {
        const msg =
          err instanceof Error
            ? err.message
            : '拉取该图片网址失败（若目标站点禁用跨域，请右键复制图片后按 ⌘V 粘贴）'
        pushDecodeRecord({ label: '网址图片', output: null, error: msg, isAppend: false })
        toast.error(msg)
      } finally {
        setIsDecoding(false)
      }
    },
    [pushDecodeRecord, switchTab],
  )

  const runDecodeFromClipboardApi = useCallback(
    async (isSilentWhenEmpty: boolean) => {
      const desktopImg = await readClipboardImageDesktop()
      if (isNotNil(desktopImg)) {
        switchTab('decode')
        setIsDecoding(true)
        try {
          const output = await decodeQrFromRgba(desktopImg)
          const err =
            output.items.length === 0 ? '图片已加载，但未在画面中检测到有效二维码。' : null
          pushDecodeRecord({ label: '剪贴板图片', output, error: err, isAppend: false })
          if (output.items.length > 0) {
            toast.success(
              output.items.length > 1
                ? `识别成功，共发现 ${output.items.length} 个二维码`
                : '二维码识别成功',
            )
          }
        } catch (err: unknown) {
          pushDecodeRecord({
            label: '剪贴板图片',
            output: null,
            error: err instanceof Error ? err.message : '剪贴板图片解码失败',
            isAppend: false,
          })
        } finally {
          setIsDecoding(false)
        }
        return true
      }

      if (isNotNil(navigator.clipboard?.read)) {
        try {
          const clipboardItems = await navigator.clipboard.read()
          for (const clipItem of clipboardItems) {
            const imgType = clipItem.types.find((t) => t.startsWith('image/'))
            if (isNotNil(imgType)) {
              const blob = await clipItem.getType(imgType)
              await runDecodeFiles([{ blob, label: '剪贴板图片' }])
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
    [pushDecodeRecord, runDecodeFiles, switchTab],
  )

  // 全局 Command+V / Ctrl+V 贴图识别（不干扰输入框里的普通文本粘贴）
  useEffect(() => {
    const handlePaste = (event: ClipboardEvent) => {
      const data = event.clipboardData
      if (isNil(data)) return

      const images: Array<{ blob: Blob; label: string }> = []
      for (const item of Array.from(data.items)) {
        if (item.type.startsWith('image/')) {
          const file = item.getAsFile()
          if (isNotNil(file)) images.push({ blob: file, label: file.name || '剪贴板粘贴' })
        }
      }
      if (images.length === 0) {
        for (const file of Array.from(data.files)) {
          if (file.type.startsWith('image/')) {
            images.push({ blob: file, label: file.name || '剪贴板粘贴' })
          }
        }
      }

      if (images.length > 0) {
        event.preventDefault()
        lastDomPasteHandledAtRef.current = Date.now()
        void runDecodeFiles(images)
      }
    }

    const handleKeyDown = (event: KeyboardEvent) => {
      if (!(event.metaKey || event.ctrlKey) || event.altKey) return
      if (event.key.toLowerCase() !== 'v') return
      if (isEditableElement(event.target)) return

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
  }, [runDecodeFiles, runDecodeFromClipboardApi])

  const handleCameraDecoded = useCallback(
    (output: I_QrDecodeOutput, label: string) => {
      pushDecodeRecord({ label, output, error: null, isAppend: true })
      toast.success('摄像头扫码成功')
    },
    [pushDecodeRecord],
  )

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
            records={decodeRecords}
            activeRecordId={activeRecordId}
            onSelectRecord={setActiveRecordId}
            onDecodeFiles={(files) => void runDecodeFiles(files)}
            onDecodeImageUrl={runDecodeImageUrl}
            onCameraDecoded={handleCameraDecoded}
            onPasteFromClipboardButton={() => void runDecodeFromClipboardApi(false)}
            onClearResults={() => {
              setDecodeRecords([])
              setActiveRecordId(null)
            }}
            onRebeautify={handleRebeautify}
          />
        </TabsContent>
      </Tabs>
    </PageContainer>
  )
}
