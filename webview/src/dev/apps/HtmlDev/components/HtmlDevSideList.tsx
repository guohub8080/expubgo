/** @jsxImportSource react */
/**
 * 微信高级开发 / 订阅源左栏：100% 对齐原 ArticleViewer SideList 的头部、切换面板与文章列表项视觉规范。
 *
 * - 无 `groups` 冗余层级，书架切号 + 列表文章直接对应账号与分页数据；
 * - 分页策略「服务端管分包、客户端管展示」：
 *   - 任意自定义 pageSize 均无缝兼容（首屏未铺满自动续拉下一页、滚到底部自动翻页、按 article.id 自动去重）；
 *   - 前端独立维护渐进挂载窗口（首屏 50 条、滚底步进 +50），即使服务端单页放数百篇也不卡顿；
 * - 全量搜索懒加载：平时不请求 `search.json`，仅点开搜索框时按需拉一次极瘦索引；命中未翻到的页也能 O(1) 直取正文。
 */
import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { Calendar, Loader2, Plus, RefreshCw, Search, Server, Settings2, UserRound, X } from 'lucide-react'
import { defaultTo } from 'es-toolkit/compat'
import { isNil, isNotNil, isString } from 'es-toolkit/predicate'
import {
  resolveDevServerExPubAssetUrl,
  type I_DevServerArticleMeta,
  type I_DevServerInfo,
  type I_DevServerSearchItem,
} from '@guohub8080/expub-tool/protocol'
import { BookCard } from '@apps/Home/PublisherAccountManager/index.tsx'
import { coverListItemStyle } from '@apps/ArticleViewer/components/ActionPanel/coverCrop'
import { useArticleViewerStore } from '@apps/ArticleViewer/store/useArticleViewerStore'
import { getDayjs } from '@dev/utils/utDateTime/exDayjs'
import { Button } from '@shadcn/components/ui/button.tsx'
import { Card } from '@shadcn/components/ui/card.tsx'
import { Dialog, DialogContent, DialogTitle } from '@shadcn/components/ui/dialog.tsx'
import { Input } from '@shadcn/components/ui/input.tsx'
import { cn } from '@shadcn/lib/utils'
import type { I_HtmlDevEndpoint, T_HtmlDevConnectionStatus } from '../store/useHtmlDevStore'

interface I_HtmlDevSideListProps {
  endpoints: I_HtmlDevEndpoint[]
  activeEndpoint: I_HtmlDevEndpoint | null
  connectionStatus: T_HtmlDevConnectionStatus
  connectionError: string | null
  serverInfo: I_DevServerInfo | null
  articles: I_DevServerArticleMeta[]
  loadedPageCount: number
  isLoadingMorePages: boolean
  searchIndex: I_DevServerSearchItem[] | null
  isLoadingSearchIndex: boolean
  isSearchIndexUnavailable: boolean
  activeArticleId: string | null
  isInDrawer?: boolean
  onSelectEndpoint: (endpointId: string) => void
  onSelectArticle: (articleId: string) => void
  onLoadNextPage: () => void
  onRequestSearchIndex: () => void
  onOpenAddEndpoint: () => void
  onOpenEditEndpoint: (endpoint: I_HtmlDevEndpoint) => void
  onRefreshSource: () => void
  onCloseDrawer?: () => void
}

const STATUS_META: Readonly<
  Record<T_HtmlDevConnectionStatus, { label: string; dotClass: string }>
> = {
  disconnected: { label: '未连接', dotClass: 'bg-slate-400' },
  connecting: { label: '加载中', dotClass: 'bg-blue-500 animate-pulse' },
  connected: { label: '已连通', dotClass: 'bg-emerald-500' },
  error: { label: '连接失败', dotClass: 'bg-rose-500' },
}

const BOOK_THEMES: ReadonlyArray<{ spine: [string, string]; cover: [string, string] }> = [
  { spine: ['#60a5fa', '#3b82f6'], cover: ['#eff6ff', '#dbeafe'] },
  { spine: ['#6a9e8a', '#7ab09a'], cover: ['#ecfdf5', '#f0fdfa'] },
  { spine: ['#8e7aab', '#a08ab8'], cover: ['#f5f3ff', '#faf5ff'] },
  { spine: ['#b07a7a', '#c49272'], cover: ['#fff5f5', '#fff7ed'] },
  { spine: ['#b0a070', '#c4b480'], cover: ['#fffbeb', '#fefce8'] },
]

const WEEKDAYS = ['周日', '周一', '周二', '周三', '周四', '周五', '周六'] as const
const DOM_RENDER_STEP = 50
const SCROLL_LOAD_THRESHOLD_PX = 240

type T_RenderableArticleItem = I_DevServerArticleMeta & {
  text?: string
}

export default function HtmlDevSideList({
  endpoints,
  activeEndpoint,
  connectionStatus,
  connectionError,
  serverInfo,
  articles,
  loadedPageCount,
  isLoadingMorePages,
  searchIndex,
  isLoadingSearchIndex,
  isSearchIndexUnavailable,
  activeArticleId,
  isInDrawer = false,
  onSelectEndpoint,
  onSelectArticle,
  onLoadNextPage,
  onRequestSearchIndex,
  onOpenAddEndpoint,
  onOpenEditEndpoint,
  onRefreshSource,
  onCloseDrawer,
}: I_HtmlDevSideListProps) {
  const [searchQuery, setSearchQuery] = useState('')
  const [isSearchOpen, setIsSearchOpen] = useState(false)
  const [isShowServerDialog, setIsShowServerDialog] = useState(false)
  const [visibleDomCount, setVisibleDomCount] = useState(DOM_RENDER_STEP)
  const listContainerRef = useRef<HTMLDivElement>(null)

  const totalPages = defaultTo(serverInfo?.wechat.totalPages, 0)
  const totalCount = defaultTo(serverInfo?.wechat.total, articles.length)
  const isHasMorePages = loadedPageCount < totalPages
  const trimmedQuery = searchQuery.trim().toLowerCase()
  const isSearching = trimmedQuery !== ''

  // 切换源或搜索词变更时重置渐进 DOM 挂载窗口
  useEffect(() => {
    setVisibleDomCount(DOM_RENDER_STEP)
  }, [activeEndpoint?.id, trimmedQuery])

  // 点开搜索框或开始输入时按需懒加载一次 search.json
  useEffect(() => {
    if (!isSearchOpen && !isSearching) return
    if (isNil(activeEndpoint) || isNil(serverInfo?.wechat.searchIndex)) return
    if (isNotNil(searchIndex) || isLoadingSearchIndex || isSearchIndexUnavailable) return
    onRequestSearchIndex()
  }, [
    isSearchOpen,
    isSearching,
    activeEndpoint,
    serverInfo?.wechat.searchIndex,
    searchIndex,
    isLoadingSearchIndex,
    isSearchIndexUnavailable,
    onRequestSearchIndex,
  ])

  const loadedArticleMap = useMemo(() => {
    const map = new Map<string, I_DevServerArticleMeta>()
    for (const item of articles) {
      map.set(item.id, item)
    }
    return map
  }, [articles])

  const displayList = useMemo<T_RenderableArticleItem[]>(() => {
    if (!isSearching) return articles

    // 优先使用全量极瘦 search.json 搜索；若已翻页载入过完整 Meta，自动合并封面缩略图
    if (isNotNil(searchIndex)) {
      const matched: T_RenderableArticleItem[] = []
      for (const item of searchIndex) {
        const isHit =
          item.title.toLowerCase().includes(trimmedQuery) ||
          item.id.toLowerCase().includes(trimmedQuery) ||
          (isNotNil(item.subtitle) && item.subtitle.toLowerCase().includes(trimmedQuery)) ||
          (isNotNil(item.author) && item.author.toLowerCase().includes(trimmedQuery)) ||
          (isNotNil(item.category) && item.category.toLowerCase().includes(trimmedQuery)) ||
          (isNotNil(item.tags) && item.tags.some((t) => t.toLowerCase().includes(trimmedQuery))) ||
          (isNotNil(item.text) && item.text.toLowerCase().includes(trimmedQuery))
        if (!isHit) continue
        const loaded = loadedArticleMap.get(item.id)
        matched.push(
          isNotNil(loaded)
            ? { ...loaded, text: item.text }
            : { ...item },
        )
      }
      return matched
    }

    // 服务端未提供 search.json 时降级搜索已加载的分页列表
    return articles.filter(
      (item) =>
        item.title.toLowerCase().includes(trimmedQuery) ||
        item.id.toLowerCase().includes(trimmedQuery) ||
        (isNotNil(item.subtitle) && item.subtitle.toLowerCase().includes(trimmedQuery)) ||
        (isNotNil(item.author) && item.author.toLowerCase().includes(trimmedQuery)) ||
        (isNotNil(item.category) && item.category.toLowerCase().includes(trimmedQuery)) ||
        (isNotNil(item.tags) && item.tags.some((t) => t.toLowerCase().includes(trimmedQuery))),
    )
  }, [isSearching, articles, searchIndex, trimmedQuery, loadedArticleMap])

  const visibleItems = useMemo(
    () => displayList.slice(0, visibleDomCount),
    [displayList, visibleDomCount],
  )
  const isHasMoreDom = visibleItems.length < displayList.length

  // 若服务端 pageSize 很小、首屏未铺满左栏，自动补拉下一页
  useEffect(() => {
    if (isSearching || !isHasMorePages || isLoadingMorePages || connectionStatus !== 'connected') return
    const container = listContainerRef.current
    if (isNil(container) || container.clientHeight <= 0) return
    if (container.scrollHeight <= container.clientHeight + 80) {
      onLoadNextPage()
    }
  }, [isSearching, isHasMorePages, isLoadingMorePages, connectionStatus, articles.length, visibleItems.length, onLoadNextPage])

  // 滚动容器触底：优先展开前端渐进窗口，窗口触顶后再向服务端翻下一页
  const handleListScroll = useCallback(() => {
    const container = listContainerRef.current
    if (isNil(container)) return
    const distanceToBottom = container.scrollHeight - container.scrollTop - container.clientHeight
    if (distanceToBottom > SCROLL_LOAD_THRESHOLD_PX) return

    if (isHasMoreDom) {
      setVisibleDomCount((prev) => prev + DOM_RENDER_STEP)
      return
    }
    if (!isSearching && isHasMorePages && !isLoadingMorePages) {
      onLoadNextPage()
    }
  }, [isHasMoreDom, isSearching, isHasMorePages, isLoadingMorePages, onLoadNextPage])

  // 选中文章变化后平滑滚入可视区（对齐原版 SideList）
  useEffect(() => {
    if (isNil(activeArticleId) || isNil(listContainerRef.current)) return
    const timer = setTimeout(() => {
      const container = listContainerRef.current
      if (isNil(container)) return
      const el = container.querySelector(`[data-article-key="${CSS.escape(activeArticleId)}"]`)
      if (el instanceof HTMLElement) {
        const elTop = el.offsetTop
        const containerScrollTop = container.scrollTop
        const containerHeight = container.clientHeight
        const elHeight = el.clientHeight
        if (elTop < containerScrollTop || elTop + elHeight > containerScrollTop + containerHeight) {
          container.scrollTo({ top: elTop - containerHeight / 2 + elHeight / 2, behavior: 'smooth' })
        }
      }
    }, 80)
    return () => clearTimeout(timer)
  }, [activeArticleId])

  const statusMeta = STATUS_META[connectionStatus]
  const displayServerTitle = isNotNil(activeEndpoint)
    ? isNotNil(serverInfo)
      ? serverInfo.account.name
      : activeEndpoint.name
    : '未连接来源'
  const rawAvatar = serverInfo?.account.avatar
  const resolvedAvatarUrl =
    isNotNil(activeEndpoint) && isNotNil(rawAvatar) && rawAvatar.trim() !== ''
      ? resolveDevServerExPubAssetUrl({ baseUrl: activeEndpoint.baseUrl, assetPath: rawAvatar })
      : null
  const avatarInitial = displayServerTitle.trim() !== '' ? displayServerTitle.trim()[0] : '?'
  const badgeCount = isSearching ? displayList.length : totalCount

  return (
    <>
      <Card className={cn('h-full overflow-hidden p-0', isInDrawer && 'rounded-none border-0 shadow-none')}>
        <div className="flex h-full flex-col">
          {/* 顶部：完全对齐原版 SideList（bg-muted/60 px-3 py-2 + 32x32 头像 + 文章列表 + 总篇数胶囊） */}
          <div className="flex-shrink-0 bg-muted/60 px-3 py-2">
            <div className="flex items-center justify-between gap-1">
              <button
                type="button"
                onClick={() => {
                  if (endpoints.length === 0) onOpenAddEndpoint()
                  else setIsShowServerDialog(true)
                }}
                className="-ml-1.5 flex min-w-0 cursor-pointer items-center gap-2 rounded-xl px-3 py-1.5 transition-colors duration-200 hover:bg-foreground/5"
              >
                {isNotNil(resolvedAvatarUrl) && resolvedAvatarUrl !== '' ? (
                  <img
                    src={resolvedAvatarUrl}
                    alt={displayServerTitle}
                    className="h-8 w-8 shrink-0 rounded-md object-cover"
                  />
                ) : (
                  <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-md bg-muted-foreground/20 text-sm font-medium text-muted-foreground">
                    {avatarInitial}
                  </div>
                )}
                <div className="flex min-w-0 flex-col leading-tight">
                  <div className="flex items-center gap-2">
                    <h2 className="truncate text-base font-semibold">文章列表</h2>
                    <span className="inline-flex h-[18px] min-w-[18px] items-center justify-center rounded-full bg-primary/10 px-1.5 py-0 text-[10px] font-medium text-primary">
                      {badgeCount}
                    </span>
                  </div>
                  <span className="flex items-center gap-1.5 truncate text-left text-[11px] font-medium text-muted-foreground">
                    <span className={cn('inline-block size-1.5 shrink-0 rounded-full', statusMeta.dotClass)} />
                    <span className="truncate">{displayServerTitle}</span>
                  </span>
                </div>
              </button>

              <div className="flex shrink-0 items-center gap-0.5">
                {isNotNil(activeEndpoint) && (
                  <button
                    type="button"
                    onClick={onRefreshSource}
                    title="刷新账号信息与列表"
                    aria-label="刷新列表"
                    className="flex h-8 w-8 cursor-pointer items-center justify-center rounded-md p-0 transition-all duration-200 hover:bg-foreground/10"
                  >
                    <RefreshCw
                      className={cn(
                        'h-3.5 w-3.5 text-foreground/70 hover:text-foreground',
                        connectionStatus === 'connecting' ? 'animate-spin' : '',
                      )}
                    />
                  </button>
                )}
                <button
                  type="button"
                  onClick={() => {
                    setIsSearchOpen((prev) => !prev)
                    if (isSearchOpen) setSearchQuery('')
                  }}
                  title="搜索文章"
                  aria-label="搜索"
                  className={cn(
                    'flex h-8 w-8 cursor-pointer items-center justify-center rounded-md p-0 transition-all duration-200 hover:bg-foreground/10',
                    isSearchOpen && 'bg-foreground/10',
                  )}
                >
                  <Search className="h-4 w-4 text-foreground/70 hover:text-foreground" />
                </button>
                {isInDrawer && isNotNil(onCloseDrawer) && (
                  <button
                    type="button"
                    onClick={onCloseDrawer}
                    aria-label="关闭"
                    className="flex h-8 w-8 cursor-pointer items-center justify-center rounded-md p-0 transition-all duration-200 hover:bg-foreground/10 lg:hidden"
                  >
                    <X className="h-4 w-4 text-foreground/70 hover:text-foreground" />
                  </button>
                )}
              </div>
            </div>
          </div>

          <div className="border-t border-border" />

          {/* 搜索框（仅开启搜索时渲染；自动按需拉取极瘦 search.json 全量秒搜） */}
          {isSearchOpen && (
            <div className="flex-shrink-0 space-y-1.5 border-b border-border bg-muted/25 px-3 py-2">
              <div className="relative">
                <Input
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  placeholder={isNotNil(searchIndex) ? `在全部 ${searchIndex.length} 篇中搜索…` : '搜索标题、标签、分类或作者…'}
                  className="h-7.5 pr-7 text-xs"
                  autoFocus
                />
                {searchQuery !== '' && (
                  <button
                    type="button"
                    onClick={() => setSearchQuery('')}
                    className="absolute top-1/2 right-2 -translate-y-1/2 text-muted-foreground hover:text-foreground"
                  >
                    <X className="size-3.5" />
                  </button>
                )}
              </div>
              {isLoadingSearchIndex && (
                <div className="flex items-center gap-1.5 text-[11px] text-muted-foreground">
                  <Loader2 className="size-3 animate-spin" />
                  <span>正在加载全量搜索索引…</span>
                </div>
              )}
              {!isLoadingSearchIndex && isNil(searchIndex) && isHasMorePages && (
                <p className="text-[11px] text-muted-foreground">
                  当前源未提供全量搜索索引，仅在已载入的 {articles.length} / {totalCount} 篇中搜索
                </p>
              )}
            </div>
          )}

          {/* 文章列表滚动区 */}
          <div
            ref={listContainerRef}
            onScroll={handleListScroll}
            className="min-h-0 flex-1 overflow-y-auto"
          >
            {isNil(activeEndpoint) ? (
              <div className="flex h-full flex-col items-center justify-center gap-3 px-4 py-12 text-center">
                <div className="flex h-12 w-12 items-center justify-center rounded-full bg-muted">
                  <Server className="size-5 text-muted-foreground" />
                </div>
                <div className="space-y-1">
                  <p className="text-sm font-medium text-foreground">尚未添加开发服 / 订阅源</p>
                  <p className="text-xs leading-relaxed text-muted-foreground">
                    填入本地开发服或静态 GitHub Pages 地址即可浏览与调试
                  </p>
                </div>
                <Button type="button" size="sm" className="gap-1.5" onClick={onOpenAddEndpoint}>
                  <Plus className="size-3.5" />
                  <span>添加开发服 / 订阅源</span>
                </Button>
              </div>
            ) : connectionStatus === 'error' ? (
              <div className="m-3 space-y-2.5 rounded-lg border border-destructive/25 bg-destructive/6 p-3 text-xs">
                <p className="font-medium text-destructive">连接失败</p>
                <p className="leading-relaxed text-destructive/90">
                  {isNotNil(connectionError) ? connectionError : '请检查目标地址是否可访问'}
                </p>
                <div className="flex gap-1.5 pt-1">
                  <Button type="button" size="sm" variant="outline" className="h-7 flex-1 text-xs" onClick={onRefreshSource}>
                    重试连接
                  </Button>
                  <Button
                    type="button"
                    size="sm"
                    variant="ghost"
                    className="h-7 text-xs"
                    onClick={() => onOpenEditEndpoint(activeEndpoint)}
                  >
                    改配置
                  </Button>
                </div>
              </div>
            ) : connectionStatus === 'connecting' && articles.length === 0 ? (
              <div className="flex items-center justify-center gap-2 py-12 px-4 text-xs text-muted-foreground">
                <Loader2 className="size-4 animate-spin" />
                <span>正在拉取文章目录…</span>
              </div>
            ) : visibleItems.length === 0 ? (
              <div className="py-12 px-4 text-center text-sm text-muted-foreground">
                {totalCount === 0 ? '当前来源暂无文章' : '没有匹配的文章'}
              </div>
            ) : (
              <div>
                {visibleItems.map((article) => (
                  <DevArticleItem
                    key={article.id}
                    article={article}
                    isSelected={activeArticleId === article.id}
                    defaultAuthor={isNotNil(serverInfo) ? serverInfo.account.name : void 0}
                    onClick={() => onSelectArticle(article.id)}
                  />
                ))}

                {/* 底部渐进加载 / 翻页提示 */}
                {isLoadingMorePages ? (
                  <div className="flex items-center justify-center gap-1.5 py-3 text-xs text-muted-foreground">
                    <Loader2 className="size-3.5 animate-spin" />
                    <span>
                      正在加载第 {Math.min(loadedPageCount + 1, totalPages)} / {totalPages} 页…
                    </span>
                  </div>
                ) : !isSearching && isHasMorePages ? (
                  <div className="p-2.5 text-center">
                    <Button
                      type="button"
                      variant="ghost"
                      size="sm"
                      className="h-7 w-full text-xs text-muted-foreground hover:text-foreground"
                      onClick={onLoadNextPage}
                    >
                      加载下一页（已载 {articles.length} / {totalCount} 篇）
                    </Button>
                  </div>
                ) : isHasMoreDom ? (
                  <div className="p-2.5 text-center">
                    <Button
                      type="button"
                      variant="ghost"
                      size="sm"
                      className="h-7 w-full text-xs text-muted-foreground hover:text-foreground"
                      onClick={() => setVisibleDomCount((prev) => prev + DOM_RENDER_STEP)}
                    >
                      展开更多（已展示 {visibleItems.length} / {displayList.length} 篇）
                    </Button>
                  </div>
                ) : totalCount > 0 ? (
                  <div className="py-3 text-center text-[11px] text-muted-foreground/65">
                    {isSearching ? `共命中 ${displayList.length} 篇` : `已加载全部 ${totalCount} 篇`}
                  </div>
                ) : null}
              </div>
            )}
          </div>
        </div>
      </Card>

      {/* 切换开发服 / 订阅源面板（100% 沿用 SideList BookCard 书架弹窗） */}
      <Dialog open={isShowServerDialog} onOpenChange={setIsShowServerDialog}>
        <DialogContent
          aria-describedby={void 0}
          className="w-[calc(100%-32px)] max-w-[900px] gap-0 p-0"
          onOpenAutoFocus={(e) => e.preventDefault()}
        >
          <DialogTitle className="sr-only">切换开发服 / 订阅源</DialogTitle>
          <div className="flex flex-col">
            <div className="flex flex-shrink-0 items-center justify-between border-b border-border px-6 py-3">
              <h3 className="text-base font-semibold">切换开发服 / 订阅源</h3>
              <div className="flex items-center gap-2 pr-6">
                {isNotNil(activeEndpoint) && (
                  <Button
                    type="button"
                    size="sm"
                    variant="outline"
                    className="h-7 gap-1.5 text-xs"
                    onClick={() => {
                      setIsShowServerDialog(false)
                      onOpenEditEndpoint(activeEndpoint)
                    }}
                  >
                    <Settings2 className="size-3.5" />
                    <span>编辑当前连接</span>
                  </Button>
                )}
                <Button
                  type="button"
                  size="sm"
                  className="h-7 gap-1.5 text-xs"
                  onClick={() => {
                    setIsShowServerDialog(false)
                    onOpenAddEndpoint()
                  }}
                >
                  <Plus className="size-3.5" />
                  <span>添加来源</span>
                </Button>
              </div>
            </div>

            <div
              className="flex flex-wrap justify-center gap-x-8 gap-y-10 overflow-y-auto px-6 pt-6 pb-6"
              style={{ maxHeight: 'calc(80vh - 56px)' }}
            >
              {endpoints.map((ep, index) => {
                const theme = BOOK_THEMES[index % BOOK_THEMES.length]
                const isCurrent = activeEndpoint?.id === ep.id
                const displayName = isCurrent && isNotNil(serverInfo) ? serverInfo.account.name : ep.name
                const avatarForBook =
                  isCurrent && isNotNil(resolvedAvatarUrl) && resolvedAvatarUrl !== '' ? resolvedAvatarUrl : void 0
                const countForBook = isCurrent ? totalCount : 0
                return (
                  <div
                    key={ep.id}
                    className={cn(
                      'flex cursor-pointer flex-col items-center rounded-xl pt-3.5 pr-4 pl-2 transition-all duration-300',
                      isCurrent ? 'selected-glow' : 'hover:bg-muted/40',
                    )}
                    style={{ width: 175, height: 215 }}
                    onClick={() => {
                      setIsShowServerDialog(false)
                      onSelectEndpoint(ep.id)
                    }}
                  >
                    <BookCard
                      onClick={() => {}}
                      initial={displayName.trim() !== '' ? displayName.trim()[0] : 'S'}
                      name={displayName}
                      avatar={avatarForBook}
                      avatarRadius="12px"
                      spineColors={theme.spine}
                      coverColors={theme.cover}
                      articleCount={countForBook}
                    />
                  </div>
                )
              })}
            </div>
          </div>
        </DialogContent>
      </Dialog>
    </>
  )
}

/** 单篇文章列表项：与原版 SideList ArticleItem 像素级同构 */
function DevArticleItem({
  article,
  isSelected,
  defaultAuthor,
  onClick,
}: {
  article: T_RenderableArticleItem
  isSelected: boolean
  defaultAuthor?: string
  onClick: () => void
}) {
  const {
    isSideListShowCover,
    isSideListShowTag,
    isSideListShowStamp,
    isSideListShowAuthor,
    isSideListShowSubtitle,
    isSideListStampDetail,
  } = useArticleViewerStore()

  const authorText = isString(article.author) && article.author !== '' ? article.author : defaultAuthor
  const parsedDay = useMemo(() => {
    const d = getDayjs(article.stamp)
    return d.isValid() ? d : null
  }, [article.stamp])

  return (
    <div
      data-article-key={article.id}
      className={cn(
        'cursor-pointer border-b border-border p-3 transition-all duration-200',
        'hover:bg-accent',
        isSelected && 'bg-primary hover:bg-primary/90',
      )}
      onClick={onClick}
    >
      <div className="min-w-0 flex-1 space-y-2">
        {/* 微信 2.35:1 + 1:1 双封面缩略行 */}
        {isSideListShowCover && isNotNil(article.cover) && article.cover.url !== '' && (() => {
          const cover = article.cover
          const isHas235 = isNotNil(cover.crops?.['picCrop_235_1'])
          const isHas11 = isNotNil(cover.crops?.['picCrop_1_1'])
          const isDeclared = isHas235 || isHas11
          const renderPlaceholder = (text: string) => (
            <div className="flex h-full w-full items-center justify-center text-[11px] text-muted-foreground/70">
              {text}
            </div>
          )
          return (
            <div className="flex gap-3" style={{ aspectRatio: '3.35 / 1' }}>
              <div
                className="min-w-0 flex-[2.35] overflow-hidden rounded-md bg-muted"
                style={isDeclared && !isHas235 ? void 0 : coverListItemStyle(cover, 'picCrop_235_1')}
              >
                {isDeclared && !isHas235 && renderPlaceholder('未设置')}
              </div>
              <div
                className="min-w-0 flex-1 overflow-hidden rounded-md bg-muted"
                style={isDeclared && !isHas11 ? void 0 : coverListItemStyle(cover, 'picCrop_1_1')}
              >
                {isDeclared && !isHas11 && renderPlaceholder('未设置')}
              </div>
            </div>
          )
        })()}

        {/* 标题 */}
        <h3
          className={cn(
            'text-left text-sm font-medium leading-snug',
            isSelected && 'text-white',
          )}
        >
          {article.title}
        </h3>

        {/* 副标题 / 摘要 */}
        {isSideListShowSubtitle && isString(article.subtitle) && article.subtitle !== '' && (
          <p
            className={cn(
              'line-clamp-2 text-left text-xs leading-snug',
              isSelected ? 'text-white/80' : 'text-muted-foreground',
            )}
          >
            {article.subtitle}
          </p>
        )}

        {/* 标签胶囊 */}
        {isSideListShowTag && isNotNil(article.tags) && article.tags.length > 0 && (
          <div className="flex flex-wrap gap-1">
            {article.tags.map((tag, index) => (
              <span
                key={`${tag}-${index}`}
                className={cn(
                  'inline-flex items-center rounded px-1.5 py-0.5 text-xs',
                  isSelected ? 'bg-white/20 text-white' : 'bg-primary/10 text-primary',
                )}
              >
                {tag}
              </span>
            ))}
          </div>
        )}

        {/* 日期+星期 与 作者 */}
        <div className="space-y-1 text-xs">
          {isSideListShowStamp && article.stamp !== '' && (
            <div
              className={cn(
                'flex items-center gap-1',
                isSelected ? 'text-white/80' : 'text-muted-foreground',
              )}
            >
              <Calendar className="h-3 w-3 shrink-0" />
              {isNotNil(parsedDay) ? (
                <span>
                  {parsedDay.format(isSideListStampDetail ? 'YYYY-MM-DD HH:mm:ss' : 'YYYY-MM-DD')}
                  <span className="ml-2">{defaultTo(WEEKDAYS[parsedDay.day()], '')}</span>
                </span>
              ) : (
                <span>{article.stamp}</span>
              )}
            </div>
          )}

          {isSideListShowAuthor && isString(authorText) && authorText !== '' && (
            <div
              className={cn(
                'flex items-center gap-1',
                isSelected ? 'text-white/80' : 'text-muted-foreground',
              )}
            >
              <UserRound className="h-3 w-3 shrink-0" />
              <span>{authorText}</span>
            </div>
          )}
        </div>
      </div>
    </div>
  )
}
