/** @jsxImportSource react */
/**
 * 设置页「网页连接」分区——网络内容源管理（网络连接制度壳子侧入口）
 *
 * 一键直连也收在这里：/settings?source=<源地址>（源侧 pub:push 打开）——读到参数就填进
 * 输入框并自动处理一次（新源连接，已在列表里的源刷新），然后把参数从网址里去掉，
 * 刷新不会反复重连。
 */
import React, { useCallback, useEffect, useRef, useState } from 'react'
import { Link, useSearchParams } from 'react-router'
import { defaultTo } from 'es-toolkit/compat'
import { isNil, isNotNil } from 'es-toolkit/predicate'
import { Alert, AlertDescription } from '@shadcn/components/ui/alert.tsx'
import { Button } from '@shadcn/components/ui/button.tsx'
import {
  Empty,
  EmptyDescription,
  EmptyHeader,
  EmptyMedia,
  EmptyTitle,
} from '@shadcn/components/ui/empty.tsx'
import { Input } from '@shadcn/components/ui/input.tsx'
import {
  AlertCircle,
  CheckCircle2,
  ChevronRight,
  Globe,
  Loader2,
  Plus,
  RefreshCw,
  Trash2,
} from 'lucide-react'
import {
  useNetworkSources,
  useNetworkManifests,
  useNetworkSourceActions,
  useNetworkSourceStatuses,
  refreshNetworkSources,
  networkPublisherNameToString,
  normalizeSourceUrl,
  isSourcePersisted,
} from '@dev/articles/networkSources'

/** 作者条目：squircle 头像 + 名称 + 篇数 + chevron；底部分割线左缩进对齐文本 */
function PublisherEntry({
  publisherId,
  name,
  avatar,
  articleCount,
  firstArticleId,
  isHideTopDivider,
}: {
  publisherId: string
  name: string
  avatar?: string
  articleCount: number
  firstArticleId?: string
  isHideTopDivider?: boolean
}) {
  const trimmed = name.trim()
  const initial = trimmed.length > 0 ? trimmed[0] : '?'
  return (
    <Link
      to={`/wechat/${publisherId}/${defaultTo(firstArticleId, '_empty')}`}
      className={`group/pub relative flex items-center gap-3 px-3.5 py-2.5 transition-colors hover:bg-accent/70 ${
        isHideTopDivider
          ? ''
          : 'before:absolute before:top-0 before:right-0 before:left-[54px] before:h-px before:bg-border/70'
      }`}
    >
      {isNotNil(avatar) ? (
        <img src={avatar} alt="" className="size-8 shrink-0 rounded-[22%] object-cover ring-1 ring-border/60" />
      ) : (
        <div className="flex size-8 shrink-0 items-center justify-center rounded-[22%] bg-primary/12 text-sm font-semibold text-primary">
          {initial}
        </div>
      )}
      <span className="min-w-0 flex-1 truncate text-sm font-medium text-foreground">{name}</span>
      <span className="shrink-0 font-mono text-xs text-muted-foreground tabular-nums">{articleCount} 篇</span>
      <ChevronRight className="size-4 shrink-0 text-muted-foreground/45 transition-transform group-hover/pub:translate-x-0.5" />
    </Link>
  )
}

/** 源信息行（分组头）：状态点 + 地址小字 + 操作 */
function SourceHeader({
  url,
  isOnline,
  isFailed,
  isRefreshing,
  onRefresh,
  onRemove,
}: {
  url: string
  isOnline: boolean
  isFailed?: boolean
  isRefreshing: boolean
  onRefresh: () => void
  onRemove: () => void
}) {
  const dotTitle = isFailed
    ? '连接失败（点重连重试）'
    : isOnline
      ? '已连接'
      : '待连接（点重连拉取）'
  return (
    <div className="flex items-center gap-2 border-b border-border/70 bg-muted/35 px-3.5 py-2">
      <span className="relative flex size-2 shrink-0" title={dotTitle}>
        {isOnline ? (
          <>
            <span className="absolute inline-flex size-full animate-ping rounded-full bg-success/60" />
            <span className="relative inline-flex size-2 rounded-full bg-success" />
          </>
        ) : isFailed ? (
          <span className="relative inline-flex size-2 rounded-full bg-destructive" />
        ) : (
          <span className="relative inline-flex size-2 rounded-full bg-muted-foreground/35" />
        )}
      </span>
      <span
        className="min-w-0 flex-1 truncate font-mono text-xs text-muted-foreground"
        title={url}
      >
        {url}
      </span>
      <Button
        size="icon-xs"
        variant="ghost"
        className="text-muted-foreground hover:text-foreground"
        title="重连"
        onClick={onRefresh}
        disabled={isRefreshing}
      >
        <RefreshCw className={`size-3.5 ${isRefreshing ? 'animate-spin' : ''}`} />
      </Button>
      <Button
        size="icon-xs"
        variant="ghost"
        className="text-muted-foreground hover:bg-destructive/10 hover:text-error-foreground"
        title="删除源"
        onClick={onRemove}
      >
        <Trash2 className="size-3.5" />
      </Button>
    </div>
  )
}

const NetworkSourcesSettings: React.FC = () => {
  const sources = useNetworkSources()
  const manifests = useNetworkManifests()
  const statuses = useNetworkSourceStatuses()
  const { add, remove, refresh } = useNetworkSourceActions()

  const [searchParams, setSearchParams] = useSearchParams()
  const sourceParam = searchParams.get('source')
  const [input, setInput] = useState(() => defaultTo(sourceParam, 'http://localhost:6799'))
  const [isAdding, setIsAdding] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [successInfo, setSuccessInfo] = useState<string | null>(null)
  const [refreshingUrl, setRefreshingUrl] = useState<string | null>(null)

  useEffect(() => {
    const missing = sources.filter((s) => isNil(manifests[s.url]))
    if (missing.length === 0) return
    refreshNetworkSources(missing)
  }, [sources, manifests])

  const stats = React.useMemo(() => {
    let pubs = 0
    let articles = 0
    for (const m of Object.values(manifests)) {
      pubs += m.publishers.length
      articles += m.publishers.reduce((n, p) => n + p.articles.length, 0)
    }
    return { sources: sources.length, pubs, articles }
  }, [sources, manifests])

  const connect = useCallback(
    async (url: string) => {
      setIsAdding(true)
      setError(null)
      setSuccessInfo(null)
      try {
        const manifest = await add(url)
        const pubSummary = manifest.publishers
          .map((p) => `${networkPublisherNameToString(p.name)}（${p.articles.length} 篇）`)
          .join('、')
        setSuccessInfo(`连接成功：${pubSummary}`)
      } catch (e) {
        setError(e instanceof Error ? e.message : String(e))
      } finally {
        setIsAdding(false)
      }
    },
    [add],
  )

  const refreshSource = useCallback(
    async (url: string) => {
      setRefreshingUrl(url)
      setError(null)
      setSuccessInfo(null)
      try {
        const manifest = await refresh(url)
        setSuccessInfo(`已刷新：${manifest.publishers.length} 个作者`)
      } catch (e) {
        setError(`刷新失败（${url}）：${e instanceof Error ? e.message : String(e)}`)
      } finally {
        setRefreshingUrl(null)
      }
    },
    [refresh],
  )

  const autoHandled = useRef<string | null>(null)
  useEffect(() => {
    if (isNil(sourceParam)) return
    const key = searchParams.toString()
    if (autoHandled.current === key) return
    autoHandled.current = key
    setInput(sourceParam)
    const url = normalizeSourceUrl(sourceParam)
    if (isSourcePersisted(url)) {
      void refreshSource(url)
    } else {
      void connect(sourceParam)
    }
    const next = new URLSearchParams(searchParams)
    next.delete('source')
    setSearchParams(next, { replace: true, preventScrollReset: true })
  }, [sourceParam, searchParams, setSearchParams, connect, refreshSource])

  const handleAdd = () => {
    if (isAdding || input.trim() === '') return
    void connect(input)
  }

  const handleRefresh = (url: string) => {
    void refreshSource(url)
  }

  return (
    <div className="space-y-3">
      {/* 添加表单：锁定同一高度栅格（由外层 SettingSection 提供 sm = 32px） */}
      <div className="flex items-center gap-2">
        <Input
          value={input}
          onChange={(e) => setInput(e.target.value)}
          onKeyDown={(e) => {
            if (e.key === 'Enter') handleAdd()
          }}
          placeholder="http://localhost:6799"
          spellCheck={false}
          className="flex-1 font-mono"
        />
        <Button onClick={handleAdd} disabled={isAdding || input.trim() === ''} variant="default">
          {isAdding ? <Loader2 className="size-3.5 animate-spin" /> : <Plus className="size-3.5" />}
          {isAdding ? '连接中' : '连接源'}
        </Button>
      </div>

      {/* 状态反馈条 */}
      {isNotNil(successInfo) && (
        <Alert variant="success">
          <CheckCircle2 />
          <AlertDescription className="break-all">{successInfo}</AlertDescription>
        </Alert>
      )}
      {isNotNil(error) && (
        <Alert variant="error">
          <AlertCircle />
          <AlertDescription className="break-all">{error}</AlertDescription>
        </Alert>
      )}

      {/* 源列表 / 空状态 */}
      {sources.length === 0 ? (
        <Empty className="rounded-xl border border-dashed border-border/80 bg-muted/20 px-5 py-6 md:p-6">
          <EmptyHeader className="max-w-md">
            <EmptyMedia variant="icon">
              <Globe className="size-4" />
            </EmptyMedia>
            <EmptyTitle className="text-sm">尚未连接任何内容源</EmptyTitle>
            <EmptyDescription className="text-xs leading-relaxed">
              在源端项目运行{' '}
              <code className="rounded bg-muted px-1.5 py-0.5 font-mono text-[11px] text-foreground">
                pnpm pub:serve
              </code>
              ，或输入任意符合协议的源地址进行连接。本机源须用{' '}
              <code className="rounded bg-muted px-1 font-mono text-foreground">localhost</code>
              （数据留在源端，不经过本站）。
            </EmptyDescription>
          </EmptyHeader>
        </Empty>
      ) : (
        <div className="space-y-2">
          <p className="px-1 font-mono text-xs text-muted-foreground tabular-nums">
            {stats.sources} 个源 · {stats.pubs} 位作者 · {stats.articles} 篇文章
          </p>
          <div className="overflow-hidden rounded-xl border border-border bg-control [&>*:last-child]:before:hidden">
            {sources.map((s) => {
              const manifest = manifests[s.url]
              const status = statuses[s.url]
              const isFailed = status?.state === 'error'
              const entries: React.ReactNode[] = []
              if (isNotNil(manifest) && manifest.publishers.length > 0) {
                manifest.publishers.forEach((p, idx) => {
                  const firstArticleId =
                    p.articles.length > 0
                      ? [...p.articles].sort((a, b) =>
                          defaultTo(b.stamp, '').localeCompare(defaultTo(a.stamp, '')),
                        )[0].id
                      : void 0
                  entries.push(
                    <PublisherEntry
                      key={`${s.url}:${p.id}`}
                      publisherId={p.id}
                      name={networkPublisherNameToString(p.name)}
                      avatar={
                        isNotNil(p.avatar) && p.avatar !== ''
                          ? `${s.url}/${p.avatar.replace(/^\.\//, '').replace(/^\/+/, '')}`
                          : void 0
                      }
                      articleCount={p.articles.length}
                      firstArticleId={firstArticleId}
                      isHideTopDivider={idx === 0}
                    />,
                  )
                })
              } else {
                entries.push(
                  <div
                    key={`${s.url}:state`}
                    className="relative flex items-start gap-1.5 px-3.5 py-2.5 text-xs text-muted-foreground"
                  >
                    {isFailed ? (
                      <>
                        <AlertCircle className="mt-0.5 size-3.5 shrink-0 text-error-foreground" />
                        <span className="break-all leading-relaxed text-error-foreground">
                          {status?.message}
                        </span>
                      </>
                    ) : isNotNil(manifest) ? (
                      '该源没有作者（manifest.publishers 为空）'
                    ) : (
                      <>
                        <Loader2 className="mt-0.5 size-3.5 shrink-0 animate-spin" />
                        正在拉取作者清单…
                      </>
                    )}
                  </div>,
                )
              }
              return (
                <React.Fragment key={s.url}>
                  <SourceHeader
                    url={s.url}
                    isOnline={isNotNil(manifest)}
                    isFailed={isFailed}
                    isRefreshing={refreshingUrl === s.url}
                    onRefresh={() => handleRefresh(s.url)}
                    onRemove={() => remove(s.url)}
                  />
                  {entries}
                </React.Fragment>
              )
            })}
          </div>
        </div>
      )}
    </div>
  )
}

export default NetworkSourcesSettings
