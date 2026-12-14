/** @jsxImportSource react */
/**
 * html-dev 中栏：自适应高度活预览 iframe 画布。
 *
 * - 数据面 100% 复用 @guohub8080/expub-tool/protocol（subscribeExPubReports + sendExPubTouchBridge）；
 * - iframe 随源页 ResizeObserver 上报高度自动撑开，无内部双滚动条；
 * - 平台无关：既可用于微信公众号推文，也可用于邮件 HTML / SVG 交互作品 / 静态页面开发。
 */
import { useEffect, useMemo, type MutableRefObject } from 'react'
import { AlertTriangle, Code2, Plug, RefreshCw, Server } from 'lucide-react'
import { defaultTo } from 'es-toolkit/compat'
import { isNil, isNotNil } from 'es-toolkit/predicate'
import {
  buildDevServerUrl,
  sendExPubTouchBridge,
  subscribeExPubReports,
  type I_ArticleMeta,
  type I_DevServerEntry,
} from '@guohub8080/expub-tool/protocol'
import type { I_XrayEntry } from '@guohub8080/expub-tool/xray'
import { Button } from '@shadcn/components/ui/button.tsx'
import { useArticleViewerStore } from '@apps/ArticleViewer/store/useArticleViewerStore'
import { openImgPopSim } from '@apps/ArticleViewer/components/ImgPopSim/events'
import type {
  I_HtmlDevBuildState,
  I_HtmlDevEndpoint,
  T_HtmlDevConnectionStatus,
} from '../store/useHtmlDevStore'

interface I_HtmlDevIframePreviewProps {
  endpoint: I_HtmlDevEndpoint | null
  entry: I_DevServerEntry | null
  ticket: string | null
  connectionStatus: T_HtmlDevConnectionStatus
  connectionError: string | null
  buildState: I_HtmlDevBuildState
  iframeHeight: number
  refreshNonce: number
  iframeWindowRef: MutableRefObject<Window | null>
  onHeightChange: (height: number) => void
  onMetaChange: (meta: I_ArticleMeta) => void
  onXrayEntriesChange: (entries: I_XrayEntry[]) => void
  onOpenConnectDialog: () => void
  onReconnect: () => void
}

function resolveOrigin(baseUrl: string | undefined): string | null {
  if (isNil(baseUrl) || baseUrl.trim() === '') return null
  try {
    return new URL(baseUrl).origin
  } catch {
    return null
  }
}

export default function HtmlDevIframePreview({
  endpoint,
  entry,
  ticket,
  connectionStatus,
  connectionError,
  buildState,
  iframeHeight,
  refreshNonce,
  iframeWindowRef,
  onHeightChange,
  onMetaChange,
  onXrayEntriesChange,
  onOpenConnectDialog,
  onReconnect,
}: I_HtmlDevIframePreviewProps) {
  const {
    previewWidth,
    previewPadding,
    previewBorderColor,
    previewBackgroundColor,
    isSvgMouseBridge,
    isImgPopSim,
  } = useArticleViewerStore()

  const trustedOrigin = useMemo(() => resolveOrigin(endpoint?.baseUrl), [endpoint?.baseUrl])

  const iframeSrc = useMemo(() => {
    if (isNil(endpoint) || isNil(entry)) return null
    return buildDevServerUrl({
      baseUrl: endpoint.baseUrl,
      path: entry.previewPath,
      ticket: isNotNil(ticket) ? ticket : void 0,
    })
  }, [endpoint, entry, ticket])

  // 订阅来自目标预览 iframe 的标准 expub-protocol 上报
  useEffect(() => {
    if (isNil(trustedOrigin)) return
    return subscribeExPubReports({
      options: { trustedOrigins: [trustedOrigin] },
      handlers: {
        onHeight: (height) => onHeightChange(Math.max(120, Math.ceil(height))),
        onMeta: (meta) => onMetaChange(meta),
        onImgClick: ({ src, alt }) => {
          if (isImgPopSim) openImgPopSim({ src, alt })
        },
        onXrayEntries: (nextEntries) => onXrayEntriesChange(nextEntries),
      },
    })
  }, [trustedOrigin, isImgPopSim, onHeightChange, onMetaChange, onXrayEntriesChange])

  // 同步鼠标→触摸桥开关到当前活预览 iframe
  useEffect(() => {
    const win = iframeWindowRef.current
    if (isNil(win)) return
    void sendExPubTouchBridge({ sourceWindow: win, isEnabled: isSvgMouseBridge })
  }, [isSvgMouseBridge, iframeWindowRef])

  const handleIframeLoad = (iframeEl: HTMLIFrameElement | null) => {
    const win = defaultTo(iframeEl?.contentWindow, null)
    iframeWindowRef.current = win
    if (isNotNil(win)) {
      void sendExPubTouchBridge({ sourceWindow: win, isEnabled: isSvgMouseBridge })
    }
  }

  return (
    <div className="flex h-auto flex-col items-center pb-0" style={{ marginBottom: 50 }}>
      <div
        className="relative flex flex-col"
        style={{
          width: `${previewWidth}px`,
          maxWidth: '100%',
          backgroundColor: previewBackgroundColor,
          transition: 'background-color 0.3s ease-in-out, width 0.2s ease-out',
          boxShadow:
            previewBackgroundColor !== 'transparent'
              ? '0 1px 3px rgba(0,0,0,0.08), 0 4px 12px rgba(0,0,0,0.05)'
              : 'none',
        }}
      >
        <div
          className="relative"
          style={{
            padding: previewPadding,
            transition: 'padding 0.2s ease-out',
          }}
        >
          {/* 动态虚线内容边框 */}
          {previewBorderColor !== 'transparent' && (
            <svg
              style={{
                position: 'absolute',
                top: previewPadding,
                left: previewPadding,
                width: `calc(100% - ${previewPadding * 2}px)`,
                height: `calc(100% - ${previewPadding * 2}px)`,
                pointerEvents: 'none',
                overflow: 'hidden',
                zIndex: 10,
              }}
            >
              <rect
                x="1"
                y="1"
                width="calc(100% - 2px)"
                height="calc(100% - 2px)"
                fill="none"
                stroke={previewBorderColor}
                strokeWidth="2"
                strokeDasharray="8 4"
                style={{
                  animation: 'border-dash-flow 120s linear infinite',
                  transition: 'stroke 0.3s ease-in-out',
                }}
              />
            </svg>
          )}

          {/* 编译诊断错误浮层 */}
          {buildState.status === 'error' && isNotNil(buildState.error) && (
            <div className="mb-3 rounded-lg border border-destructive/35 bg-destructive/10 p-3 text-xs text-destructive">
              <div className="flex items-center gap-1.5 font-semibold">
                <AlertTriangle className="size-4 shrink-0" />
                <span>目标服务器编译报错</span>
              </div>
              <p className="mt-1 font-mono text-[11px] break-all">{buildState.error.message}</p>
              {isNotNil(buildState.error.file) && (
                <p className="mt-1 font-mono text-[10px] opacity-80">
                  {buildState.error.file}
                  {isNotNil(buildState.error.line) ? `:${buildState.error.line}` : ''}
                </p>
              )}
            </div>
          )}

          {isNil(endpoint) ? (
            <div className="flex min-h-[460px] flex-col items-center justify-center gap-3 px-6 py-12 text-center">
              <div className="flex size-12 items-center justify-center rounded-2xl bg-indigo-500/12 text-indigo-600 dark:text-indigo-400">
                <Server className="size-6" />
              </div>
              <p className="text-sm font-semibold text-foreground">HTML 高级开发（html-dev）</p>
              <p className="max-w-sm text-xs leading-relaxed text-muted-foreground">
                面向通用静态 HTML / SVG 的活组件开发工作台（微信推文、邮件 EDM、交互 SVG 均适用）。在你的工程里启动开发服务器，填写地址由 ExPubGo 主动连入即可。
              </p>
              <pre className="mt-1 w-full max-w-lg overflow-x-auto rounded-lg border border-border bg-muted/60 px-3.5 py-2.5 text-left font-mono text-[11px] leading-relaxed text-foreground/90">
{`// vite.config.ts
import { expubDevPlugin } from '@guohub8080/expub-tool/dev-server'

export default defineConfig({
  plugins: [
    react(),
    expubDevPlugin({ entriesDir: 'src/entries' }),
  ],
})`}
              </pre>
              <Button type="button" size="sm" className="mt-2 gap-1.5" onClick={onOpenConnectDialog}>
                <Plug className="size-3.5" />
                <span>连接开发服务器</span>
              </Button>
            </div>
          ) : connectionStatus === 'error' ? (
            <div className="flex min-h-[420px] flex-col items-center justify-center gap-2.5 px-6 py-12 text-center">
              <AlertTriangle className="size-9 text-destructive/75" />
              <p className="text-sm font-medium text-foreground">无法连接到 {endpoint.baseUrl}</p>
              <p className="max-w-sm text-xs leading-relaxed text-muted-foreground">
                {isNotNil(connectionError) ? connectionError : '请确认目标开发服务器已经运行'}
              </p>
              <Button type="button" size="sm" variant="outline" className="mt-2 gap-1.5" onClick={onReconnect}>
                <RefreshCw className="size-3.5" />
                <span>重新连接</span>
              </Button>
            </div>
          ) : isNil(entry) || isNil(iframeSrc) ? (
            <div className="flex min-h-[420px] flex-col items-center justify-center gap-2 px-6 py-12 text-center">
              <Code2 className="size-9 text-muted-foreground/35" />
              <p className="text-sm font-medium text-foreground/85">请选择左侧开发条目</p>
              <p className="max-w-xs text-xs text-muted-foreground">
                当前服务器暂无选中条目，在左侧列表中点击任意一项即可加载活预览
              </p>
            </div>
          ) : (
            <iframe
              key={`${endpoint.id}::${entry.id}::${refreshNonce}`}
              title={entry.title}
              src={iframeSrc}
              onLoad={(ev) => handleIframeLoad(ev.currentTarget)}
              style={{
                width: '100%',
                height: `${iframeHeight}px`,
                border: 'none',
                display: 'block',
                background: 'transparent',
              }}
            />
          )}
        </div>
      </div>
    </div>
  )
}
