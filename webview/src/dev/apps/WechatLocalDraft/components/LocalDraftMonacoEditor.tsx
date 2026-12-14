/** @jsxImportSource react */
/**
 * 本地草稿箱中栏（草稿态）：内嵌本地离线 Monaco HTML 编辑器（带 VS Code 级智能提示 + shadcn 带透明度取色器）。
 *
 * - 无论当前分组是否已有条目，进入「草稿」Tab 即刻展示 Monaco 编辑器，直接输入或粘贴 HTML 即自动建条且不丢光标；
 * - 通过动态 import + Vite ?worker 绑定本地 monaco-editor 包，零 CDN 请求、离线与桌面壳可用、不破坏 SSR；
 * - 禁用 Monaco 自带老式悬浮取色器，点击代码内的行内色块或顶栏「取色」按钮，直接弹出全站统一的 shadcn Popover + HexAlphaColorPicker（支持透明度，半透明自动写回 rgba）。
 */
import { useEffect, useRef, useState } from 'react'
import Editor, { type OnMount } from '@monaco-editor/react'
import type * as Monaco from 'monaco-editor'
import { HexAlphaColorPicker } from 'react-colorful'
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
  hex8ToCssInfo,
  parseColorToHex8,
  registerMonacoHtmlEnhancements,
  type I_MonacoColorMatch,
  type I_MonacoColorPickTrigger,
} from '../utils/monacoHtmlSupport'
import {
  registerMonacoEditorThemes,
  resolveMonacoThemeName,
  type T_LocalEditorThemeId,
} from '../utils/monacoThemes'

interface I_LocalDraftMonacoEditorProps {
  item: I_LocalDraftItem | undefined
  navigationHeight: number
  isWordWrap: boolean
  fontSize: number
  editorTheme: T_LocalEditorThemeId
  onChangeHtml: (nextHtml: string) => void
  onAutoCreateWithHtml: (props: { id: string; html: string; title?: string }) => void
  onSwitchToPreview: () => void
}

const QUICK_COLOR_PRESETS = [
  '#0F172AFF',
  '#334155FF',
  '#64748BFF',
  '#E2E8F0FF',
  '#FFFFFFFF',
  '#07C160FF',
  '#437ED1FF',
  '#EF4444FF',
] as const

const CHECKER_STYLE = {
  backgroundColor: '#ffffff',
  backgroundImage:
    'linear-gradient(45deg, #cbd5e1 25%, transparent 25%), linear-gradient(-45deg, #cbd5e1 25%, transparent 25%), linear-gradient(45deg, transparent 75%, #cbd5e1 75%), linear-gradient(-45deg, transparent 75%, #cbd5e1 75%)',
  backgroundSize: '10px 10px',
  backgroundPosition: '0 0, 0 5px, 5px -5px, -5px 0px',
} as const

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
    registerMonacoEditorThemes(monaco)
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

export default function LocalDraftMonacoEditor({
  item,
  navigationHeight,
  isWordWrap,
  fontSize,
  editorTheme,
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

  // 行内点击色块弹出的 shadcn 取色器状态（配合 ref 保证 60fps 拖拽不丢 range）
  const [inlineColorPick, setInlineColorPick] = useState<I_MonacoColorPickTrigger | null>(null)
  const [inlineColorHex8, setInlineColorHex8] = useState('#0F766EFF')
  const [inlineColorText, setInlineColorText] = useState('#0F766E')
  const activeColorMatchRef = useRef<I_MonacoColorMatch | null>(null)

  // 顶栏「取色」快捷插入取色器状态（同样支持透明度）
  const [toolbarHex8, setToolbarHex8] = useState('#437ED1FF')
  const [toolbarColorText, setToolbarColorText] = useState('#437ED1')

  // 仅在切换不同草稿 ID 或清空为无条目时才重置待建 ID 与收起取色器——
  // 绝不能依赖 [item] 对象本身，否则编辑回写代码导致 item 换引用会立刻关掉取色器！
  const currentItemId = item?.id
  useEffect(() => {
    const isHasItem = isNotNil(currentItemId)
    if (hadItemRef.current && !isHasItem) {
      setPendingId(createExPubArticleId())
    }
    hadItemRef.current = isHasItem
    setInlineColorPick(null)
    activeColorMatchRef.current = null
  }, [currentItemId])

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
  const resolvedMonacoTheme = resolveMonacoThemeName({
    themeId: editorTheme,
    isSiteDark: isDarkTheme,
  })

  useEffect(() => {
    if (!isMonacoReady || isNil(monacoRef.current)) return
    registerMonacoEditorThemes(monacoRef.current)
    monacoRef.current.editor.setTheme(resolvedMonacoTheme)
  }, [isMonacoReady, resolvedMonacoTheme])

  const handleMount: OnMount = (editor, monacoInstance) => {
    editorInstanceRef.current = editor
    monacoRef.current = monacoInstance
    registerMonacoEditorThemes(monacoInstance)
    monacoInstance.editor.setTheme(resolvedMonacoTheme)
    autoCloseDisposableRef.current?.dispose()
    autoCloseDisposableRef.current = attachHtmlAutoCloseTag(editor, monacoInstance)
    colorSwatchDisposableRef.current?.dispose()
    colorSwatchDisposableRef.current = attachShadcnColorSwatches(editor, monacoInstance, (trigger) => {
      activeColorMatchRef.current = trigger.match
      setInlineColorPick(trigger)
      setInlineColorHex8(trigger.match.hex8)
      setInlineColorText(trigger.match.rawText)
    })
  }

  /** 将 shadcn 取色器的新色值（含透明度）60fps 实时回写进 Monaco 对应 Range */
  const applyInlineHex8 = (nextHex8Raw: string, customInputText?: string) => {
    const parsedHex8 = parseColorToHex8(nextHex8Raw)
    if (isNil(parsedHex8)) {
      if (isNotNil(customInputText)) setInlineColorText(customInputText)
      return
    }
    setInlineColorHex8(parsedHex8)

    const prevMatch = activeColorMatchRef.current
    const editor = editorInstanceRef.current
    const monaco = monacoRef.current
    if (isNil(prevMatch) || isNil(editor) || isNil(monaco)) return

    const replacement = formatReplacementColor(parsedHex8, prevMatch.rawText)
    setInlineColorText(isNotNil(customInputText) ? customInputText : replacement)

    const { startLineNumber, startColumn, endLineNumber, endColumn } = prevMatch.range
    editor.executeEdits('shadcn-color-picker', [
      {
        range: new monaco.Range(startLineNumber, startColumn, endLineNumber, endColumn),
        text: replacement,
      },
    ])

    activeColorMatchRef.current = {
      hex8: parsedHex8,
      rawText: replacement,
      range: {
        startLineNumber,
        startColumn,
        endLineNumber: startLineNumber,
        endColumn: startColumn + replacement.length,
      },
    }
  }

  const handleToolbarHex8Change = (nextHex8: string) => {
    const parsed = defaultTo(parseColorToHex8(nextHex8), toolbarHex8)
    setToolbarHex8(parsed)
    setToolbarColorText(formatReplacementColor(parsed))
  }

  const handleToolbarTextChange = (raw: string) => {
    setToolbarColorText(raw)
    const parsed = parseColorToHex8(raw)
    if (isNotNil(parsed)) setToolbarHex8(parsed)
  }

  /** 顶栏取色器：在当前光标处插入选中的色值（含 rgba 透明度） */
  const insertColorAtCursor = () => {
    const editor = editorInstanceRef.current
    const monaco = monacoRef.current
    if (isNil(editor) || isNil(monaco)) return
    const colorOut = formatReplacementColor(toolbarHex8)
    const sel = editor.getSelection()
    const pos = isNotNil(sel) ? sel : new monaco.Range(1, 1, 1, 1)
    editor.executeEdits('shadcn-toolbar-color', [{ range: pos, text: colorOut }])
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

  const inlineInfo = hex8ToCssInfo(inlineColorHex8)
  const toolbarInfo = hex8ToCssInfo(toolbarHex8)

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

            {/* 顶栏 shadcn 取色插入按钮（带透明度滑条） */}
            <Popover>
              <PopoverTrigger asChild>
                <Button
                  type="button"
                  size="sm"
                  variant="ghost"
                  className="h-7 gap-1.5 px-2 text-xs text-muted-foreground hover:text-foreground"
                  disabled={!isMonacoReady}
                  title="打开 shadcn 取色器插入色值（支持透明度；也可直接点击代码中的色块改色）"
                >
                  <span
                    className="relative size-3.5 overflow-hidden rounded-[3px] border border-black/20"
                    style={CHECKER_STYLE}
                  >
                    <span className="absolute inset-0" style={{ backgroundColor: toolbarInfo.cssRgba }} />
                  </span>
                  <Palette className="size-3.5" />
                </Button>
              </PopoverTrigger>
              <PopoverContent className="w-auto p-4" align="end" sideOffset={8}>
                <div className="expub-color-picker flex flex-col items-center space-y-3">
                  <HexAlphaColorPicker
                    color={toolbarHex8}
                    onChange={handleToolbarHex8Change}
                    style={{ width: '260px', height: '204px' }}
                  />
                  <div className="grid w-[260px] grid-cols-8 gap-1.5">
                    {QUICK_COLOR_PRESETS.map((preset) => (
                      <button
                        key={preset}
                        type="button"
                        onClick={() => handleToolbarHex8Change(preset)}
                        className="aspect-square w-full cursor-pointer rounded border border-border transition-transform hover:scale-110"
                        style={{ backgroundColor: preset.slice(0, 7) }}
                        title={preset.slice(0, 7)}
                      />
                    ))}
                  </div>
                  <div className="flex w-[260px] items-center gap-2">
                    <div
                      className="relative size-9 shrink-0 overflow-hidden rounded border border-border"
                      style={CHECKER_STYLE}
                    >
                      <div className="absolute inset-0" style={{ backgroundColor: toolbarInfo.cssRgba }} />
                    </div>
                    <Input
                      value={toolbarColorText}
                      onChange={(e) => handleToolbarTextChange(e.target.value)}
                      className="h-9 flex-1 px-2.5 font-mono text-xs"
                      placeholder="#437ED1 或 rgba(...)"
                    />
                    <Button
                      type="button"
                      size="sm"
                      className="h-9 shrink-0 px-3 text-xs"
                      onClick={insertColorAtCursor}
                    >
                      插入
                    </Button>
                  </div>
                  <div className="flex w-[260px] items-center justify-between text-[11px] text-muted-foreground">
                    <span>透明度（Alpha）</span>
                    <span className="font-mono tabular-nums">{toolbarInfo.alphaPercent}%</span>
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
              theme={resolvedMonacoTheme}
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

      {/* 行内色块点击弹出的 shadcn 带透明度取色器 Popover（始终保持挂载，靠 open 切换防止拖拽抖动） */}
      <Popover
        open={isNotNil(inlineColorPick)}
        onOpenChange={(isOpen) => {
          if (!isOpen) {
            setInlineColorPick(null)
            activeColorMatchRef.current = null
          }
        }}
      >
        <PopoverTrigger asChild>
          <span
            aria-hidden
            style={{
              position: 'fixed',
              left: defaultTo(inlineColorPick?.rect.left, -9999),
              top: defaultTo(inlineColorPick?.rect.top, -9999),
              width: Math.max(12, defaultTo(inlineColorPick?.rect.width, 12)),
              height: Math.max(12, defaultTo(inlineColorPick?.rect.height, 12)),
              pointerEvents: 'none',
            }}
          />
        </PopoverTrigger>
        <PopoverContent
          className="w-auto p-4"
          align="start"
          sideOffset={8}
          collisionPadding={16}
          onOpenAutoFocus={(e) => e.preventDefault()}
          onFocusOutside={(e) => e.preventDefault()}
        >
          <div className="expub-color-picker flex flex-col items-center space-y-3">
            <HexAlphaColorPicker
              color={inlineColorHex8}
              onChange={(nextHex8) => applyInlineHex8(nextHex8)}
              style={{ width: '260px', height: '204px' }}
            />
            <div className="grid w-[260px] grid-cols-8 gap-1.5">
              {QUICK_COLOR_PRESETS.map((preset) => (
                <button
                  key={preset}
                  type="button"
                  onClick={() => applyInlineHex8(preset)}
                  className="aspect-square w-full cursor-pointer rounded border border-border transition-transform hover:scale-110"
                  style={{ backgroundColor: preset.slice(0, 7) }}
                  title={preset.slice(0, 7)}
                />
              ))}
            </div>
            <div className="flex w-[260px] items-center gap-2">
              <div
                className="relative size-9 shrink-0 overflow-hidden rounded border border-border"
                style={CHECKER_STYLE}
              >
                <div className="absolute inset-0" style={{ backgroundColor: inlineInfo.cssRgba }} />
              </div>
              <Input
                value={inlineColorText}
                onChange={(e) => applyInlineHex8(e.target.value, e.target.value)}
                className="h-9 flex-1 px-2.5 font-mono text-xs"
                placeholder="#0F766E 或 rgba(...)"
              />
            </div>
            <div className="flex w-[260px] items-center justify-between text-[11px] text-muted-foreground">
              <span>透明度（Alpha）</span>
              <span className="font-mono tabular-nums">{inlineInfo.alphaPercent}%</span>
            </div>
          </div>
        </PopoverContent>
      </Popover>
    </div>
  )
}
