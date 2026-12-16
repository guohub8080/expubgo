/** @jsxImportSource react */
/**
 * 图书开发（BookDev）：连接任意 ExPubBook 静态产物（dist-book/），
 * 零 iframe 实时预览主题、皮肤、章节图标、共享依赖与交互组件效果。
 */
import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { useLocation, useNavigate, useParams } from 'react-router'
import { defaultTo } from 'es-toolkit/compat'
import { isNil, isNotNil, isString } from 'es-toolkit/predicate'
import {
  ArrowLeft,
  BookOpen,
  ExternalLink,
  Layers,
  Plus,
  RefreshCw,
  Shield,
  ShieldCheck,
  Terminal,
  Trash2,
} from 'lucide-react'
import {
  ExPubBookReader,
  createRemoteExPubBookSource,
  resolveBookRelativeUrl,
  type ExPubBookNavigateTarget,
} from '@guohub8080/expub-suitekit/book'
import { ExPubNavbarButton, ExPubNavbarSlot } from '@guohub8080/expub-suitekit/layout'
import { BookDevIcon } from './icon'
import {
  probeExPubBookManifest,
  useBookDevStore,
  type I_BookDevProbeResult,
  type I_BookDevSource,
} from './store/useBookDevStore'

function renderSourceIcon(item: I_BookDevSource) {
  const rawIcon = item.icon
  if (isString(rawIcon) && rawIcon.trim().length > 0) {
    const trimmed = rawIcon.trim()
    if (trimmed.startsWith('<svg')) {
      return (
        <span
          className="inline-flex h-6 w-6 items-center justify-center [&>svg]:h-full [&>svg]:w-full"
          aria-hidden
          dangerouslySetInnerHTML={{ __html: trimmed }}
        />
      )
    }
    const src = resolveBookRelativeUrl({ baseUrl: item.baseUrl, relativePath: trimmed })
    return <img src={src} alt="" className="h-6 w-6 object-contain" />
  }
  return <BookOpen className="h-5 w-5 text-sky-500" />
}

function appendCacheBust(url: string, nonce: number): string {
  if (nonce <= 0) return url
  const sep = url.includes('?') ? '&' : '?'
  return `${url}${sep}_r=${nonce}`
}

function BookDevReaderView(props: {
  item: I_BookDevSource
  chapterSlug?: string
  articleSlug?: string
  onProbeSuccess: (probe: I_BookDevProbeResult) => void
}) {
  const { item, chapterSlug, articleSlug, onProbeSuccess } = props
  const navigate = useNavigate()
  const location = useLocation()
  const [reloadNonce, setReloadNonce] = useState(0)
  const [isRefreshing, setIsRefreshing] = useState(false)

  const source = useMemo(
    () =>
      createRemoteExPubBookSource({
        id: item.id,
        baseUrl: item.baseUrl,
        isRemoteModulesAllowed: item.isRemoteModulesAllowed,
        fetchImpl: (url) => {
          const targetUrl = url.includes('manifest.json')
            ? appendCacheBust(url, reloadNonce)
            : url
          return globalThis.fetch(targetUrl, { cache: 'no-store' })
        },
      }),
    [item.id, item.baseUrl, item.isRemoteModulesAllowed, reloadNonce],
  )

  const lastKeyRef = useRef<string | null>(null)
  useEffect(() => {
    const viewKey = `${item.id}:${defaultTo(chapterSlug, '')}:${defaultTo(articleSlug, '')}:${location.hash}`
    if (lastKeyRef.current === viewKey) return
    const isFirstMount = isNil(lastKeyRef.current)
    lastKeyRef.current = viewKey

    if (location.hash.length > 1) {
      const targetId = decodeURIComponent(location.hash.slice(1))
      const el = document.getElementById(targetId)
      if (isNotNil(el)) {
        el.scrollIntoView({ behavior: isFirstMount ? 'auto' : 'smooth', block: 'start' })
        return
      }
    }

    if (!isFirstMount) {
      window.scrollTo({ top: 0 })
    }
  }, [item.id, chapterSlug, articleSlug, location.hash])

  const handleNavigate = useCallback(
    (target: ExPubBookNavigateTarget) => {
      const hashPart = isNotNil(target.hash) && target.hash.length > 0 ? `#${target.hash}` : ''
      navigate(
        `/book-dev/${encodeURIComponent(item.id)}/${encodeURIComponent(target.chapterSlug)}/${encodeURIComponent(target.articleSlug)}${hashPart}`,
      )
    },
    [item.id, navigate],
  )

  const handleRefresh = useCallback(async () => {
    setIsRefreshing(true)
    try {
      const probe = await probeExPubBookManifest(item.baseUrl)
      onProbeSuccess(probe)
    } catch {
      // 刷新失败由下方 Reader 自身呈现错误提示
    } finally {
      setReloadNonce((n) => n + 1)
      setIsRefreshing(false)
    }
  }, [item.baseUrl, onProbeSuccess])

  return (
    <>
      <ExPubNavbarSlot name="actions">
        <ExPubNavbarButton
          label="返回图书开发列表"
          variant="pill"
          onClick={() => navigate('/book-dev')}
        >
          <span className="inline-flex items-center gap-1.5 text-xs">
            <ArrowLeft className="h-3.5 w-3.5" />
            <span>书源列表</span>
          </span>
        </ExPubNavbarButton>
        <ExPubNavbarButton
          label="重新拉取远端 manifest 与正文"
          variant="pill"
          onClick={() => void handleRefresh()}
          isDisabled={isRefreshing}
        >
          <span className="inline-flex items-center gap-1.5 text-xs">
            <RefreshCw className={`h-3.5 w-3.5 ${isRefreshing ? 'animate-spin' : ''}`} />
            <span>刷新书包</span>
          </span>
        </ExPubNavbarButton>
      </ExPubNavbarSlot>

      <ExPubBookReader
        key={`${item.id}:${reloadNonce}:${item.isRemoteModulesAllowed ? 'm1' : 'm0'}`}
        source={source}
        chapterSlug={chapterSlug}
        articleSlug={articleSlug}
        onNavigate={handleNavigate}
      />
    </>
  )
}

export default function BookDev() {
  const { sourceId, chapterSlug, articleSlug } = useParams()
  const navigate = useNavigate()
  const { sources, upsertFromProbe, toggleRemoteModules, removeSource } = useBookDevStore()

  const [urlInput, setUrlInput] = useState('http://127.0.0.1:4173/')
  const [labelInput, setLabelInput] = useState('')
  const [isConnecting, setIsConnecting] = useState(false)
  const [connectError, setConnectError] = useState<string | null>(null)
  const [probingId, setProbingId] = useState<string | null>(null)

  const activeItem = isNotNil(sourceId)
    ? sources.find((item) => item.id === decodeURIComponent(sourceId))
    : void 0

  const handleProbeSuccess = useCallback(
    (probe: I_BookDevProbeResult) => {
      upsertFromProbe({
        probe,
        label: activeItem?.label,
        isRemoteModulesAllowed: activeItem?.isRemoteModulesAllowed,
      })
    },
    [activeItem?.isRemoteModulesAllowed, activeItem?.label, upsertFromProbe],
  )

  // 阅读预览态：/book-dev/:sourceId/...
  if (isNotNil(sourceId)) {
    const decodedId = decodeURIComponent(sourceId)

    if (isNil(activeItem)) {
      return (
        <div className="container mx-auto max-w-2xl px-4 py-16">
          <div className="rounded-xl border border-border bg-card p-8 text-center shadow-sm">
            <p className="text-base font-medium text-foreground">
              未找到已连接的图书源：{decodedId}
            </p>
            <p className="mt-2 text-sm text-muted-foreground">
              请返回图书开发工作台重新连接对应的 ExPubBook 静态产物地址。
            </p>
            <button
              type="button"
              onClick={() => navigate('/book-dev')}
              className="mt-6 inline-flex cursor-pointer items-center gap-2 rounded-lg bg-primary px-4 py-2 text-sm font-medium text-primary-foreground transition-opacity hover:opacity-90"
            >
              <ArrowLeft className="h-4 w-4" />
              返回图书开发
            </button>
          </div>
        </div>
      )
    }

    return (
      <BookDevReaderView
        item={activeItem}
        chapterSlug={chapterSlug}
        articleSlug={articleSlug}
        onProbeSuccess={handleProbeSuccess}
      />
    )
  }

  const handleConnectSubmit = async (event: React.FormEvent) => {
    event.preventDefault()
    setConnectError(null)
    setIsConnecting(true)
    try {
      const probe = await probeExPubBookManifest(urlInput)
      const saved = upsertFromProbe({
        probe,
        label: labelInput,
        isRemoteModulesAllowed: true,
      })
      setLabelInput('')
      navigate(`/book-dev/${encodeURIComponent(saved.id)}`)
    } catch (err: unknown) {
      setConnectError(err instanceof Error ? err.message : String(err))
    } finally {
      setIsConnecting(false)
    }
  }

  const handleReprobeCard = async (item: I_BookDevSource) => {
    setConnectError(null)
    setProbingId(item.id)
    try {
      const probe = await probeExPubBookManifest(item.baseUrl)
      upsertFromProbe({
        probe,
        label: item.label,
        isRemoteModulesAllowed: item.isRemoteModulesAllowed,
      })
    } catch (err: unknown) {
      setConnectError(err instanceof Error ? err.message : String(err))
    } finally {
      setProbingId(null)
    }
  }

  return (
    <div className="container mx-auto max-w-5xl px-4 py-8 pb-20">
      {/* 顶部标题区 */}
      <div className="flex flex-wrap items-center gap-4">
        <div className="flex h-12 w-12 shrink-0 items-center justify-center rounded-xl border border-border bg-card shadow-xs">
          <BookDevIcon className="h-9 w-9" />
        </div>
        <div className="min-w-0 flex-1">
          <h1 className="text-xl font-semibold tracking-tight text-foreground">图书开发</h1>
          <p className="mt-0.5 text-sm text-muted-foreground">
            通过开发的 ExPubBook 效果预览 — 接入本地或远端静态书包（dist-book/），零 iframe 实时联动主题、皮肤与交互组件
          </p>
        </div>
      </div>

      {/* 连接新书源表单 */}
      <form
        onSubmit={(e) => void handleConnectSubmit(e)}
        className="mt-6 rounded-xl border border-border bg-card p-5 shadow-xs"
      >
        <div className="grid grid-cols-1 gap-3 md:grid-cols-[1fr_200px_auto]">
          <div>
            <label
              htmlFor="book-dev-url"
              className="mb-1.5 block text-xs font-medium text-muted-foreground"
            >
              ExPubBook 静态产物地址（含 manifest.json 的根目录）
            </label>
            <input
              id="book-dev-url"
              type="text"
              value={urlInput}
              onChange={(e) => setUrlInput(e.target.value)}
              placeholder="http://127.0.0.1:4173/ 或 https://xxx.github.io/my-book/"
              className="h-10 w-full rounded-lg border border-input bg-background px-3 text-sm text-foreground outline-none transition-colors focus:border-primary"
            />
          </div>
          <div>
            <label
              htmlFor="book-dev-label"
              className="mb-1.5 block text-xs font-medium text-muted-foreground"
            >
              自定义备注（可选）
            </label>
            <input
              id="book-dev-label"
              type="text"
              value={labelInput}
              onChange={(e) => setLabelInput(e.target.value)}
              placeholder="留空则使用书名"
              className="h-10 w-full rounded-lg border border-input bg-background px-3 text-sm text-foreground outline-none transition-colors focus:border-primary"
            />
          </div>
          <div className="flex items-end">
            <button
              type="submit"
              disabled={isConnecting}
              className="inline-flex h-10 w-full cursor-pointer items-center justify-center gap-1.5 rounded-lg bg-primary px-4 text-sm font-medium text-primary-foreground transition-opacity hover:opacity-90 disabled:cursor-not-allowed disabled:opacity-60 md:w-auto"
            >
              {isConnecting ? (
                <RefreshCw className="h-4 w-4 animate-spin" />
              ) : (
                <Plus className="h-4 w-4" />
              )}
              <span>{isConnecting ? '检测中...' : '连接并预览'}</span>
            </button>
          </div>
        </div>

        {isNotNil(connectError) ? (
          <div
            role="alert"
            className="mt-3 rounded-lg border border-destructive/30 bg-destructive/10 px-3.5 py-2.5 text-xs leading-relaxed text-destructive"
          >
            {connectError}
          </div>
        ) : null}

        <div className="mt-3 flex flex-wrap items-center gap-x-4 gap-y-1 text-xs text-muted-foreground">
          <span className="inline-flex items-center gap-1.5">
            <Terminal className="h-3.5 w-3.5 shrink-0" />
            <span>本地快速起静态预览：</span>
            <code className="rounded bg-muted px-1.5 py-0.5 font-mono text-[11px] text-foreground">
              pnpm build &amp;&amp; npx vite preview --outDir dist-book --port 4173 --cors
            </code>
          </span>
        </div>
      </form>

      {/* 已接入书源列表 */}
      <div className="mt-8">
        <div className="mb-3 flex items-center justify-between">
          <h2 className="text-sm font-semibold text-foreground">
            已接入书源（{sources.length}）
          </h2>
        </div>

        {sources.length === 0 ? (
          <div className="rounded-xl border border-dashed border-border bg-card/50 px-6 py-12 text-center">
            <BookOpen className="mx-auto h-8 w-8 text-muted-foreground/60" />
            <p className="mt-3 text-sm font-medium text-foreground">还没有连接任何 ExPubBook 书源</p>
            <p className="mt-1 text-xs text-muted-foreground">
              在上方填入本地构建的静态服务地址或已部署的 GitHub Pages / Cloudflare Pages / R2 地址即可实时预览。
            </p>
          </div>
        ) : (
          <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
            {sources.map((item) => {
              const displayTitle = defaultTo(item.label, defaultTo(item.title, item.id))
              const isBusy = probingId === item.id
              return (
                <div
                  key={item.id}
                  className="flex flex-col justify-between rounded-xl border border-border bg-card p-5 shadow-xs transition-colors hover:border-primary/40"
                >
                  <div>
                    <div className="flex items-start gap-3">
                      <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-lg border border-border bg-muted/40 text-foreground">
                        {renderSourceIcon(item)}
                      </div>
                      <div className="min-w-0 flex-1">
                        <div className="flex items-center gap-2">
                          <h3 className="truncate text-base font-semibold text-foreground">
                            {displayTitle}
                          </h3>
                          {isNotNil(item.slug) ? (
                            <span className="shrink-0 rounded bg-muted px-1.5 py-0.5 font-mono text-[11px] text-muted-foreground">
                              {item.slug}
                            </span>
                          ) : null}
                        </div>
                        <p className="mt-1 line-clamp-2 text-xs leading-relaxed text-muted-foreground">
                          {defaultTo(item.description, 'ExPubBook v1 独立静态书包')}
                        </p>
                      </div>
                    </div>

                    <div className="mt-3 flex flex-wrap items-center gap-2 text-[11px] text-muted-foreground">
                      <span className="inline-flex items-center gap-1 rounded-md bg-muted/70 px-2 py-0.5">
                        <BookOpen className="h-3 w-3" />
                        {defaultTo(item.chapterCount, 0)} 章 · {defaultTo(item.articleCount, 0)} 篇
                      </span>
                      {defaultTo(item.sharedCount, 0) > 0 ? (
                        <span className="inline-flex items-center gap-1 rounded-md bg-sky-500/10 px-2 py-0.5 text-sky-600 dark:text-sky-400">
                          <Layers className="h-3 w-3" />
                          {item.sharedCount} 个共享模块
                        </span>
                      ) : null}
                      <button
                        type="button"
                        onClick={() => toggleRemoteModules(item.id)}
                        title="切换是否允许执行远端交互 .mjs 模块（关闭后仅渲染静态 JSON）"
                        className="inline-flex cursor-pointer items-center gap-1 rounded-md border border-border px-2 py-0.5 transition-colors hover:bg-muted"
                      >
                        {item.isRemoteModulesAllowed ? (
                          <>
                            <ShieldCheck className="h-3 w-3 text-emerald-500" />
                            <span>交互 JS 开启</span>
                          </>
                        ) : (
                          <>
                            <Shield className="h-3 w-3 text-amber-500" />
                            <span>仅静态 JSON</span>
                          </>
                        )}
                      </button>
                    </div>

                    <div className="mt-2.5 truncate font-mono text-[11px] text-muted-foreground/80">
                      {item.baseUrl}
                    </div>
                  </div>

                  <div className="mt-4 flex items-center justify-between gap-2 border-t border-border/60 pt-3">
                    <button
                      type="button"
                      onClick={() => navigate(`/book-dev/${encodeURIComponent(item.id)}`)}
                      className="inline-flex cursor-pointer items-center gap-1.5 rounded-lg bg-primary px-3.5 py-1.5 text-xs font-medium text-primary-foreground transition-opacity hover:opacity-90"
                    >
                      <ExternalLink className="h-3.5 w-3.5" />
                      <span>打开预览</span>
                    </button>
                    <div className="flex items-center gap-1.5">
                      <button
                        type="button"
                        onClick={() => void handleReprobeCard(item)}
                        disabled={isBusy}
                        title="重新拉取 manifest.json 更新目录统计"
                        className="inline-flex cursor-pointer items-center gap-1 rounded-lg border border-border px-2.5 py-1.5 text-xs text-muted-foreground transition-colors hover:bg-muted hover:text-foreground disabled:opacity-50"
                      >
                        <RefreshCw className={`h-3.5 w-3.5 ${isBusy ? 'animate-spin' : ''}`} />
                        <span>检测</span>
                      </button>
                      <button
                        type="button"
                        onClick={() => removeSource(item.id)}
                        title="从列表移除此书源"
                        className="inline-flex cursor-pointer items-center rounded-lg border border-border p-1.5 text-muted-foreground transition-colors hover:border-destructive/40 hover:bg-destructive/10 hover:text-destructive"
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                      </button>
                    </div>
                  </div>
                </div>
              )
            })}
          </div>
        )}
      </div>
    </div>
  )
}
