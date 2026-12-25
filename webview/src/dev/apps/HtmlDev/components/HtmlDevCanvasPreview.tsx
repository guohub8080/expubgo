/** @jsxImportSource react */
/**
 * 微信高级开发 / 订阅源中栏：零 iframe 原生 `<article>` 画布（O(1) 直取 `wechat/articles/<id>.json`）。
 *
 * - 与原版 PreviewArea 共用 `useArticleViewerStore`（宽度、内边距、画布色、虚线边框、
 *   `previewRefreshNonce` 重拉与滚动还原、`isRememberScroll` 浏览位置记忆、`isSvgXRay` 透视拖拽）；
 * - 即使文章位于尚未翻到的远端分页（例如经直链或全量搜索命中），也能直接 O(1) 拉取该篇正文载荷；
 * - 远端 TSX 组件通过 `__expub_rt__` 与宿主共享同一 React 与 `xrayStore` 实例，
 *   静态资源地址解析完整保留 GitHub Pages 仓库子路径。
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
  type I_DevServerArticlePayloadMeta,
} from '@guohub8080/expub-tool/protocol'
import { Alert } from '@shadcn/components/ui/alert.tsx'
import { Button } from '@shadcn/components/ui/button.tsx'
import { Empty, EmptyActions, EmptyDescription, EmptyHeader, EmptyIcon, EmptyTitle } from '@shadcn/components/ui/empty.tsx'
import XRayLayoutLayer from '@apps/ArticleViewer/components/XRayLayoutLayer'
import { useArticleViewerStore } from '@apps/ArticleViewer/store/useArticleViewerStore'
import { fetchDevServerWechatArticle } from '../services/htmlDevClient'
import type {
  I_HtmlDevEndpoint,
  T_HtmlDevConnectionStatus,
} from '../store/useHtmlDevStore'

interface I_HtmlDevCanvasPreviewProps {
  endpoint: I_HtmlDevEndpoint | null
  articleId: string | null
  articleTitle: string
  connectionStatus: T_HtmlDevConnectionStatus
  connectionError: string | null
  reconnectNonce: number
  onMetaChange: (meta: I_DevServerArticlePayloadMeta | null) => void
  onOpenConnectDialog: () => void
  onRefreshSource: () => void
}

type T_MountedPayload =
  | {
      kind: 'html'
      articleKey: string
      html: string
      css?: string
    }
  | {
      kind: 'module'
      articleKey: string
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
        <Alert variant="error" className="block space-y-2.5 p-4">
          <div className="flex items-center justify-between gap-2">
            <div className="flex items-center gap-1.5 text-xs font-semibold text-error-foreground">
              <AlertTriangle className="size-4 shrink-0" />
              <span>文章组件运行时异常</span>
            </div>
            <Button
              type="button"
              size="xs"
              variant="outline"
              onClick={() => {
                this.setState({ runtimeError: null })
                this.props.onRetry()
              }}
            >
              重新加载
            </Button>
          </div>
          <pre className="max-h-56 overflow-auto whitespace-pre-wrap break-all rounded-lg border border-border/70 bg-control p-2.5 font-mono text-[11px] leading-relaxed text-foreground">
            {this.state.runtimeError}
          </pre>
        </Alert>
      )
    }
    return this.props.children
  }
}

function defaultErrorMessage(err: Error): string {
  if (!isString(err.stack) || err.stack === '') return err.message
  return err.stack.includes(err.message) ? err.stack : `${err.message}\n${err.stack}`
}

const HOST_HTML_URL_ATTRS = ['href', 'xlink:href', 'src', 'action', 'formaction', 'poster', 'background'] as const
const HOST_DANGEROUS_DATA_RE = /^data:\s*(?:text\/html|application\/xhtml\+xml|text\/javascript|application\/javascript)/i

function stripLeadingControlAndSpaces(raw: string): string {
  let idx = 0
  while (idx < raw.length && raw.charCodeAt(idx) <= 0x20) {
    idx += 1
  }
  return raw.slice(idx)
}

function isUnsafeHostUrl(props: { rawValue: string; lowerTag: string; lowerAttr: string }): boolean {
  const normalized = stripLeadingControlAndSpaces(props.rawValue.replace(/[\t\n\r]/g, ''))
  if (/^(?:javascript|vbscript):/i.test(normalized)) return true
  if (/^data:/i.test(normalized)) {
    if (HOST_DANGEROUS_DATA_RE.test(normalized)) return true
    if (props.lowerAttr === 'action' || props.lowerAttr === 'formaction') return true
    if (
      (props.lowerAttr === 'href' || props.lowerAttr === 'xlink:href') &&
      (props.lowerTag === 'a' || props.lowerTag === 'area' || props.lowerTag === 'set' || props.lowerTag === 'animate')
    ) {
      return true
    }
  }
  return false
}

function prepareStaticHtmlForHost(props: {
  rawHtml: string
  baseUrl: string
}): string {
  const trimmed = props.rawHtml.trim()
  if (trimmed === '' || !isFunction(globalThis.DOMParser)) return trimmed
  const doc = new globalThis.DOMParser().parseFromString(trimmed, 'text/html')
  doc.body
    .querySelectorAll('script, iframe, frame, frameset, object, embed, applet, base, meta, link')
    .forEach((node) => node.remove())

  doc.body.querySelectorAll('*').forEach((el) => {
    const lowerTag = el.tagName.toLowerCase()
    for (const attr of Array.from(el.attributes)) {
      const lowerName = attr.name.toLowerCase()
      if (lowerName.startsWith('on')) {
        el.removeAttribute(attr.name)
      } else if (
        (HOST_HTML_URL_ATTRS as readonly string[]).includes(lowerName) &&
        isUnsafeHostUrl({ rawValue: attr.value, lowerTag, lowerAttr: lowerName })
      ) {
        el.removeAttribute(attr.name)
      }
    }

    if (lowerTag === 'set' || lowerTag === 'animate') {
      const targetAttrRaw = el.getAttribute('attributeName')
      if (isString(targetAttrRaw)) {
        const targetAttr = targetAttrRaw.trim().toLowerCase()
        if (targetAttr.startsWith('on')) {
          el.remove()
          return
        }
        if ((HOST_HTML_URL_ATTRS as readonly string[]).includes(targetAttr)) {
          const isBadDirect = (['to', 'from', 'by'] as const).some((k) => {
            const v = el.getAttribute(k)
            return isString(v) && isUnsafeHostUrl({ rawValue: v, lowerTag, lowerAttr: targetAttr })
          })
          const rawValues = el.getAttribute('values')
          const isBadValues =
            isString(rawValues) &&
            rawValues
              .split(';')
              .some((seg) => isUnsafeHostUrl({ rawValue: seg, lowerTag, lowerAttr: targetAttr }))
          if (isBadDirect || isBadValues) {
            el.remove()
            return
          }
        }
      }
    }
  })

  doc.body.querySelectorAll('img[data-src]').forEach((img) => {
    const dataSrc = img.getAttribute('data-src')
    if (
      isNotNil(dataSrc) &&
      isNil(img.getAttribute('src')) &&
      !isUnsafeHostUrl({ rawValue: dataSrc, lowerTag: 'img', lowerAttr: 'src' })
    ) {
      img.setAttribute('src', dataSrc)
    }
  })

  doc.body.querySelectorAll('*').forEach((el) => {
    for (const attrName of ['src', 'href', 'xlink:href'] as const) {
      const val = el.getAttribute(attrName)
      if (isString(val) && val.startsWith('/') && !val.startsWith('//')) {
        el.setAttribute(
          attrName,
          buildDevServerUrl({
            baseUrl: props.baseUrl,
            path: val,
          }),
        )
      }
    }
    const styleVal = el.getAttribute('style')
    if (isString(styleVal) && styleVal.includes('url(')) {
      const rewrittenStyle = styleVal.replace(
        /url\(\s*(["']?)(\/(?!\/)[^"')]+)\1\s*\)/gi,
        (_full, quote: string, relPath: string) => {
          const resolved = buildDevServerUrl({ baseUrl: props.baseUrl, path: relPath })
          const q = quote !== '' ? quote : '"'
          return `url(${q}${resolved}${q})`
        },
      )
      if (rewrittenStyle !== styleVal) {
        el.setAttribute('style', rewrittenStyle)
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
  meta: I_DevServerArticlePayloadMeta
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
          ? { cover: rec['cover'] as I_DevServerArticlePayloadMeta['cover'] }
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
  articleId,
  articleTitle,
  connectionStatus,
  connectionError,
  reconnectNonce,
  onMetaChange,
  onOpenConnectDialog,
  onRefreshSource,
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

  const articleKey = isNotNil(endpoint) && isNotNil(articleId) ? `${endpoint.id}::${articleId}` : ''

  useEffect(() => {
    if (isNil(endpoint) || isNil(articleId) || connectionStatus === 'error') {
      setMountedPayload(null)
      setPayloadError(null)
      setIsLoadingPayload(false)
      return
    }

    let isCancelled = false
    setIsLoadingPayload(true)
    setPayloadError(null)

    const loadAndMount = async () => {
      const res = await fetchDevServerWechatArticle({
        baseUrl: endpoint.baseUrl,
        articleId,
      })
      if (isCancelled) return
      if (!res.isOk || isNil(res.value)) {
        setPayloadError(isNotNil(res.error) ? res.error : '加载文章正文失败')
        setIsLoadingPayload(false)
        return
      }

      const payload = res.value
      if (payload.kind === 'html') {
        const preparedHtml = prepareStaticHtmlForHost({
          rawHtml: payload.html,
          baseUrl: endpoint.baseUrl,
        })
        onMetaChange(isNotNil(payload.meta) ? payload.meta : { title: articleTitle })
        setMountedPayload({
          kind: 'html',
          articleKey,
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
          setPayloadError('远端文章模块缺少默认工厂函数 createExPubHtmlDevEntry')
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
            }),
        }

        const exportedNamespace: unknown = (factoryFn as (rt: unknown) => unknown)(hostRuntime)
        const resolved = resolveFactoryModuleExport({
          exportedNamespace,
          fallbackTitle: articleTitle,
        })
        onMetaChange({
          ...payload.meta,
          ...resolved.meta,
        })
        setMountedPayload({
          kind: 'module',
          articleKey,
          EntryView: resolved.EntryView,
          css: payload.css,
        })
        setIsLoadingPayload(false)
      } catch (err) {
        if (isCancelled) return
        const detail = err instanceof Error ? defaultErrorMessage(err) : String(err)
        setPayloadError(`执行远端文章工厂失败：${detail}`)
        setIsLoadingPayload(false)
      } finally {
        URL.revokeObjectURL(blobUrl)
      }
    }

    void loadAndMount()
    return () => {
      isCancelled = true
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps -- 切换文章、点「刷新预览」或刷新来源时重新拉取正文载荷
  }, [articleKey, endpoint?.baseUrl, connectionStatus, previewRefreshNonce, reconnectNonce])

  const activePayload = isNotNil(mountedPayload) && mountedPayload.articleKey === articleKey ? mountedPayload : null

  // 同步原版 ActionPanel 的 xrayLive 来源状态
  useEffect(() => {
    if (!isSvgXRay || isNil(articleId)) {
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
  }, [isSvgXRay, articleId, isLoadingPayload, activePayload, payloadError, setXrayLive])

  // 「刷新预览」的滚动位置还原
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

  // 「浏览位置记忆」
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

  const scopeId = isNotNil(articleId) ? articleId.replace(/[^a-zA-Z0-9_-]/g, '_') : 'default'
  const scopedCssText = useMemo(() => {
    const rawCss = activePayload?.css
    if (!isString(rawCss) || rawCss.trim() === '') return null
    return `@scope ([data-expub-htmldev-scope="${scopeId}"]) {\n${rawCss}\n}`
  }, [activePayload?.css, scopeId])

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

          {/* 载荷错误提示卡 */}
          {isNotNil(payloadError) && (
            <Alert variant="error" className="mb-3 block space-y-2 p-3.5">
              <div className="flex items-center gap-1.5 text-xs font-semibold text-error-foreground">
                <AlertTriangle className="size-4 shrink-0" />
                <span>加载文章正文失败</span>
              </div>
              <pre className="max-h-56 overflow-auto whitespace-pre-wrap break-all rounded-lg border border-border/70 bg-control p-2.5 font-mono text-[11px] leading-relaxed text-foreground">
                {payloadError}
              </pre>
            </Alert>
          )}

          {isNil(endpoint) ? (
            <div className="flex min-h-[420px] items-center justify-center px-6 py-14">
              <Empty className="max-w-md border-0 bg-transparent">
                <EmptyIcon className="bg-primary/10 text-primary">
                  <Server />
                </EmptyIcon>
                <EmptyHeader>
                  <EmptyTitle>微信高级开发</EmptyTitle>
                  <EmptyDescription>
                    填入本地开发服或静态 GitHub Pages 订阅地址，即可零 iframe 直挂原生画布、分页浏览、全量搜索、XRay 框选调参与一键发送至插件。
                  </EmptyDescription>
                </EmptyHeader>
                <EmptyActions>
                  <Button type="button" size="sm" onClick={onOpenConnectDialog}>
                    <Plug className="size-3.5" />
                    <span>添加开发服 / 订阅源</span>
                  </Button>
                </EmptyActions>
              </Empty>
            </div>
          ) : connectionStatus === 'error' ? (
            <div className="flex min-h-[420px] items-center justify-center px-6 py-14">
              <Empty className="max-w-md border-0 bg-transparent">
                <EmptyIcon className="text-error-foreground">
                  <AlertTriangle />
                </EmptyIcon>
                <EmptyHeader>
                  <EmptyTitle>无法连接到 {endpoint.name}</EmptyTitle>
                  <EmptyDescription>
                    {isNotNil(connectionError) ? connectionError : `请确认 ${endpoint.baseUrl} 已启动并放行 CORS`}
                  </EmptyDescription>
                </EmptyHeader>
                <EmptyActions>
                  <Button type="button" size="sm" onClick={onRefreshSource}>
                    <RefreshCw className="size-3.5" />
                    <span>重新连接</span>
                  </Button>
                  <Button type="button" size="sm" variant="outline" onClick={onOpenConnectDialog}>
                    <span>切换或添加来源</span>
                  </Button>
                </EmptyActions>
              </Empty>
            </div>
          ) : isNil(articleId) ? (
            <div className="flex min-h-[400px] items-center justify-center px-6 py-14">
              <Empty className="max-w-sm border-0 bg-transparent">
                <EmptyIcon>
                  <Code2 />
                </EmptyIcon>
                <EmptyHeader>
                  <EmptyTitle>
                    {connectionStatus === 'connecting' ? '正在拉取账号信息与文章目录…' : '在左侧选择一篇文章'}
                  </EmptyTitle>
                </EmptyHeader>
              </Empty>
            </div>
          ) : isNil(activePayload) && isLoadingPayload ? (
            <div className="flex min-h-[400px] flex-col items-center justify-center gap-2.5 px-6 py-14 text-center text-xs text-muted-foreground">
              <Loader2 className="size-6 animate-spin text-primary" />
              <span>正在加载「{articleTitle !== '' ? articleTitle : articleId}」…</span>
            </div>
          ) : isNotNil(activePayload) ? (
            <>
              {isNotNil(scopedCssText) && <style>{scopedCssText}</style>}
              <XRayLayoutLayer isActive={isSvgXRay} rootRef={previewContentRef}>
                {activePayload.kind === 'html' ? (
                  <article
                    key={`html-${articleId}-${previewRefreshNonce}`}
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
                    key={`mod-${articleId}-${previewRefreshNonce}`}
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
                      resetKey={`${articleKey}::${previewRefreshNonce}::${reconnectNonce}`}
                      onRetry={onRefreshSource}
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
