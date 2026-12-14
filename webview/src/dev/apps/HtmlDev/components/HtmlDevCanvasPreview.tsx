/** @jsxImportSource react */
/**
 * 微信高级开发中栏：100% 对齐原 ArticleViewer PreviewArea 的零 iframe 原生 `<article>` 画布。
 *
 * - 与原版 PreviewArea 共用 `useArticleViewerStore`（宽度、内边距、画布色、虚线边框、
 *   `previewRefreshNonce` 重挂载与滚动还原、`isRememberScroll` 浏览位置记忆、`isSvgXRay` 透视拖拽）；
 * - 远端 TSX 组件通过 `__expub_rt__` 与宿主共享同一 React 与 `xrayStore` 实例，
 *   直接由右栏原版 `ActionPanel` 的「XRay 透视模式」开关与 Portal 检查器驱动。
 */
import * as ReactNamespace from 'react'
import { Component, useEffect, useMemo, useRef, useState, type ErrorInfo, type ReactNode } from 'react'
import * as ReactJsxRuntime from 'react/jsx-runtime'
import * as ReactJsxDevRuntime from 'react/jsx-dev-runtime'
import * as ReactDomNamespace from 'react-dom'
import * as ReactDomClientNamespace from 'react-dom/client'
import * as ExPubXrayNamespace from '@guohub8080/expub-tool/xray'
import { AlertTriangle, Code2, Loader2, Plug, RefreshCw, Server } from 'lucide-react'
import { has, isObject } from 'es-toolkit/compat'
import { isFunction, isNil, isNotNil, isPlainObject, isString } from 'es-toolkit/predicate'
import {
  buildDevServerUrl,
  type I_DevServerEntry,
  type I_DevServerPayloadMeta,
} from '@guohub8080/expub-tool/protocol'
import { Button } from '@shadcn/components/ui/button.tsx'
import XRayLayoutLayer from '@apps/ArticleViewer/components/XRayLayoutLayer'
import { useArticleViewerStore } from '@apps/ArticleViewer/store/useArticleViewerStore'
import { fetchDevServerEntryPayload } from '../services/htmlDevClient'
import type {
  I_HtmlDevBuildState,
  I_HtmlDevEndpoint,
  T_HtmlDevConnectionStatus,
} from '../store/useHtmlDevStore'

interface I_HtmlDevCanvasPreviewProps {
  endpoint: I_HtmlDevEndpoint | null
  entry: I_DevServerEntry | null
  ticket: string | null
  connectionStatus: T_HtmlDevConnectionStatus
  connectionError: string | null
  buildState: I_HtmlDevBuildState
  hotUpdateNonce: number
  onMetaChange: (meta: I_DevServerPayloadMeta | null) => void
  onOpenConnectDialog: () => void
  onReconnect: () => void
}

type T_MountedPayload =
  | {
      kind: 'html'
      entryKey: string
      html: string
      css?: string
    }
  | {
      kind: 'module'
      entryKey: string
      EntryView: ReactNamespace.ComponentType
      css?: string
    }

interface I_ErrorBoundaryProps {
  resetKey: string
  onRetry: () => void
  children: ReactNode
}

interface I_ErrorBoundaryState {
  runtimeError: string | null
}

class CanvasRuntimeErrorBoundary extends Component<I_ErrorBoundaryProps, I_ErrorBoundaryState> {
  constructor(props: I_ErrorBoundaryProps) {
    super(props)
    this.state = { runtimeError: null }
  }

  static getDerivedStateFromError(error: unknown): I_ErrorBoundaryState {
    const message = error instanceof Error ? defaultErrorMessage(error) : String(error)
    return { runtimeError: message }
  }

  override componentDidUpdate(prevProps: I_ErrorBoundaryProps): void {
    if (prevProps.resetKey !== this.props.resetKey && isNotNil(this.state.runtimeError)) {
      this.setState({ runtimeError: null })
    }
  }

  override componentDidCatch(_error: unknown, _info: ErrorInfo): void {
    // 已由 getDerivedStateFromError 接管画布提示
  }

  override render(): ReactNode {
    if (isNotNil(this.state.runtimeError)) {
      return (
        <div className="space-y-2.5 rounded-xl border border-rose-500/30 bg-rose-950/90 p-4 text-xs text-rose-100">
          <div className="flex items-center justify-between gap-2">
            <div className="flex items-center gap-1.5 font-semibold text-rose-300">
              <AlertTriangle className="size-4 shrink-0" />
              <span>条目组件运行时异常</span>
            </div>
            <Button
              type="button"
              size="sm"
              variant="secondary"
              className="h-6 px-2 text-[11px]"
              onClick={() => {
                this.setState({ runtimeError: null })
                this.props.onRetry()
              }}
            >
              重新挂载
            </Button>
          </div>
          <pre className="max-h-56 overflow-auto whitespace-pre-wrap break-all font-mono text-[11px] leading-relaxed text-rose-100/95">
            {this.state.runtimeError}
          </pre>
        </div>
      )
    }
    return this.props.children
  }
}

function defaultErrorMessage(err: Error): string {
  if (!isString(err.stack) || err.stack === '') return err.message
  return err.stack.includes(err.message) ? err.stack : `${err.message}\n${err.stack}`
}

function prepareStaticHtmlForHost(props: {
  rawHtml: string
  baseUrl: string
  ticket?: string
}): string {
  const trimmed = props.rawHtml.trim()
  if (trimmed === '' || !isFunction(globalThis.DOMParser)) return trimmed
  const doc = new globalThis.DOMParser().parseFromString(trimmed, 'text/html')
  doc.body.querySelectorAll('script, iframe, object, embed').forEach((node) => node.remove())
  doc.body.querySelectorAll('*').forEach((el) => {
    for (const attr of Array.from(el.attributes)) {
      if (attr.name.toLowerCase().startsWith('on')) el.removeAttribute(attr.name)
    }
  })
  doc.body.querySelectorAll('img[data-src]').forEach((img) => {
    const dataSrc = img.getAttribute('data-src')
    if (isNotNil(dataSrc) && isNil(img.getAttribute('src'))) {
      img.setAttribute('src', dataSrc)
    }
  })
  doc.body.querySelectorAll('[src], [href]').forEach((el) => {
    for (const attrName of ['src', 'href'] as const) {
      const val = el.getAttribute(attrName)
      if (isString(val) && val.startsWith('/') && !val.startsWith('//')) {
        el.setAttribute(
          attrName,
          buildDevServerUrl({
            baseUrl: props.baseUrl,
            path: val,
            ticket: props.ticket,
          }),
        )
      }
    }
  })
  return doc.body.innerHTML
}

function resolveFactoryModuleExport(props: {
  exportedNamespace: unknown
  fallbackTitle: string
}): {
  EntryView: ReactNamespace.ComponentType
  meta: I_DevServerPayloadMeta
} {
  const ns = props.exportedNamespace
  const unwrapped = isObject(ns) && has(ns, 'default') ? (ns as { default: unknown }).default : ns

  if (isObject(unwrapped) && has(unwrapped, 'jsx') && isNotNil((unwrapped as { jsx: unknown }).jsx)) {
    const rec = unwrapped as Record<string, unknown>
    const rawJsx = rec['jsx']
    const EntryView: ReactNamespace.ComponentType = isFunction(rawJsx)
      ? (rawJsx as ReactNamespace.ComponentType)
      : () => rawJsx as ReactNode
    return {
      EntryView,
      meta: {
        title: isString(rec['title']) && rec['title'].trim() !== '' ? rec['title'] : props.fallbackTitle,
        ...(isString(rec['subtitle']) ? { subtitle: rec['subtitle'] } : {}),
        ...(isString(rec['author']) ? { author: rec['author'] } : {}),
        ...(isPlainObject(rec['cover']) && isString((rec['cover'] as Record<string, unknown>)['url'])
          ? { cover: rec['cover'] as I_DevServerPayloadMeta['cover'] }
          : {}),
      },
    }
  }

  if (isFunction(unwrapped)) {
    const nsRec = isPlainObject(ns) ? ns : null
    return {
      EntryView: unwrapped as ReactNamespace.ComponentType,
      meta: {
        title:
          isNotNil(nsRec) && isString(nsRec['title']) && nsRec['title'].trim() !== ''
            ? nsRec['title']
            : props.fallbackTitle,
        ...(isNotNil(nsRec) && isString(nsRec['subtitle']) ? { subtitle: nsRec['subtitle'] } : {}),
      },
    }
  }

  const StaticNodeView: ReactNamespace.ComponentType = () => unwrapped as ReactNode
  return {
    EntryView: StaticNodeView,
    meta: { title: props.fallbackTitle },
  }
}

export default function HtmlDevCanvasPreview({
  endpoint,
  entry,
  ticket,
  connectionStatus,
  connectionError,
  buildState,
  hotUpdateNonce,
  onMetaChange,
  onOpenConnectDialog,
  onReconnect,
}: I_HtmlDevCanvasPreviewProps) {
  const {
    previewWidth,
    previewPadding,
    previewBorderColor,
    previewBackgroundColor,
    previewContentRef,
    previewRefreshNonce,
    isSvgXRay,
    setXrayLive,
    previewScrollRestore,
    setPreviewScrollRestore,
    isRememberScroll,
    rememberedScrollPos,
    setRememberedScrollPos,
  } = useArticleViewerStore()

  const [mountedPayload, setMountedPayload] = useState<T_MountedPayload | null>(null)
  const [isLoadingPayload, setIsLoadingPayload] = useState(false)
  const [payloadError, setPayloadError] = useState<string | null>(null)

  const entryKey = isNotNil(endpoint) && isNotNil(entry) ? `${endpoint.id}::${entry.id}` : ''

  useEffect(() => {
    if (isNil(endpoint) || isNil(entry) || connectionStatus === 'error') {
      setMountedPayload(null)
      setPayloadError(null)
      setIsLoadingPayload(false)
      return
    }

    let isCancelled = false
    setIsLoadingPayload(true)
    setPayloadError(null)

    const loadAndMount = async () => {
      const res = await fetchDevServerEntryPayload({
        baseUrl: endpoint.baseUrl,
        entryId: entry.id,
        payloadPath: entry.payloadPath,
        token: endpoint.token,
        ticket: isNotNil(ticket) ? ticket : void 0,
      })
      if (isCancelled) return
      if (!res.isOk || isNil(res.value)) {
        setPayloadError(isNotNil(res.error) ? res.error : '加载条目内容失败')
        setIsLoadingPayload(false)
        return
      }

      const payload = res.value
      if (payload.kind === 'html') {
        const preparedHtml = prepareStaticHtmlForHost({
          rawHtml: payload.html,
          baseUrl: endpoint.baseUrl,
          ticket: isNotNil(ticket) ? ticket : void 0,
        })
        onMetaChange(isNotNil(payload.meta) ? payload.meta : { title: entry.title })
        setMountedPayload({
          kind: 'html',
          entryKey,
          html: preparedHtml,
          css: payload.css,
        })
        setIsLoadingPayload(false)
        return
      }

      const blobUrl = URL.createObjectURL(new Blob([payload.factoryCode], { type: 'text/javascript' }))
      try {
        const imported = (await import(/* @vite-ignore */ blobUrl)) as { default?: unknown }
        if (isCancelled) return
        const factoryFn = imported.default
        if (!isFunction(factoryFn)) {
          setPayloadError('远端条目模块缺少默认工厂函数 createExPubHtmlDevEntry')
          setIsLoadingPayload(false)
          return
        }

        const hostRuntime = {
          react: ReactNamespace,
          jsxRuntime: ReactJsxRuntime,
          jsxDevRuntime: ReactJsxDevRuntime,
          reactDom: ReactDomNamespace,
          reactDomClient: ReactDomClientNamespace,
          xray: ExPubXrayNamespace,
          resolveAsset: (assetPath: string) =>
            buildDevServerUrl({
              baseUrl: endpoint.baseUrl,
              path: assetPath,
              ticket: isNotNil(ticket) ? ticket : void 0,
            }),
        }

        const exportedNamespace: unknown = (factoryFn as (rt: unknown) => unknown)(hostRuntime)
        const resolved = resolveFactoryModuleExport({
          exportedNamespace,
          fallbackTitle: entry.title,
        })
        onMetaChange({
          ...payload.meta,
          ...resolved.meta,
        })
        setMountedPayload({
          kind: 'module',
          entryKey,
          EntryView: resolved.EntryView,
          css: payload.css,
        })
        setIsLoadingPayload(false)
      } catch (err) {
        if (isCancelled) return
        const detail = err instanceof Error ? defaultErrorMessage(err) : String(err)
        setPayloadError(`执行远端条目工厂失败：${detail}`)
        setIsLoadingPayload(false)
      } finally {
        URL.revokeObjectURL(blobUrl)
      }
    }

    void loadAndMount()
    return () => {
      isCancelled = true
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps -- 切换条目、点「刷新预览」或收到服务端文件变更时重新拉取编译载荷
  }, [entryKey, endpoint?.baseUrl, endpoint?.token, ticket, connectionStatus, previewRefreshNonce, hotUpdateNonce])

  const activePayload = isNotNil(mountedPayload) && mountedPayload.entryKey === entryKey ? mountedPayload : null

  // 同步原版 ActionPanel 的 xrayLive 来源状态（开启 XRay 透视模式时提示当前是活组件还是纯静态 HTML）
  useEffect(() => {
    if (!isSvgXRay || isNil(entry)) {
      setXrayLive((prev) => (prev.state === 'off' ? prev : { state: 'off', message: '' }))
      return
    }
    if (isLoadingPayload && isNil(activePayload)) {
      setXrayLive({ state: 'loading', message: '' })
      return
    }
    if (isNotNil(payloadError)) {
      setXrayLive({ state: 'static', message: payloadError })
      return
    }
    if (activePayload?.kind === 'module') {
      setXrayLive({ state: 'live', message: '' })
    } else {
      setXrayLive({ state: 'static', message: '' })
    }
  }, [isSvgXRay, entry, isLoadingPayload, activePayload, payloadError, setXrayLive])

  // 「刷新预览」的滚动位置还原（与原版 PreviewArea 完全一致）
  const lastNonceRef = useRef(previewRefreshNonce)
  useEffect(() => {
    if (lastNonceRef.current === previewRefreshNonce) return
    lastNonceRef.current = previewRefreshNonce
    const y = previewScrollRestore
    if (isNil(y)) return
    const started = Date.now()
    const tryScroll = () => {
      const isTallEnough = document.documentElement.scrollHeight >= y + window.innerHeight
      if (isTallEnough || Date.now() - started > 10000) {
        window.scrollTo({ top: y })
        setPreviewScrollRestore(null)
      } else {
        requestAnimationFrame(tryScroll)
      }
    }
    requestAnimationFrame(tryScroll)
    // eslint-disable-next-line react-hooks/exhaustive-deps -- 仅在 nonce 变化那一拍消费还原位
  }, [previewRefreshNonce])

  // 「浏览位置记忆」（与原版 PreviewArea 完全一致）
  const suppressSaveUntilRef = useRef(0)
  useEffect(() => {
    if (isRememberScroll) suppressSaveUntilRef.current = Date.now() + 3500
  }, [isRememberScroll])
  const lastSaveRef = useRef(0)
  useEffect(() => {
    if (!isRememberScroll) return
    const onScroll = () => {
      if (Date.now() < suppressSaveUntilRef.current) return
      if (document.documentElement.scrollHeight - window.innerHeight < 400) return
      const now = Date.now()
      if (now - lastSaveRef.current < 300) return
      lastSaveRef.current = now
      setRememberedScrollPos(window.scrollY)
    }
    window.addEventListener('scroll', onScroll, { passive: true })
    return () => window.removeEventListener('scroll', onScroll)
  }, [isRememberScroll, setRememberedScrollPos])

  const rememberedPosRef = useRef(rememberedScrollPos)
  rememberedPosRef.current = rememberedScrollPos
  useEffect(() => {
    if (!isRememberScroll) return
    let isCollapsed = true
    const timer = setInterval(() => {
      const maxScroll = document.documentElement.scrollHeight - window.innerHeight
      if (maxScroll < 400) {
        isCollapsed = true
        return
      }
      if (!isCollapsed) return
      isCollapsed = false
      const target = rememberedPosRef.current
      if (window.scrollY < 50 && target > 50) {
        window.scrollTo({ top: Math.min(target, maxScroll) })
      }
    }, 300)
    return () => clearInterval(timer)
  }, [isRememberScroll])

  const scopeId = isNotNil(entry) ? entry.id.replace(/[^a-zA-Z0-9_-]/g, '_') : 'default'
  const scopedCssText = useMemo(() => {
    const rawCss = activePayload?.css
    if (!isString(rawCss) || rawCss.trim() === '') return null
    return `@scope ([data-expub-htmldev-scope="${scopeId}"]) {\n${rawCss}\n}`
  }, [activePayload?.css, scopeId])

  const isCurrentBuildError =
    buildState.status === 'error' &&
    isNotNil(buildState.error) &&
    (isNil(buildState.entryId) || buildState.entryId === entry?.id)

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
          {/* 动态虚线内容边框（与原版 PreviewArea 完全同源） */}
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

          {/* 编译或载荷错误提示卡 */}
          {(isCurrentBuildError || isNotNil(payloadError)) && (
            <div className="mb-3 rounded-xl border border-rose-500/35 bg-rose-950/92 p-3.5 text-xs text-rose-100 shadow-lg backdrop-blur-md">
              <div className="flex items-center gap-1.5 font-semibold text-rose-300">
                <AlertTriangle className="size-4 shrink-0" />
                <span>{isCurrentBuildError ? '开发服务器编译错误' : '加载开发条目失败'}</span>
              </div>
              <pre className="mt-2 max-h-56 overflow-auto whitespace-pre-wrap break-all font-mono text-[11px] leading-relaxed text-rose-100/95">
                {isCurrentBuildError && isNotNil(buildState.error)
                  ? `${buildState.error.message}${
                      isNotNil(buildState.error.frame) ? `\n\n${buildState.error.frame}` : ''
                    }`
                  : payloadError}
              </pre>
            </div>
          )}

          {isNil(endpoint) ? (
            <div className="flex min-h-[420px] flex-col items-center justify-center gap-3 px-6 py-14 text-center">
              <div className="flex size-12 items-center justify-center rounded-2xl bg-primary/10 text-primary">
                <Server className="size-6" />
              </div>
              <div className="space-y-1">
                <p className="text-base font-semibold text-foreground">微信高级开发</p>
                <p className="max-w-sm text-xs leading-relaxed text-muted-foreground">
                  自行启动本地或远程开发服务器，在 ExPubGo 中填入地址即可零 iframe 直挂原生画布、实时热更新、XRay 框选调参与一键发送至插件。
                </p>
              </div>
              <Button type="button" size="sm" className="mt-1 gap-1.5 text-xs" onClick={onOpenConnectDialog}>
                <Plug className="size-3.5" />
                <span>连接开发服务器</span>
              </Button>
            </div>
          ) : connectionStatus === 'error' ? (
            <div className="flex min-h-[420px] flex-col items-center justify-center gap-3 px-6 py-14 text-center">
              <AlertTriangle className="size-9 text-destructive/75" />
              <div className="space-y-1">
                <p className="text-sm font-medium text-foreground">无法连接到 {endpoint.name}</p>
                <p className="max-w-sm text-xs leading-relaxed text-muted-foreground">
                  {isNotNil(connectionError) ? connectionError : `请确认 ${endpoint.baseUrl} 已启动并放行 CORS`}
                </p>
              </div>
              <div className="flex items-center gap-2 pt-1">
                <Button type="button" size="sm" className="gap-1.5 text-xs" onClick={onReconnect}>
                  <RefreshCw className="size-3.5" />
                  <span>重新连接</span>
                </Button>
                <Button type="button" size="sm" variant="outline" className="text-xs" onClick={onOpenConnectDialog}>
                  <span>切换或添加服务器</span>
                </Button>
              </div>
            </div>
          ) : isNil(entry) ? (
            <div className="flex min-h-[400px] flex-col items-center justify-center gap-2 px-6 py-14 text-center">
              <Code2 className="size-9 text-muted-foreground/35" />
              <p className="text-sm font-medium text-foreground/85">
                {connectionStatus === 'connecting' ? '正在握手并拉取文章列表…' : '在左侧选择一篇文章'}
              </p>
            </div>
          ) : isNil(activePayload) && isLoadingPayload ? (
            <div className="flex min-h-[400px] flex-col items-center justify-center gap-2.5 px-6 py-14 text-center text-xs text-muted-foreground">
              <Loader2 className="size-6 animate-spin text-primary" />
              <span>正在从开发服务器编译并挂载「{entry.title}」…</span>
            </div>
          ) : isNotNil(activePayload) ? (
            <>
              {isNotNil(scopedCssText) && <style>{scopedCssText}</style>}
              <XRayLayoutLayer isActive={isSvgXRay} rootRef={previewContentRef}>
                {activePayload.kind === 'html' ? (
                  <article
                    key={`html-${entry.id}-${previewRefreshNonce}`}
                    ref={previewContentRef}
                    data-expub-htmldev-scope={scopeId}
                    className="prose prose-slate dark:prose-invert max-w-none"
                    style={{
                      width: '100%',
                      boxSizing: 'border-box',
                      overflowWrap: 'break-word',
                    }}
                    dangerouslySetInnerHTML={{ __html: activePayload.html }}
                  />
                ) : (
                  <article
                    key={`mod-${entry.id}-${previewRefreshNonce}`}
                    ref={previewContentRef}
                    data-expub-htmldev-scope={scopeId}
                    className="prose prose-slate dark:prose-invert max-w-none"
                    style={{
                      width: '100%',
                      boxSizing: 'border-box',
                      overflowWrap: 'break-word',
                    }}
                  >
                    <CanvasRuntimeErrorBoundary
                      resetKey={`${entryKey}::${previewRefreshNonce}::${hotUpdateNonce}`}
                      onRetry={onReconnect}
                    >
                      <activePayload.EntryView />
                    </CanvasRuntimeErrorBoundary>
                  </article>
                )}
              </XRayLayoutLayer>
            </>
          ) : null}
        </div>
      </div>
    </div>
  )
}
