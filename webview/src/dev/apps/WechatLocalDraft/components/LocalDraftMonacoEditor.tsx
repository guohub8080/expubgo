/** @jsxImportSource react */
/**
 * 本地草稿箱中栏（草稿态）：内嵌本地离线 Monaco HTML 编辑器（带 VS Code 级智能提示 + shadcn 取色器）。
 *
 * - 无论当前分组是否已有条目，进入「草稿」Tab 即刻展示 Monaco 编辑器，直接输入或粘贴 HTML 即自动建条且不丢光标；
 * - 通过动态 import + Vite ?worker 绑定本地 monaco-editor 包，零 CDN 请求、离线与桌面壳可用、不破坏 SSR；
 * - 禁用 Monaco 自带老式悬浮取色器，点击代码内的行内色块或顶栏「取色」按钮，直接弹出全站统一的 shadcn Popover + HexColorPicker。
 */
import { useEffect, useRef, useState } from 'react'
import Editor, { type OnMount } from '@monaco-editor/react'
import type * as Monaco from 'monaco-editor'
import { HexColorPicker } from 'react-colorful'
import { Eye, Loader2, Palette, Sparkles, Wand2 } from 'lucide-react'
import { defaultTo } from 'es-toolkit/compat'
import { isNil, isNotNil } from 'es-toolkit/predicate'
import { createExPubArticleId } from '@guohub8080/expub-tool/protocol'
import { Button } from '@shadcn/components/ui/button.tsx'
import { Card } from '@shadcn/components/ui/card.tsx'
import { Input } from '@shadcn/components/ui/input.tsx'
import { Popover, PopoverContent, PopoverTrigger } from '@shadcn/components/ui/popover.tsx'
import {
  STARTER_SAMPLE_HTML,
  resolveDraftHtml,
  type I_LocalDraftItem,
} from '../store/useLocalDraftStore'
import {
  attachHtmlAutoCloseTag,
  attachShadcnColorSwatches,
  formatReplacementColor,
  registerMonacoHtmlEnhancements,
  type I_MonacoColorMatch,
  type I_MonacoColorPickTrigger,
} from '../utils/monacoHtmlSupport'

interface I_LocalDraftMonacoEditorProps {
  item: I_LocalDraftItem | undefined
  navigationHeight: number
  isWordWrap: boolean
  fontSize: number
  onChangeHtml: (nextHtml: string) => void
  onAutoCreateWithHtml: (props: { id: string; html: string; title?: string }) => void
  onSwitchToPreview: () => void
}

const QUICK_COLOR_PRESETS = [
  '#0F172A',
  '#334155',
  '#64748B',
  '#E2E8F0',
  '#FFFFFF',
  '#07C160',
  '#437ED1',
  '#EF4444',
] as const

let monacoInitPromise: Promise<typeof Monaco> | null = null

function initLocalMonaco(): Promise<typeof Monaco> {
  if (isNotNil(monacoInitPromise)) return monacoInitPromise
  monacoInitPromise = (async () => {
    const [monaco, { loader }, EditorWorkerMod, HtmlWorkerMod, CssWorkerMod] = await Promise.all([
      import('monaco-editor'),
      import('@monaco-editor/react'),
      import('monaco-editor/esm/vs/editor/editor.worker?worker'),
      import('monaco-editor/esm/vs/language/html/html.worker?worker'),
      import('monaco-editor/esm/vs/language/css/css.worker?worker'),
    ])
    const globalSelf = globalThis as typeof globalThis & {
      MonacoEnvironment?: { getWorker: (_moduleId: string, label: string) => Worker }
    }
    globalSelf.MonacoEnvironment = {
      getWorker(_moduleId: string, label: string) {
        if (label === 'html' || label === 'handlebars' || label === 'razor') {
          return new HtmlWorkerMod.default()
        }
        if (label === 'css' || label === 'scss' || label === 'less') {
          return new CssWorkerMod.default()
        }
        return new EditorWorkerMod.default()
      },
    }
    registerMonacoHtmlEnhancements(monaco)
    loader.config({ monaco })
    return monaco
  })().catch((err) => {
    monacoInitPromise = null
    throw err
  })
  return monacoInitPromise
}

function formatByteLabel(html: string): string {
  const bytes = new TextEncoder().encode(html).length
  if (bytes === 0) return '0 B'
  if (bytes < 1024) return `${bytes} B`
  return `${(bytes / 1024).toFixed(1)} KB`
}

function normalizePickerHex(raw: string, fallback: string): string {
  const clean = raw.trim()
  return /^#[0-9a-fA-F]{6}$/.test(clean) ? clean.toUpperCase() : fallback
}

export default function LocalDraftMonacoEditor({
  item,
  navigationHeight,
  isWordWrap,
  fontSize,
  onChangeHtml,
  onAutoCreateWithHtml,
  onSwitchToPreview,
}: I_LocalDraftMonacoEditorProps) {
  const [isMonacoReady, setIsMonacoReady] = useState(false)
  const [initError, setInitError] = useState<string | null>(null)
  const [isDarkTheme, setIsDarkTheme] = useState(false)
  const [pendingId, setPendingId] = useState<string>(() => createExPubArticleId())
  const hadItemRef = useRef(isNotNil(item))
  const editorInstanceRef = useRef<Parameters<OnMount>[0] | null>(null)
  const monacoRef = useRef<typeof Monaco | null>(null)
  const autoCloseDisposableRef = useRef<Monaco.IDisposable | null>(null)
  const colorSwatchDisposableRef = useRef<Monaco.IDisposable | null>(null)

  // 行内点击色块弹出的 shadcn 取色器状态
  const [inlineColorPick, setInlineColorPick] = useState<I_MonacoColorPickTrigger | null>(null)
  const [inlineHexInput, setInlineHexInput] = useState('#0F766E')

  // 顶栏「取色」快捷插入取色器状态
  const [toolbarColor, setToolbarColor] = useState('#437ED1')

  useEffect(() => {
    const isHasItem = isNotNil(item)
    if (hadItemRef.current && !isHasItem) {
      setPendingId(createExPubArticleId())
    }
    hadItemRef.current = isHasItem
    setInlineColorPick(null)
  }, [item])

  useEffect(() => {
    let isCancelled = false
    setInitError(null)
    void initLocalMonaco()
      .then(() => {
        if (!isCancelled) setIsMonacoReady(true)
      })
      .catch((error: unknown) => {
        if (!isCancelled) {
          setInitError(error instanceof Error ? error.message : '加载 Monaco 编辑器失败')
        }
      })
    return () => {
      isCancelled = true
    }
  }, [])

  useEffect(() => {
    return () => {
      autoCloseDisposableRef.current?.dispose()
      autoCloseDisposableRef.current = null
      colorSwatchDisposableRef.current?.dispose()
      colorSwatchDisposableRef.current = null
    }
  }, [])

  useEffect(() => {
    const syncTheme = () => setIsDarkTheme(document.documentElement.classList.contains('dark'))
    syncTheme()
    const observer = new MutationObserver(syncTheme)
    observer.observe(document.documentElement, { attributes: true, attributeFilter: ['class'] })
    return () => observer.disconnect()
  }, [])

  const html = resolveDraftHtml(item)
  const activeModelId = isNotNil(item) ? item.id : pendingId

  const handleMount: OnMount = (editor, monacoInstance) => {
    editorInstanceRef.current = editor
    monacoRef.current = monacoInstance
    autoCloseDisposableRef.current?.dispose()
    autoCloseDisposableRef.current = attachHtmlAutoCloseTag(editor, monacoInstance)
    colorSwatchDisposableRef.current?.dispose()
    colorSwatchDisposableRef.current = attachShadcnColorSwatches(editor, monacoInstance, (trigger) => {
      setInlineColorPick(trigger)
      setInlineHexInput(trigger.match.hex)
    })
  }

  /** 将 shadcn 取色器的新色值实时回写进 Monaco 对应 Range（保留 Undo 与原大小写/alpha） */
  const applyInlineColor = (nextHexRaw: string) => {
    setInlineHexInput(nextHexRaw.toUpperCase())
    if (isNil(inlineColorPick)) return
    const clean = nextHexRaw.trim()
    if (!/^#[0-9a-fA-F]{6}$/.test(clean)) return

    const editor = editorInstanceRef.current
    const monaco = monacoRef.current
    if (isNil(editor) || isNil(monaco)) return

    const prevMatch = inlineColorPick.match
    const replacement = formatReplacementColor(clean, prevMatch)
    const { startLineNumber, startColumn, endLineNumber, endColumn } = prevMatch.range
    editor.executeEdits('shadcn-color-picker', [
      {
        range: new monaco.Range(startLineNumber, startColumn, endLineNumber, endColumn),
        text: replacement,
      },
    ])

    const updatedMatch: I_MonacoColorMatch = {
      ...prevMatch,
      hex: clean.toUpperCase(),
      rawText: replacement,
      range: {
        startLineNumber,
        startColumn,
        endLineNumber: startLineNumber,
        endColumn: startColumn + replacement.length,
      },
    }
    setInlineColorPick({ ...inlineColorPick, match: updatedMatch })
  }

  /** 顶栏取色器：在当前光标处插入选中的色值 */
  const insertColorAtCursor = (hex: string) => {
    const editor = editorInstanceRef.current
    const monaco = monacoRef.current
    if (isNil(editor) || isNil(monaco)) return
    const sel = editor.getSelection()
    const pos = isNotNil(sel) ? sel : new monaco.Range(1, 1, 1, 1)
    editor.executeEdits('shadcn-toolbar-color', [{ range: pos, text: hex }])
    editor.focus()
  }

  const handleFormat = () => {
    const action = editorInstanceRef.current?.getAction('editor.action.formatDocument')
    if (isNotNil(action)) void action.run()
  }

  const handleEditorChange = (next: string | undefined) => {
    const nextHtml = defaultTo(next, '')
    if (isNotNil(item)) {
      onChangeHtml(nextHtml)
    } else if (nextHtml !== '') {
      onAutoCreateWithHtml({ id: pendingId, html: nextHtml })
    }
  }

  const handleInsertSample = () => {
    if (isNotNil(item)) {
      onChangeHtml(STARTER_SAMPLE_HTML)
    } else {
      onAutoCreateWithHtml({ id: pendingId, html: STARTER_SAMPLE_HTML, title: '静态 HTML 示例' })
    }
  }

  const activeInlineHex = isNotNil(inlineColorPick)
    ? normalizePickerHex(inlineHexInput, inlineColorPick.match.hex)
    : '#0F766E'

  return (
    <div
      className="w-full py-[15px]"
      style={{ height: `calc(100vh - ${navigationHeight}px)` }}
    >
      <Card className="flex h-full flex-col gap-0 overflow-hidden p-0">
        {/* 编辑器顶条：HTML 标识 + 标题 + 字节数 + 取色/插入示例/格式化/切预览 */}
        <div className="flex shrink-0 items-center justify-between gap-2 border-b border-border bg-muted/45 px-3.5 py-2">
          <div className="flex min-w-0 items-center gap-2">
            <span className="shrink-0 rounded bg-primary/12 px-1.5 py-0.5 font-mono text-[10px] font-semibold text-primary">
              HTML
            </span>
            <span
              className="truncate text-xs font-medium text-foreground"
              title={isNotNil(item) ? item.title : '输入代码即自动创建本地草稿'}
            >
              {isNotNil(item)
                ? item.title.trim() !== ''
                  ? item.title
                  : '未命名本地草稿'
                : '新建草稿（输入即保存）'}
            </span>
            <span
              className="shrink-0 text-[11px] text-muted-foreground tabular-nums"
              style={{ fontFamily: 'var(--expub-code-font-family)' }}
            >
              {formatByteLabel(html)}
            </span>
          </div>

          <div className="flex shrink-0 items-center gap-1">
            {html.trim() === '' && (
              <Button
                type="button"
                size="sm"
                variant="ghost"
                className="h-7 gap-1 px-2 text-xs text-primary hover:text-primary"
                onClick={handleInsertSample}
                title="填入一段微信 Flex 静态 HTML 示例"
              >
                <Sparkles className="size-3.5" />
                <span>插入示例</span>
              </Button>
            )}

            {/* 顶栏 shadcn 取色插入按钮 */}
            <Popover>
              <PopoverTrigger asChild>
                <Button
                  type="button"
                  size="sm"
                  variant="ghost"
                  className="h-7 gap-1.5 px-2 text-xs text-muted-foreground hover:text-foreground"
                  disabled={!isMonacoReady}
                  title="打开 shadcn 取色器插入色值（也可直接点击代码中的色块改色）"
                >
                  <span
                    className="size-3 rounded-[3px] border border-black/20"
                    style={{ backgroundColor: toolbarColor }}
                  />
                  <Palette className="size-3.5" />
                </Button>
              </PopoverTrigger>
              <PopoverContent className="w-auto p-5" align="end" sideOffset={8}>
                <div className="flex flex-col items-center space-y-3">
                  <HexColorPicker
                    color={normalizePickerHex(toolbarColor, '#437ED1')}
                    onChange={(hex) => setToolbarColor(hex.toUpperCase())}
                    style={{ width: '232px', height: '172px' }}
                  />
                  <div className="grid w-[232px] grid-cols-8 gap-1.5">
                    {QUICK_COLOR_PRESETS.map((preset) => (
                      <button
                        key={preset}
                        type="button"
                        onClick={() => setToolbarColor(preset)}
                        className="aspect-square w-full cursor-pointer rounded border border-border transition-transform hover:scale-110"
                        style={{ backgroundColor: preset }}
                        title={preset}
                      />
                    ))}
                  </div>
                  <div className="flex w-[232px] items-center gap-2">
                    <div
                      className="size-9 shrink-0 rounded border border-border"
                      style={{ backgroundColor: normalizePickerHex(toolbarColor, '#437ED1') }}
                    />
                    <Input
                      value={toolbarColor}
                      onChange={(e) => setToolbarColor(e.target.value.toUpperCase())}
                      className="h-9 flex-1 font-mono text-xs"
                      placeholder="#437ED1"
                    />
                    <Button
                      type="button"
                      size="sm"
                      className="h-9 px-3 text-xs"
                      onClick={() => insertColorAtCursor(normalizePickerHex(toolbarColor, '#437ED1'))}
                    >
                      插入
                    </Button>
                  </div>
                </div>
              </PopoverContent>
            </Popover>

            <Button
              type="button"
              size="sm"
              variant="ghost"
              className="h-7 gap-1 px-2 text-xs text-muted-foreground hover:text-foreground"
              onClick={handleFormat}
              disabled={!isMonacoReady || html.trim() === ''}
              title="格式化 HTML（Shift+Alt+F）"
            >
              <Wand2 className="size-3.5" />
              <span>格式化</span>
            </Button>
            <Button
              type="button"
              size="sm"
              variant="outline"
              className="h-7 gap-1 px-2.5 text-xs"
              onClick={onSwitchToPreview}
            >
              <Eye className="size-3.5" />
              <span>预览</span>
            </Button>
          </div>
        </div>

        {/* Monaco HTML 编辑区 */}
        <div className="min-h-0 flex-1 overflow-hidden">
          {isNotNil(initError) ? (
            <div className="flex h-full flex-col items-center justify-center gap-2 px-6 text-center text-xs text-destructive">
              <p>Monaco 编辑器加载失败：{initError}</p>
            </div>
          ) : !isMonacoReady ? (
            <div className="flex h-full items-center justify-center gap-2 text-xs text-muted-foreground">
              <Loader2 className="size-4 animate-spin" />
              <span>正在加载 Monaco 编辑器…</span>
            </div>
          ) : (
            <Editor
              height="100%"
              language="html"
              path={`file:///local-draft/${activeModelId}.html`}
              theme={isDarkTheme ? 'vs-dark' : 'vs'}
              value={html}
              onChange={handleEditorChange}
              onMount={handleMount}
              loading={
                <div className="flex h-full items-center justify-center gap-2 text-xs text-muted-foreground">
                  <Loader2 className="size-4 animate-spin" />
                  <span>初始化 HTML 编辑器…</span>
                </div>
              }
              options={{
                fontSize,
                fontFamily: 'var(--expub-code-font-family), Menlo, Monaco, Consolas, monospace',
                wordWrap: isWordWrap ? 'on' : 'off',
                tabSize: 2,
                insertSpaces: true,
                minimap: { enabled: false },
                scrollBeyondLastLine: false,
                automaticLayout: true,
                fixedOverflowWidgets: true,
                linkedEditing: true,
                // 关闭 Monaco 原生旧式悬浮取色器，统一由自定义色块 + shadcn Popover 接管
                colorDecorators: false,
                quickSuggestions: {
                  other: true,
                  comments: false,
                  strings: true,
                },
                quickSuggestionsDelay: 10,
                wordBasedSuggestions: 'off',
                suggestOnTriggerCharacters: true,
                acceptSuggestionOnEnter: 'on',
                tabCompletion: 'on',
                snippetSuggestions: 'top',
                suggest: {
                  showWords: false,
                  showSnippets: true,
                  showKeywords: true,
                  showProperties: true,
                  showValues: true,
                  showColors: true,
                  preview: true,
                },
                autoClosingBrackets: 'always',
                autoClosingQuotes: 'always',
                bracketPairColorization: { enabled: true },
                formatOnPaste: true,
                lineNumbersMinChars: 3,
                padding: { top: 14, bottom: 14 },
                smoothScrolling: true,
              }}
            />
          )}
        </div>
      </Card>

      {/* 行内色块点击弹出的 shadcn 取色器 Popover（与全站颜色选择器 100% 同款） */}
      {isNotNil(inlineColorPick) && (
        <Popover
          open={true}
          onOpenChange={(isOpen) => {
            if (!isOpen) setInlineColorPick(null)
          }}
        >
          <PopoverTrigger asChild>
            <span
              aria-hidden
              style={{
                position: 'fixed',
                left: inlineColorPick.rect.left,
                top: inlineColorPick.rect.top,
                width: Math.max(12, inlineColorPick.rect.width),
                height: Math.max(12, inlineColorPick.rect.height),
                pointerEvents: 'none',
              }}
            />
          </PopoverTrigger>
          <PopoverContent className="w-auto p-5" align="start" sideOffset={8}>
            <div className="flex flex-col items-center space-y-3">
              <HexColorPicker
                color={activeInlineHex}
                onChange={(hex) => applyInlineColor(hex)}
                style={{ width: '240px', height: '180px' }}
              />
              <div className="grid w-[240px] grid-cols-8 gap-1.5">
                {QUICK_COLOR_PRESETS.map((preset) => (
                  <button
                    key={preset}
                    type="button"
                    onClick={() => applyInlineColor(preset)}
                    className="aspect-square w-full cursor-pointer rounded border border-border transition-transform hover:scale-110"
                    style={{ backgroundColor: preset }}
                    title={preset}
                  />
                ))}
              </div>
              <div className="flex w-[240px] items-center gap-2">
                <div
                  className="size-10 shrink-0 rounded border-2 border-border"
                  style={{ backgroundColor: activeInlineHex }}
                />
                <Input
                  value={inlineHexInput}
                  onChange={(e) => applyInlineColor(e.target.value)}
                  className="flex-1 font-mono text-sm"
                  placeholder="#0F766E"
                />
              </div>
            </div>
          </PopoverContent>
        </Popover>
      )}
    </div>
  )
}
