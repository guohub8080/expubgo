/** @jsxImportSource react */
/**
 * 设置页「网页连接」分区——网络内容源管理（网络连接制度壳子侧入口）
 *
 * 视觉结构（iOS Settings 的 inset grouped list 风格）：
 * - 添加表单 → 反馈条 → 分组小标题
 * - 分组容器：rounded-xl 浅底色、无边框；条目间细分割线（左缩进对齐文本，iOS 特征）
 * - 源信息行 = 分组头（地址小字 + 状态点 + 操作）；作者条目 = 列表行（squircle 头像 + 名称 + 篇数 + chevron）
 *
 * 一键直连也收在这里：/settings?source=<源地址>（源侧 pub:push 打开）——读到参数就填进
 * 输入框并自动处理一次（新源连接，已在列表里的源刷新），然后把参数从网址里去掉，
 * 刷新不会反复重连。
 */
import React, { useCallback, useEffect, useRef, useState } from 'react'
import { Link, useSearchParams } from 'react-router'
import { defaultTo } from 'es-toolkit/compat'
import { Button } from '@shadcn/components/ui/button.tsx'
import { Input } from '@shadcn/components/ui/input.tsx'
import { Loader2, Plus, RefreshCw, Trash2, ChevronRight, CheckCircle2, AlertCircle } from 'lucide-react'
import { isNil, isNotNil } from 'es-toolkit/predicate'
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

/** 作者条目（iOS 列表行）：squircle 头像 + 名称 + 篇数 + chevron；底部分割线左缩进对齐文本 */
function PublisherEntry({ publisherId, name, avatar, articleCount, firstArticleId, isHideTopDivider }: {
  publisherId: string
  name: string
  avatar?: string
  articleCount: number
  firstArticleId?: string
  /** 紧跟源信息行的首条目：分组头自带满宽底线，隐藏自身缩进线避免双线 */
  isHideTopDivider?: boolean
}) {
  const initial = name.trim()[0] || '?'
  return (
    <Link
      to={`/wechat/${publisherId}/${defaultTo(firstArticleId, '_empty')}`}
      className={`group/pub relative flex items-center gap-3 px-3.5 py-2.5 transition-colors hover:bg-accent/70
                  ${isHideTopDivider ? '' : 'before:absolute before:left-[54px] before:right-0 before:top-0 before:h-px before:bg-border/70'}`}
    >
      {avatar ? (
        <img src={avatar} alt="" className="size-8 rounded-[22%] object-cover shrink-0" />
      ) : (
        <div className="size-8 rounded-[22%] bg-gradient-to-br from-primary/25 to-primary/10 shrink-0
                        flex items-center justify-center text-sm font-semibold text-primary">
          {initial}
        </div>
      )}
      <span className="text-sm text-foreground truncate flex-1 min-w-0">{name}</span>
      <span className="text-[13px] text-muted-foreground tabular-nums shrink-0">{articleCount} 篇</span>
      <ChevronRight className="size-4 text-muted-foreground/40 shrink-0" strokeWidth={2.5} />
    </Link>
  )
}

/** 源信息行（分组头）：状态点 + 地址小字 + 操作；底部满宽分割线紧贴行底（分组头与首条目间不留空隙） */
function SourceHeader({ url, isOnline, isFailed, isRefreshing, onRefresh, onRemove }: {
  url: string
  isOnline: boolean
  /** 本会话重连失败（红点；原因显示在下方作者条目区） */
  isFailed?: boolean
  isRefreshing: boolean
  onRefresh: () => void
  onRemove: () => void
}) {
  const dotTitle = isFailed ? '连接失败（点重连重试）' : isOnline ? '已连接' : '待连接（点重连拉取）'
  return (
    <div className="flex items-center gap-2 px-3.5 pt-2 pb-1.5 border-b border-border/70">
      <span className="relative flex size-2 shrink-0" title={dotTitle}>
        {isOnline ? (
          <>
            <span className="absolute inline-flex size-full rounded-full bg-emerald-400/60 animate-ping" />
            <span className="relative inline-flex size-2 rounded-full bg-emerald-500" />
          </>
        ) : isFailed ? (
          <span className="relative inline-flex size-2 rounded-full bg-red-500" />
        ) : (
          <span className="relative inline-flex size-2 rounded-full bg-muted-foreground/30" />
        )}
      </span>
      <span
        className="text-xs text-muted-foreground truncate flex-1 min-w-0"
        style={{ fontFamily: 'var(--expub-code-font-family)' }}
        title={url}
      >
        {url}
      </span>
      <Button size="icon" variant="ghost" className="size-6 text-muted-foreground/60 hover:text-foreground" title="重连"
        onClick={onRefresh} disabled={isRefreshing}>
        <RefreshCw className={`size-3 ${isRefreshing ? 'animate-spin' : ''}`} />
      </Button>
      <Button size="icon" variant="ghost" className="size-6 text-muted-foreground/60 hover:text-red-500" title="删除源"
        onClick={onRemove}>
        <Trash2 className="size-3" />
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

  // 挂载时自动拉取本会话还没有 manifest 的已存源（新会话/刷新后恢复作者列表）
  useEffect(() => {
    const missing = sources.filter((s) => isNil(manifests[s.url]))
    if (missing.length === 0) return
    refreshNetworkSources(missing)
  }, [sources, manifests])

  // 分组小标题统计
  const stats = React.useMemo(() => {
    let pubs = 0, articles = 0
    for (const m of Object.values(manifests)) {
      pubs += m.publishers.length
      articles += m.publishers.reduce((n, p) => n + p.articles.length, 0)
    }
    return { sources: sources.length, pubs, articles }
  }, [sources, manifests])

  const connect = useCallback(async (url: string) => {
    setIsAdding(true)
    setError(null)
    setSuccessInfo(null)
    try {
      const manifest = await add(url)
      const pubSummary = manifest.publishers.map((p) => `${networkPublisherNameToString(p.name)}（${p.articles.length} 篇）`).join('、')
      setSuccessInfo(`连接成功：${pubSummary}`)
    } catch (e) {
      setError(e instanceof Error ? e.message : String(e))
    } finally {
      setIsAdding(false)
    }
  }, [add])

  const refreshSource = useCallback(async (url: string) => {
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
  }, [refresh])

  // 一键直连：网址带着 source 参数进来时自动处理一次——新源就连接，已在列表里的源就刷新
  // （pub:push 每推一次都打开这个地址，意图是让壳子拿到最新内容），随后把参数去掉。
  // 「是否已添加」直接读存储：页面刚打开时 sources 可能还没从 localStorage 恢复，
  // 按它判断会把已有的源当成新源去添加，得到一条「该源已添加」的报错。
  // 同一组参数只处理一次（列表恢复等引起的重渲染不再触发）。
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
    // preventScrollReset：设置页刚滚到本分区，这次 replace 不能把页面滚回顶部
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
    <div className="space-y-2.5">
      {/* 添加表单 */}
      <div className="flex gap-2">
        <Input
          value={input}
          onChange={(e) => setInput(e.target.value)}
          onKeyDown={(e) => { if (e.key === 'Enter') handleAdd() }}
          placeholder="http://localhost:6799"
          spellCheck={false}
          className="pl-3 text-[13px]"
          style={{ fontFamily: 'var(--expub-code-font-family)' }}
        />
        <Button onClick={handleAdd} disabled={isAdding || input.trim() === ''} variant="outline">
          {isAdding ? <Loader2 className="size-4 animate-spin" /> : <Plus className="size-4" />}
          {isAdding ? '连接中' : '连接'}
        </Button>
      </div>

      {/* 反馈条 */}
      {successInfo && (
        <div className="flex items-start gap-2 rounded-lg border border-emerald-500/25 bg-emerald-500/8 px-3 py-2">
          <CheckCircle2 className="size-4 text-emerald-600 shrink-0 mt-0.5" />
          <p className="text-sm text-emerald-700 dark:text-emerald-400 break-all leading-relaxed">{successInfo}</p>
        </div>
      )}
      {error && (
        <div className="flex items-start gap-2 rounded-lg border border-red-500/25 bg-red-500/8 px-3 py-2">
          <AlertCircle className="size-4 text-red-500 shrink-0 mt-0.5" />
          <p className="text-sm text-red-600 dark:text-red-400 break-all leading-relaxed">{error}</p>
        </div>
      )}

      {/* 源列表 / 空状态 */}
      {sources.length === 0 ? (
        <div className="rounded-xl border border-border bg-card px-6 py-8 text-center space-y-1.5">
          <p className="text-sm font-medium text-foreground">尚未连接任何内容源</p>
          <p className="text-xs text-muted-foreground leading-relaxed">
            在源端项目运行 <code className="px-1.5 py-0.5 rounded bg-muted font-mono text-[11px]">pnpm pub:serve</code>，
            或输入任意符合协议的源地址进行连接
          </p>
          <p className="text-[11px] text-muted-foreground/70 leading-relaxed">
            本机源须用 <code className="px-1 rounded bg-muted font-mono">localhost</code>（局域网 IP 会被浏览器拦截）· 数据留在源端，不经过本站
          </p>
        </div>
      ) : (
        <>
          {/* 分组小标题 */}
          <p className="text-xs text-muted-foreground px-3.5">
            {stats.sources} 个源 · {stats.pubs} 位作者 · {stats.articles} 篇文章
          </p>
          {/* inset grouped 容器：明确外框（描边+卡底色+轻阴影），条目细分割线左缩进，末条无线 */}
          <div className="rounded-xl border border-border bg-card overflow-hidden [&>*:last-child]:before:hidden">
            {sources.map((s) => {
              const manifest = manifests[s.url]
              const status = statuses[s.url]
              const isFailed = status?.state === 'error'
              const entries: React.ReactNode[] = []
              if (manifest && manifest.publishers.length > 0) {
                manifest.publishers.forEach((p, idx) => {
                  const firstArticleId = p.articles.length > 0
                    ? [...p.articles].sort((a, b) => defaultTo(b.stamp, '').localeCompare(defaultTo(a.stamp, '')))[0].id
                    : undefined
                  entries.push(
                    <PublisherEntry
                      key={`${s.url}:${p.id}`}
                      publisherId={p.id}
                      name={networkPublisherNameToString(p.name)}
                      avatar={p.avatar ? `${s.url}/${p.avatar.replace(/^\.\//, '').replace(/^\/+/, '')}` : undefined}
                      articleCount={p.articles.length}
                      firstArticleId={firstArticleId}
                      isHideTopDivider={idx === 0}
                    />,
                  )
                })
              } else {
                entries.push(
                  <div key={`${s.url}:state`} className="relative px-3.5 py-2.5 text-xs text-muted-foreground flex items-start gap-1.5">
                    {isFailed ? (
                      // 本会话重连失败：直接亮失败原因（不再挂「正在拉取」的假转圈）
                      <>
                        <AlertCircle className="size-3 shrink-0 mt-0.5 text-red-500" />
                        <span className="text-red-600 dark:text-red-400 break-all leading-relaxed">
                          {status?.message}
                        </span>
                      </>
                    ) : manifest ? (
                      '该源没有作者（manifest.publishers 为空）'
                    ) : (
                      <><Loader2 className="size-3 animate-spin shrink-0 mt-0.5" />正在拉取作者清单…</>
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
        </>
      )}
    </div>
  )
}

export default NetworkSourcesSettings
