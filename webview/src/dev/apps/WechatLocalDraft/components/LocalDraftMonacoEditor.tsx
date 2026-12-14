/** @jsxImportSource react */
/**
 * 本地草稿箱中栏（草稿态）：内嵌本地离线 Monaco HTML 编辑器。
 *
 * - 通过动态 import + Vite ?worker 绑定本地 monaco-editor 包，零 CDN 请求、离线与桌面壳可用、不破坏 SSR；
 * - 按草稿 id 绑定独立 model path，切换条目时各自保留撤销栈与光标位；
 * - 自动跟随站点浅色 / 深色模式（vs / vs-dark），内置 HTML/CSS 补全与一键格式化。
 */
import { useEffect, useRef, useState } from 'react'
import Editor, { type OnMount } from '@monaco-editor/react'
import { Eye, FileCode2, Loader2, Plus, Sparkles, Wand2 } from 'lucide-react'
import { defaultTo } from 'es-toolkit/compat'
import { isNil, isNotNil } from 'es-toolkit/predicate'
import { Button } from '@shadcn/components/ui/button.tsx'
import { Card } from '@shadcn/components/ui/card.tsx'
import { resolveDraftHtml, type I_LocalDraftItem } from '../store/useLocalDraftStore'

interface I_LocalDraftMonacoEditorProps {
  item: I_LocalDraftItem | undefined
  navigationHeight: number
  isWordWrap: boolean
  fontSize: number
  onChangeHtml: (nextHtml: string) => void
  onCreateBlank: () => void
  onCreateSample: () => void
  onSwitchToPreview: () => void
}

let monacoInitPromise: Promise<void> | null = null

function initLocalMonaco(): Promise<void> {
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
    loader.config({ monaco })
  })()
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
  onCreateBlank,
  onCreateSample,
  onSwitchToPreview,
}: I_LocalDraftMonacoEditorProps) {
  const [isMonacoReady, setIsMonacoReady] = useState(false)
  const [isDarkTheme, setIsDarkTheme] = useState(false)
  const editorInstanceRef = useRef<Parameters<OnMount>[0] | null>(null)

  useEffect(() => {
    let isCancelled = false
    void initLocalMonaco().then(() => {
      if (!isCancelled) setIsMonacoReady(true)
    })
    return () => {
      isCancelled = true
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

  const handleMount: OnMount = (editor) => {
    editorInstanceRef.current = editor
  }

  const handleFormat = () => {
    const action = editorInstanceRef.current?.getAction('editor.action.formatDocument')
    if (isNotNil(action)) void action.run()
  }

  return (
    <div
      className="w-full py-[15px]"
      style={{ height: `calc(100vh - ${navigationHeight}px)` }}
    >
      <Card className="flex h-full flex-col overflow-hidden p-0">
        {isNil(item) ? (
          <div className="flex flex-1 flex-col items-center justify-center gap-2.5 px-6 text-center">
            <FileCode2 className="size-10 text-muted-foreground/35" />
            <p className="text-sm font-medium text-foreground/85">本地草稿箱（HTML）</p>
            <p className="max-w-xs text-xs leading-relaxed text-muted-foreground">
              选择左侧一条草稿，或新建一条开始用 Monaco 编辑器编写纯静态 HTML
            </p>
            <div className="mt-2 flex flex-wrap justify-center gap-2">
              <Button type="button" size="sm" className="gap-1.5" onClick={onCreateSample}>
                <Sparkles className="size-3.5" />
                新建 HTML 示例
              </Button>
              <Button type="button" size="sm" variant="outline" className="gap-1.5" onClick={onCreateBlank}>
                <Plus className="size-3.5" />
                新建空白草稿
              </Button>
            </div>
          </div>
        ) : (
          <>
            {/* 编辑器顶条：标题 + HTML 语言标 + 字节数 + 格式化 + 切预览 */}
            <div className="flex shrink-0 items-center justify-between gap-2 border-b border-border bg-muted/45 px-3.5 py-2">
              <div className="flex min-w-0 items-center gap-2">
                <span className="shrink-0 rounded bg-primary/12 px-1.5 py-0.5 font-mono text-[10px] font-semibold text-primary">
                  HTML
                </span>
                <span className="truncate text-xs font-medium text-foreground" title={item.title}>
                  {item.title.trim() !== '' ? item.title : '未命名本地草稿'}
                </span>
                <span
                  className="shrink-0 text-[11px] text-muted-foreground tabular-nums"
                  style={{ fontFamily: 'var(--expub-code-font-family)' }}
                >
                  {formatByteLabel(html)}
                </span>
              </div>

              <div className="flex shrink-0 items-center gap-1">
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
              {!isMonacoReady ? (
                <div className="flex h-full items-center justify-center gap-2 text-xs text-muted-foreground">
                  <Loader2 className="size-4 animate-spin" />
                  <span>正在加载 Monaco 编辑器…</span>
                </div>
              ) : (
                <Editor
                  height="100%"
                  language="html"
                  path={`file:///local-draft/${item.id}.html`}
                  theme={isDarkTheme ? 'vs-dark' : 'vs'}
                  value={html}
                  onChange={(next) => onChangeHtml(defaultTo(next, ''))}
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
                    autoClosingTags: true,
                    autoClosingBrackets: 'always',
                    autoClosingQuotes: 'always',
                    formatOnPaste: true,
                    lineNumbersMinChars: 3,
                    padding: { top: 14, bottom: 14 },
                    smoothScrolling: true,
                  }}
                />
              )}
            </div>
          </>
        )}
      </Card>
    </div>
  )
}
