/** @jsxImportSource react */
/**
 * 网络源文章渲染页（网络连接制度）
 *
 * 挂在 /view/:netPublisher/:netArticle 参数路由上（位于本地静态文章路由之后，
 * react-router 静态段优先——本地文章不受影响，未命中的落到这里查网络源）。
 *
 * 渲染方式：iframe 直接指向源端编译好的文章 HTML（样式完全隔离、SVG 动画照常）。
 * 刷新后直达该 URL 时 manifest 缓存为空 → 挂载时重连全部已存源后自动解析。
 */
import React, { useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react'
import { useParams, Link } from 'react-router'
import { Loader2, Unplug, Settings, RefreshCw } from 'lucide-react'
import toast from 'react-hot-toast'
import { useAtomValue, useSetAtom } from 'jotai'
import { isNotNil, isNil, isPlainObject, isString } from 'es-toolkit/predicate'
import { defaultTo } from 'es-toolkit/compat'
import {
  sendExPubPlatform, sendExPubSvgClock, sendExPubTouchBridge, requestExPubHtml,
  type I_ImgClickEvent,
} from '@guohub8080/expub-tool/protocol'
import { useExPubHeight, useExPubMeta, useExPubImgClick } from '@guohub8080/expub-tool/protocol-hook'
import {
  useNetworkManifests,
  useNetworkSources,
  resolveNetworkArticle,
  refreshNetworkSources,
} from '@dev/articles/networkSources'
import { patchNetworkArticle, ArticleData } from '@dev/articles/articlesLoader'
import { platformAtom, svgMouseBridgeAtom } from '@apps/ArticleViewer/store/useArticleViewerStore'
import { platformLabel } from '@apps/ArticleViewer/platforms'
import {
  networkArticleEndpointAtom,
  type NetworkArticleEndpoint,
} from '@dev/articles/networkArticleEndpoint'

/** 命令往返的超时预算（含等源页就绪的时间）；取 HTML 是重活，预算放宽 */
const COMMAND_TIMEOUT_MS = 5000
const HTML_TIMEOUT_MS = 15000
/** load 之后等源页 runtime 露面的上限（实测 load 不等源页脚本的顶层 await，runtime 可能晚于 load 挂载） */
const RUNTIME_ALIVE_WAIT_MS = 3000

export default function NetworkArticlePage() {
  const { netPublisher, netArticle } = useParams()
  const manifests = useNetworkManifests()
  const sources = useNetworkSources() // 订阅驱动：atomWithStorage 只有订阅者拿到 hydrated 值
  const [reconnecting, setReconnecting] = useState(false)

  const hasAnyManifest = Object.keys(manifests).length > 0
  // manifest 为空且存在已存源（刷新直达）时只自动重连一轮：失败不再自动重试，
  // 交给页面上的「重新连接」手动触发——否则 reconnecting 从 true 回落 false 会
  // 再次满足条件，形成无限刷新 + 失败 toast 循环
  const autoReconnectTriedRef = useRef(false)
  useEffect(() => {
    if (hasAnyManifest || sources.length === 0 || autoReconnectTriedRef.current) return
    autoReconnectTriedRef.current = true
    setReconnecting(true)
    refreshNetworkSources(sources).finally(() => setReconnecting(false))
  }, [hasAnyManifest, sources])

  const resolved = useMemo(
    () => (netPublisher && netArticle ? resolveNetworkArticle(netPublisher, netArticle) : null),
    // manifests 是故意依赖：重连写入 atom 后据此重算（eslint 误报为多余）
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [netPublisher, netArticle, manifests],
  )
  const url = defaultTo(resolved?.url, null)
  const sourceUrl = defaultTo(resolved?.sourceUrl, null)
  // 平台变体：URL 里的 ?platform= 只做首载种子（避免首屏默认版闪一下）；切换走
  // expub-article-platform 命令，不重载 iframe。因此 src 只在文章 URL 变化时重算。
  const platform = useAtomValue(platformAtom)
  const articlePlatforms = defaultTo(resolved?.article.platforms, [])
  const articlePlatformKeys = articlePlatforms.map((p) => p.key)
  const activePlatform = articlePlatformKeys.includes(platform) ? platform : defaultTo(articlePlatformKeys[0], '')
  const iframeRef = useRef<HTMLIFrameElement>(null)
  const [renderedPlatform, setRenderedPlatform] = useState<string | null>(null)
  const iframeSrc = useMemo(() => {
    if (isNil(resolved)) return ''
    if (activePlatform === '') return resolved.url
    const separator = resolved.url.includes('?') ? '&' : '?'
    return `${resolved.url}${separator}platform=${encodeURIComponent(activePlatform)}`
    // 平台变化不重算 src：用命令切换，避免整页重载；activePlatform 只作首载种子
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [resolved?.url])

  // ── 协议端点：本组件是 iframe 属主，也是壳子与源页对话的唯一入口 ──
  // contentWindow、加载就绪、上报订阅都收在这里，经 networkArticleEndpointAtom 发布；
  // 面板只调方法，不再 querySelector('iframe')、不再各自监听 load 与 DOM 变化。
  // 就绪分两级，src 一变（commit 期）两级一起复位，刷新预览 / 换文章按 key 重挂载天然归零：
  // ① loaded：iframe 的 load 事件。注意 load 不等源页脚本里的顶层 await——
  // ② runtimeAlive：源页协议 runtime 露面（挂载后必发首条上报，高度上报每篇非空文章都有）。
  //    源页异步启动（await import / 懒挂载）时 load 先到、监听后挂，只看 load 发命令必丢包
  const loadedRef = useRef(false)
  const loadedWaitersRef = useRef(new Set<() => void>())
  const runtimeAliveRef = useRef(false)
  const runtimeAliveWaitersRef = useRef(new Set<() => void>())
  const loadedListenersRef = useRef(new Set<() => void>())
  const imgClickHandlersRef = useRef(new Set<(report: I_ImgClickEvent) => void>())
  useLayoutEffect(() => {
    loadedRef.current = false
    runtimeAliveRef.current = false
  }, [iframeSrc])
  const markLoaded = useCallback(() => {
    loadedRef.current = true
    loadedWaitersRef.current.forEach((waiter) => waiter())
    loadedListenersRef.current.forEach((listener) => listener())
  }, [])
  const markRuntimeAlive = useCallback(() => {
    if (runtimeAliveRef.current) return
    runtimeAliveRef.current = true
    runtimeAliveWaitersRef.current.forEach((waiter) => waiter())
  }, [])
  const { endpoint, sendWhenLoaded, isLoaded } = useMemo(() => {
    /** 等一个条件成立；等不到（超时）按 false 收场。条件翻真时由标记函数逐个点名 */
    const waitFor = (isReady: () => boolean, waiters: Set<() => void>, timeoutMs: number): Promise<boolean> =>
      new Promise((resolve) => {
        if (isReady()) {
          resolve(true)
          return
        }
        const finish = (ready: boolean): void => {
          clearTimeout(timer)
          waiters.delete(waiter)
          resolve(ready)
        }
        const waiter = (): void => finish(true)
        const timer = setTimeout(() => finish(false), timeoutMs)
        waiters.add(waiter)
      })
    /** 先等就绪再发命令：load 之前发必丢（文档还没到）；load 之后 runtime 未露面发也可能丢
     *  （监听没挂）。露面最多等一小段——等不到的是不带 runtime 的静态源 / 旧源，到点照发一次，
     *  由调用方按超时处理（与接入端点之前的行为一致）。等待耗时计入同一段超时预算 */
    async function sendWhenLoaded<T>(
      timeoutMs: number,
      post: (sourceWindow: Window, budgetMs: number) => Promise<T | null>,
    ): Promise<T | null> {
      const deadline = Date.now() + timeoutMs
      if (!(await waitFor(() => loadedRef.current, loadedWaitersRef.current, timeoutMs))) return null
      await waitFor(
        () => runtimeAliveRef.current,
        runtimeAliveWaitersRef.current,
        Math.min(Math.max(deadline - Date.now(), 0), RUNTIME_ALIVE_WAIT_MS),
      )
      const sourceWindow = iframeRef.current?.contentWindow
      const budgetMs = deadline - Date.now()
      if (!sourceWindow || budgetMs <= 0) return null
      return post(sourceWindow, budgetMs)
    }
    const endpoint: NetworkArticleEndpoint = {
      onLoaded: (listener) => {
        loadedListenersRef.current.add(listener)
        return () => { loadedListenersRef.current.delete(listener) }
      },
      freezeSvgClock: (sec) => sendWhenLoaded(COMMAND_TIMEOUT_MS, (sourceWindow, budgetMs) =>
        sendExPubSvgClock(sourceWindow, { action: 'freeze', sec }, { timeoutMs: budgetMs })),
      unfreezeSvgClock: () => sendWhenLoaded(COMMAND_TIMEOUT_MS, (sourceWindow, budgetMs) =>
        sendExPubSvgClock(sourceWindow, { action: 'unfreeze' }, { timeoutMs: budgetMs })),
      setTouchBridge: (enabled) => sendWhenLoaded(COMMAND_TIMEOUT_MS, (sourceWindow, budgetMs) =>
        sendExPubTouchBridge(sourceWindow, { enabled }, { timeoutMs: budgetMs })),
      requestHtml: (timeoutMs) => sendWhenLoaded(defaultTo(timeoutMs, HTML_TIMEOUT_MS), (sourceWindow, budgetMs) =>
        requestExPubHtml(sourceWindow, { timeoutMs: budgetMs })),
      subscribeImgClick: (handler) => {
        imgClickHandlersRef.current.add(handler)
        return () => { imgClickHandlersRef.current.delete(handler) }
      },
    }
    return { endpoint, sendWhenLoaded, isLoaded: () => loadedRef.current }
  }, [])

  // 发布端点：解析出源页地址才有可对话的对象；地址消失 / 卸载即撤
  const setEndpoint = useSetAtom(networkArticleEndpointAtom)
  useEffect(() => {
    if (isNil(url)) return
    setEndpoint(endpoint)
    return () => setEndpoint((current) => (current === endpoint ? null : current))
  }, [endpoint, setEndpoint, url])

  // 平台切换：源页加载完成后发命令（含文章首载）；切平台只发命令、不改 src。
  // 命令 ack 回源页实际供值键，徽章显示实际值（回落时能和选中值区分）。
  useEffect(() => {
    if (articlePlatforms.length === 0) return
    setRenderedPlatform(null)
    let cancelled = false
    let attempt = 0
    const sync = async () => {
      if (cancelled) return
      const mine = ++attempt
      const ack = await sendWhenLoaded(COMMAND_TIMEOUT_MS, (sourceWindow, budgetMs) =>
        sendExPubPlatform(sourceWindow, { platform: activePlatform }, { timeoutMs: budgetMs }))
      if (cancelled || mine !== attempt) return
      // default 可能是文章 bundle 尚未就位（配置还没交给 mount）；此时徽章保持选中值，
      // 等文章就绪后再次切换/命令会拿到真实供值键。真实回落键（web 等）照常采用。
      if (isNotNil(ack) && ack.platform !== 'default') setRenderedPlatform(ack.platform)
    }
    if (isLoaded()) void sync()
    const unsubscribe = endpoint.onLoaded(sync)
    return () => {
      cancelled = true
      unsubscribe()
    }
  }, [activePlatform, articlePlatforms.length, iframeSrc, endpoint, sendWhenLoaded, isLoaded])

  // 触摸桥开关同步给源页（宽屏鼠标语义选择：click 原生 / 合成 touch）。源页 runtime 以
  // 「桥关闭」起步，所以每次源页加载完都要同步一次：刷新预览 / 换文章换了新文档，
  // 不同步就是开关显示生效、源页实际没桥。ack 超时（旧源不支持）只在开启时提示一次
  const svgMouseBridge = useAtomValue(svgMouseBridgeAtom)
  useEffect(() => {
    let cancelled = false
    let attempt = 0
    let warned = false
    const sync = async () => {
      if (cancelled) return
      const mine = ++attempt
      const ack = await endpoint.setTouchBridge(svgMouseBridge)
      if (cancelled || mine !== attempt) return
      if (ack === null && svgMouseBridge && !warned) {
        warned = true
        toast.error('源页未响应触摸桥设置（旧源可能不支持）')
      }
    }
    if (isLoaded()) void sync()
    const unsubscribe = endpoint.onLoaded(sync)
    return () => {
      cancelled = true
      unsubscribe()
    }
  }, [endpoint, isLoaded, svgMouseBridge])

  // 卸载时放掉还在等就绪的命令（iframe 已卸下，各自按未就绪收场），不留悬挂的定时器
  useEffect(() => () => {
    loadedWaitersRef.current.forEach((waiter) => waiter())
    runtimeAliveWaitersRef.current.forEach((waiter) => waiter())
  }, [])

  // 源页上报订阅（协议 runtime：高度等高于内容 frame 内无滚动条，未上报回落视口高；
  //  meta 补齐 manifest 快照没覆盖的字段打进 articleMap）。每条上报同时是「runtime 已露面」
  // 的信号（端点发命令前等的就是它）。origin 校验按本源清单
  // （trustedOrigins 插口——协议不假设清单）；换源/换文章由 hook 按 enabled/trustedKey 重订
  const [reportedHeight, setReportedHeight] = useState<number | null>(null)
  const sourceOrigin = useMemo(() => {
    if (isNil(url)) return null
    try { return new URL(url).origin } catch { return null }
  }, [url])
  const reportOptions = {
    enabled: isNotNil(sourceOrigin) && isNotNil(sourceUrl) && isNotNil(netPublisher) && isNotNil(netArticle),
    ...(isNotNil(sourceOrigin) ? { trustedOrigins: [sourceOrigin] } : {}),
  }
  useExPubHeight((height) => {
    markRuntimeAlive()
    if (height > 0) setReportedHeight(Math.ceil(height))
  }, reportOptions)
  useExPubMeta((meta) => {
    markRuntimeAlive()
    if (isNil(sourceUrl) || isNil(netPublisher) || isNil(netArticle)) return
    patchNetworkArticle(sourceUrl, netPublisher, netArticle, {
      // cover 完整透传（url + 可选 crops 两种形态都兼容，结构以 ArticleMeta 声明为准）
      ...(isPlainObject(meta.cover) ? { cover: meta.cover as ArticleData['cover'] } : {}),
      ...(isString(meta.subtitle) ? { subtitle: meta.subtitle } : {}),
      ...(isString(meta.title) ? { title: meta.title } : {}),
      ...(Array.isArray(meta.tag) ? { tag: meta.tag as string[] } : {}),
    })
  }, reportOptions)
  // 图片点击上报：订阅与 origin 校验都在端点内，面板经 endpoint.subscribeImgClick 按需接入
  useExPubImgClick((report) => {
    markRuntimeAlive()
    imgClickHandlersRef.current.forEach((handler) => handler(report))
  }, reportOptions)

  // 换文章/换平台时清掉旧高度（等新源页重新上报）
  useEffect(() => { setReportedHeight(null) }, [iframeSrc])

  if (reconnecting && !url) {
    return (
      <div className="flex items-center justify-center gap-2 py-20 text-muted-foreground">
        <Loader2 className="size-4 animate-spin" />
        正在连接内容源…
      </div>
    )
  }

  if (!url) {
    return (
      <div className="flex flex-col items-center justify-center min-h-[60vh] px-6 text-center">
        {/* 断连图标 + 标题（与 404 页同一视觉语言） */}
        <div className="flex size-14 items-center justify-center rounded-2xl border border-border/60 bg-muted/50">
          <Unplug className="size-7 text-primary/70" />
        </div>
        <h2 className="mt-5 text-lg font-medium text-foreground/90">无法获取文章</h2>
        <p className="mt-2 max-w-md text-sm leading-relaxed text-muted-foreground">
            远程网络可能已断开或文章已被移除。
        </p>
        {/* 文章标识胶囊：核对/复制用 */}
        <code className="mt-4 rounded-md border border-border/60 bg-muted/60 px-3 py-1.5 text-xs text-muted-foreground break-all">
          {netPublisher}/{netArticle}
        </code>
        <div className="mt-8 flex items-center gap-3">
          <Link
            to="/settings/"
            className="inline-flex items-center gap-2 rounded-lg bg-primary px-4 py-2 text-sm font-medium text-primary-foreground shadow-sm transition-all hover:bg-primary/90 hover:scale-[1.03] active:scale-[0.98]"
          >
            <Settings className="size-4" />
            跳转设置
          </Link>
          <button
            onClick={() => {
              if (reconnecting) return
              setReconnecting(true)
              refreshNetworkSources(sources).finally(() => setReconnecting(false))
            }}
            disabled={reconnecting}
            className="inline-flex items-center gap-2 rounded-lg border border-border/70 bg-background/60 px-4 py-2 text-sm font-medium text-foreground/80 shadow-sm transition-all hover:bg-muted/80 hover:scale-[1.03] active:scale-[0.98] disabled:pointer-events-none disabled:opacity-50"
          >
            <RefreshCw className={reconnecting ? 'size-4 animate-spin' : 'size-4'} />
            重新连接
          </button>
        </div>
      </div>
    )
  }

  // 跨域 iframe 无法读取内容高度：源端上报前采用视口高 + 内部滚动兜底
  // 不加边框/圆角/底色包装：对齐本地文章路由的直挂形态（generateArticleRoutes 裸挂组件，无框）
  const displayedPlatform = defaultTo(renderedPlatform, activePlatform)
  return (
    <div className="relative">
      <iframe
        ref={iframeRef}
        src={iframeSrc}
        title={`${netPublisher}/${netArticle}`}
        className="w-full"
        style={{ height: isNotNil(reportedHeight) ? `${reportedHeight}px` : '75vh', minHeight: 480 }}
        loading="lazy"
        onLoad={markLoaded}
      />
      {articlePlatforms.length > 0 && (
        <div className="pointer-events-none absolute right-2 top-2 z-10 rounded-full bg-black/55 px-2.5 py-1 text-xs font-medium text-white shadow-sm">
          {platformLabel(displayedPlatform)}
        </div>
      )}
    </div>
  )
}
