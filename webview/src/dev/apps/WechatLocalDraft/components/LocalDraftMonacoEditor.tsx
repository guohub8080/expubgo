/** @jsxImportSource react */
/**
 * 本地草稿箱中栏（草稿态）：内嵌本地离线 Monaco HTML 编辑器（带 VS Code 级智能提示）。
 *
 * - 无论当前分组是否已有条目，进入「草稿」Tab 即刻展示 Monaco 编辑器，直接输入或粘贴 HTML 即自动建条且不丢光标；
 * - 通过动态 import + Vite ?worker 绑定本地 monaco-editor 包，零 CDN 请求、离线与桌面壳可用、不破坏 SSR；
 * - 补齐 VS Code 体验：Emmet 缩写展开（section / section>p / ul>li*3）、输入 <section> 自动闭合 </section>、
 *   style="..." 内即时 CSS 补全（quickSuggestions.strings: true）、颜色块取色器、linkedEditing 同步改标签名。
 */
import { useEffect, useRef, useState } from 'react'
import Editor, { type OnMount } from '@monaco-editor/react'
import type * as Monaco from 'monaco-editor'
import { Eye, Loader2, Sparkles, Wand2 } from 'lucide-react'
import { defaultTo } from 'es-toolkit/compat'
import { isNotNil } from 'es-toolkit/predicate'
import { createExPubArticleId } from '@guohub8080/expub-tool/protocol'
import { Button } from '@shadcn/components/ui/button.tsx'
import { Card } from '@shadcn/components/ui/card.tsx'
import {
  STARTER_SAMPLE_HTML,
  resolveDraftHtml,
  type I_LocalDraftItem,
} from '../store/useLocalDraftStore'
import {
  attachHtmlAutoCloseTag,
  registerMonacoHtmlEnhancements,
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
  const autoCloseDisposableRef = useRef<Monaco.IDisposable | null>(null)

  // 从有条目切回空分组或删空最后一条时，换发新的待创建 ID，避免复用已删草稿的旧 model
  useEffect(() => {
    const isHasItem = isNotNil(item)
    if (hadItemRef.current && !isHasItem) {
      setPendingId(createExPubArticleId())
    }
    hadItemRef.current = isHasItem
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
    autoCloseDisposableRef.current?.dispose()
    autoCloseDisposableRef.current = attachHtmlAutoCloseTag(editor, monacoInstance)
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

  return (
    <div
      className="w-full py-[15px]"
      style={{ height: `calc(100vh - ${navigationHeight}px)` }}
    >
      <Card className="flex h-full flex-col gap-0 overflow-hidden p-0">
        {/* 编辑器顶条：HTML 标识 + 标题 + 字节数 + 插入示例/格式化/切预览 */}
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
                colorDecorators: true,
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
    </div>
  )
}
