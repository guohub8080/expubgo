/** @jsxImportSource react */
/**
 * 本地草稿箱中栏（草稿态）：内嵌本地离线 Monaco HTML 编辑器（带 VS Code 级智能提示 + 共享 ExPubColorPickerPanel 含透明度取色）。
 *
 * - 无论当前分组是否已有条目，进入「草稿」Tab 即刻展示 Monaco 编辑器，直接输入或粘贴 HTML 即自动建条且不丢光标；
 * - 通过动态 import + Vite ?worker 绑定本地 monaco-editor 包，零 CDN 请求、离线与桌面壳可用、不破坏 SSR；
 * - 极简一体化顶栏随当前编辑器主题配色，只保留标题与「格式化」；代码内点击行内色块弹出全站统一的取色器（含 Alpha 滑块）。
 */
import { useEffect, useRef, useState } from 'react'
import Editor, { type OnMount } from '@monaco-editor/react'
import type * as Monaco from 'monaco-editor'
import { Loader2, SquareCode, Wand2 } from 'lucide-react'
import { defaultTo } from 'es-toolkit/compat'
import { isNil, isNotNil } from 'es-toolkit/predicate'
import { createExPubArticleId } from '@guohub8080/expub-tool/protocol'
import { ColorPickerPanel } from '@shadcn/components/ui/color-picker.tsx'
import { Badge } from '@shadcn/components/ui/badge.tsx'
import { Card } from '@shadcn/components/ui/card.tsx'
import { Input } from '@shadcn/components/ui/input.tsx'
import { Popover, PopoverContent, PopoverTrigger } from '@shadcn/components/ui/popover.tsx'
import { Separator } from '@shadcn/components/ui/separator.tsx'
import { Slider } from '@shadcn/components/ui/slider.tsx'
import {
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
  getMonacoHeaderChrome,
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
}

const QUICK_COLOR_SWATCHES = [
  '#0F172A',
  '#334155',
  '#64748B',
  '#E2E8F0',
  '#FFFFFF',
  '#07C160',
  '#437ED1',
  '#EF4444',
] as const

const CHECKER_STYLE = {
  backgroundColor: '#ffffff',
  backgroundImage:
    'linear-gradient(45deg, #cbd5e1 25%, transparent 25%), linear-gradient(-45deg, #cbd5e1 25%, transparent 25%), linear-gradient(45deg, transparent 75%, #cbd5e1 75%), linear-gradient(-45deg, transparent 75%, #cbd5e1 75%)',
  backgroundSize: '8px 8px',
  backgroundPosition: '0 0, 0 4px, 4px -4px, -4px 0px',
} as const

function alphaPercentToHexByte(percent: number): string {
  const clamped = Math.max(0, Math.min(100, Math.round(percent)))
  return Math.round((clamped / 100) * 255)
    .toString(16)
    .padStart(2, '0')
    .toUpperCase()
}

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

export default function LocalDraftMonacoEditor({
  item,
  navigationHeight,
  isWordWrap,
  fontSize,
  editorTheme,
  onChangeHtml,
  onAutoCreateWithHtml,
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

  // 行内点击色块弹出的共享取色器状态（配合 ref 保证 60fps 拖拽不丢 range）
  const [inlineColorPick, setInlineColorPick] = useState<I_MonacoColorPickTrigger | null>(null)
  const [inlineColorHex8, setInlineColorHex8] = useState('#0F766EFF')
  const [inlineColorText, setInlineColorText] = useState('#0F766E')
  const activeColorMatchRef = useRef<I_MonacoColorMatch | null>(null)

  // 仅在切换不同草稿 ID 或清空为无条目时才重置待建 ID 与收起取色器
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
    const syncTheme = () => {
      const root = document.documentElement
      const themeAttr = root.getAttribute('data-theme')
      setIsDarkTheme(
        root.classList.contains('dark') || themeAttr === 'dark' || themeAttr === 'midnight',
      )
    }
    syncTheme()
    const observer = new MutationObserver(syncTheme)
    observer.observe(document.documentElement, {
      attributes: true,
      attributeFilter: ['class', 'data-theme'],
    })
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

  /** 将取色器的新色值（含透明度）60fps 实时回写进 Monaco 对应 Range */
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

  const inlineInfo = hex8ToCssInfo(inlineColorHex8)
  const currentAlphaHex = inlineColorHex8.slice(7, 9)
  const headerChrome = getMonacoHeaderChrome({ themeId: editorTheme, isSiteDark: isDarkTheme })
  const headerTitle = isNotNil(item)
    ? item.title.trim() !== ''
      ? item.title
      : '未命名本地草稿'
    : '新建本地草稿'

  return (
    <div
      className="w-full pt-0 pb-0 lg:pb-[15px]"
      style={{ height: `calc(100vh - ${navigationHeight}px)` }}
    >
      <Card
        className="flex h-full flex-col gap-0 overflow-hidden rounded-none border-0 p-0 shadow-none before:hidden lg:rounded-xl lg:border lg:shadow-xs/5 lg:before:block lg:before:rounded-[calc(var(--radius-xl)-1px)]"
        style={{
          backgroundColor: headerChrome.bg,
          borderColor: headerChrome.isDark ? headerChrome.border : void 0,
        }}
      >
        {/* 极简一体化顶栏：随当前编辑器主题配色，仅保留标题与格式化 */}
        <div
          className="flex h-11 shrink-0 items-center justify-between gap-3 border-b px-4 transition-colors"
          style={{
            backgroundColor: headerChrome.bg,
            borderBottomColor: headerChrome.border,
          }}
        >
          <div className="flex min-w-0 items-center gap-2">
            <SquareCode className="size-4 shrink-0" style={{ color: headerChrome.accent }} />
            <span
              className="min-w-0 truncate text-[13px] font-medium tracking-[-0.01em]"
              style={{ color: headerChrome.title }}
              title={headerTitle}
            >
              {headerTitle}
            </span>
          </div>

          <button
            type="button"
            onClick={handleFormat}
            disabled={!isMonacoReady || html.trim() === ''}
            title="格式化 HTML（Shift+Alt+F）"
            className={
              headerChrome.isDark
                ? 'inline-flex h-7 shrink-0 cursor-pointer items-center gap-1.5 rounded-md px-2.5 text-xs font-medium text-white/75 transition-colors hover:bg-white/10 hover:text-white disabled:cursor-not-allowed disabled:opacity-35'
                : 'inline-flex h-7 shrink-0 cursor-pointer items-center gap-1.5 rounded-md px-2.5 text-xs font-medium text-slate-600 transition-colors hover:bg-slate-900/6 hover:text-slate-900 disabled:cursor-not-allowed disabled:opacity-35'
            }
          >
            <Wand2 className="size-3.5" />
            <span>格式化</span>
          </button>
        </div>

        {/* Monaco HTML 编辑区 */}
        <div className="min-h-0 flex-1 overflow-hidden">
          {isNotNil(initError) ? (
            <div className="flex h-full flex-col items-center justify-center gap-2 px-6 text-center text-xs text-error-foreground">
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
                // 关闭 Monaco 原生旧式悬浮取色器，统一由自定义色块 + 全站共享取色器接管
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

      {/* 行内色块点击弹出的全站共享取色器（含 Alpha 透明度滑块与 RGBA 实时编辑） */}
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
          className="w-auto p-3.5"
          align="start"
          sideOffset={8}
          collisionPadding={16}
          onOpenAutoFocus={(e) => e.preventDefault()}
        >
          <div className="space-y-3">
            <ColorPickerPanel
              value={inlineInfo.hex6}
              fallback="#0F766E"
              title="行内颜色"
              swatches={QUICK_COLOR_SWATCHES}
              onChange={(nextHex6) => applyInlineHex8(`${nextHex6}${currentAlphaHex}`)}
            />

            <Separator />

            {/* 透明度与完整 CSS 表达式（支持 #RGBA / rgba(...)） */}
            <div className="w-[232px] space-y-2">
              <div className="flex items-center justify-between text-xs">
                <span className="text-muted-foreground">透明度（Alpha）</span>
                <Badge variant="secondary" size="sm" className="font-mono text-[10px]">
                  {inlineInfo.alphaPercent}%
                </Badge>
              </div>
              <Slider
                min={0}
                max={100}
                step={1}
                value={[inlineInfo.alphaPercent]}
                onValueChange={([pct]) =>
                  applyInlineHex8(`${inlineInfo.hex6}${alphaPercentToHexByte(pct)}`)
                }
              />
              <div className="flex items-center gap-1.5 pt-0.5">
                <span
                  className="relative size-7 shrink-0 overflow-hidden rounded-md border border-border"
                  style={CHECKER_STYLE}
                >
                  <span
                    className="absolute inset-0"
                    style={{ backgroundColor: inlineInfo.cssRgba }}
                  />
                </span>
                <Input
                  size="xs"
                  value={inlineColorText}
                  onChange={(e) => applyInlineHex8(e.target.value, e.target.value)}
                  className="flex-1 font-mono"
                  placeholder="#0F766E 或 rgba(...)"
                />
              </div>
            </div>
          </div>
        </PopoverContent>
      </Popover>
    </div>
  )
}
