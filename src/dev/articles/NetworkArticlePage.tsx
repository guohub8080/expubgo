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
import React, { useEffect, useMemo, useRef, useState } from 'react'
import { useParams, Link } from 'react-router'
import { Loader2, Unplug, Settings, RefreshCw } from 'lucide-react'
import { useAtomValue } from 'jotai'
import { isNotNil, isNil, isPlainObject, isString } from 'es-toolkit/predicate'
import { defaultTo } from 'es-toolkit/compat'
import { sendExPubPlatform } from '@guohub8080/expub-tool/protocol'
import { useExPubHeight, useExPubMeta } from '@guohub8080/expub-tool/protocol-hook'
import {
  useNetworkManifests,
  useNetworkSources,
  resolveNetworkArticle,
  refreshNetworkSources,
} from '@dev/articles/networkSources'
import { patchNetworkArticle, ArticleData } from '@dev/articles/articlesLoader'
import { platformAtom } from '@apps/ArticleViewer/store/useArticleViewerStore'
import { platformLabel } from '@apps/ArticleViewer/platforms'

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
  const articlePlatformKeys = articlePlatforms.map((p) => isString(p) ? p : p.key)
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

  // 平台切换：iframe 加载后发命令（含文章首载）；切平台只发命令、不改 src。
  // 命令 ack 回源页实际供值键，徽章显示实际值（回落时能和选中值区分）。
  useEffect(() => {
    if (articlePlatforms.length === 0) return
    setRenderedPlatform(null)
    const iframe = iframeRef.current
    if (!iframe) return
    let cancelled = false
    let attempt = 0
    const sync = async () => {
      if (cancelled || !iframe.contentWindow) return
      const mine = ++attempt
      const ack = await sendExPubPlatform(iframe.contentWindow, { platform: activePlatform })
      if (cancelled || mine !== attempt) return
      // default 可能是文章 bundle 尚未就位（配置还没交给 mount）；此时徽章保持选中值，
      // 等文章就绪后再次切换/命令会拿到真实供值键。真实回落键（web 等）照常采用。
      if (isNotNil(ack) && ack.platform !== 'default') setRenderedPlatform(ack.platform)
    }
    void sync()
    iframe.addEventListener('load', sync)
    return () => {
      cancelled = true
      iframe.removeEventListener('load', sync)
    }
  }, [activePlatform, articlePlatforms.length, iframeSrc])

  // 源页上报订阅（协议 runtime：高度等高于内容 frame 内无滚动条，未上报回落视口高；
  //  meta 补齐 manifest 快照没覆盖的字段打进 articleMap）。origin 校验按本源清单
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
  useExPubHeight((height) => { if (height > 0) setReportedHeight(Math.ceil(height)) }, reportOptions)
  useExPubMeta((meta) => {
    if (isNil(sourceUrl) || isNil(netPublisher) || isNil(netArticle)) return
    patchNetworkArticle(sourceUrl, netPublisher, netArticle, {
      // cover 完整透传（url + 可选 crops 两种形态都兼容，结构以 ArticleMeta 声明为准）
      ...(isPlainObject(meta.cover) ? { cover: meta.cover as ArticleData['cover'] } : {}),
      ...(isString(meta.subtitle) ? { subtitle: meta.subtitle } : {}),
      ...(isString(meta.title) ? { title: meta.title } : {}),
      ...(Array.isArray(meta.tag) ? { tag: meta.tag as string[] } : {}),
    })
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
      />
      {articlePlatforms.length > 0 && (
        <div className="pointer-events-none absolute right-2 top-2 z-10 rounded-full bg-black/55 px-2.5 py-1 text-xs font-medium text-white shadow-sm">
          {platformLabel(displayedPlatform)}
        </div>
      )}
    </div>
  )
}
