/** @jsxImportSource react */
/**
 * 微信高级开发左栏：100% 对齐原 ArticleViewer SideList 的头部、切换面板与文章列表项视觉规范。
 *
 * - 头部：32x32 发布者/服务器头像 + 「文章列表」+ 篇数胶囊 + 当前服务器名称与连接状态点，点击弹出书架式服务器切换对话框；
 * - 列表项：完全对齐 SideList ArticleItem（微信 2.35:1 + 1:1 双封面缩略行、标题、摘要、标签胶囊、日期+星期、作者，联动全局文章列表显示开关）。
 */
import { useEffect, useMemo, useRef, useState } from 'react'
import { Calendar, Plus, RefreshCw, Search, Server, Settings2, UserRound, X } from 'lucide-react'
import { defaultTo } from 'es-toolkit/compat'
import { isNil, isNotNil, isString } from 'es-toolkit/predicate'
import {
  buildDevServerUrl,
  type I_DevServerEntry,
  type I_DevServerGroup,
  type I_DevServerInfo,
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
  groups: I_DevServerGroup[]
  entries: I_DevServerEntry[]
  activeEntryId: string | null
  isInDrawer?: boolean
  onSelectEndpoint: (endpointId: string) => void
  onSelectEntry: (entryId: string) => void
  onOpenAddEndpoint: () => void
  onOpenEditEndpoint: (endpoint: I_HtmlDevEndpoint) => void
  onReconnect: () => void
  onCloseDrawer?: () => void
}

const STATUS_META: Readonly<
  Record<T_HtmlDevConnectionStatus, { label: string; dotClass: string }>
> = {
  disconnected: { label: '未连接', dotClass: 'bg-slate-400' },
  connecting: { label: '连接中', dotClass: 'bg-blue-500 animate-pulse' },
  connected: { label: '已连接', dotClass: 'bg-emerald-500' },
  reconnecting: { label: '重连中', dotClass: 'bg-amber-500 animate-pulse' },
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

export default function HtmlDevSideList({
  endpoints,
  activeEndpoint,
  connectionStatus,
  connectionError,
  serverInfo,
  groups,
  entries,
  activeEntryId,
  isInDrawer = false,
  onSelectEndpoint,
  onSelectEntry,
  onOpenAddEndpoint,
  onOpenEditEndpoint,
  onReconnect,
  onCloseDrawer,
}: I_HtmlDevSideListProps) {
  const [searchQuery, setSearchQuery] = useState('')
  const [isSearchOpen, setIsSearchOpen] = useState(false)
  const [selectedGroupId, setSelectedGroupId] = useState<string>('__all__')
  const [isShowServerDialog, setIsShowServerDialog] = useState(false)
  const listContainerRef = useRef<HTMLDivElement>(null)

  // 切换服务器时若旧分组不存在则自动归回「全部」
  useEffect(() => {
    if (selectedGroupId !== '__all__' && !groups.some((g) => g.id === selectedGroupId)) {
      setSelectedGroupId('__all__')
    }
  }, [groups, selectedGroupId])

  // 选中文章变化后，列表容器内部平滑滚动到可视区（对齐原版 SideList）
  useEffect(() => {
    if (isNil(activeEntryId) || isNil(listContainerRef.current)) return
    const timer = setTimeout(() => {
      const container = listContainerRef.current
      if (isNil(container)) return
      const el = container.querySelector(`[data-article-key="${CSS.escape(activeEntryId)}"]`)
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
  }, [activeEntryId])

  const filteredEntries = useMemo(() => {
    const q = searchQuery.trim().toLowerCase()
    return entries.filter((entry) => {
      if (selectedGroupId !== '__all__' && entry.groupId !== selectedGroupId) return false
      if (q === '') return true
      return (
        entry.title.toLowerCase().includes(q) ||
        entry.id.toLowerCase().includes(q) ||
        entry.previewPath.toLowerCase().includes(q) ||
        (isNotNil(entry.subtitle) && entry.subtitle.toLowerCase().includes(q)) ||
        (isNotNil(entry.author) && entry.author.toLowerCase().includes(q)) ||
        (isNotNil(entry.tags) && entry.tags.some((t) => t.toLowerCase().includes(q))) ||
        (isNotNil(entry.sourcePath) && entry.sourcePath.toLowerCase().includes(q))
      )
    })
  }, [entries, selectedGroupId, searchQuery])

  const statusMeta = STATUS_META[connectionStatus]
  const displayServerTitle = isNotNil(activeEndpoint)
    ? isNotNil(serverInfo)
      ? serverInfo.project.name
      : activeEndpoint.name
    : '未连接服务器'
  const rawAvatar = serverInfo?.project.avatar
  const resolvedAvatarUrl =
    isNotNil(rawAvatar) && rawAvatar.trim() !== ''
      ? /^https?:\/\/|^data:/i.test(rawAvatar.trim())
        ? rawAvatar.trim()
        : isNotNil(activeEndpoint)
          ? buildDevServerUrl({ baseUrl: activeEndpoint.baseUrl, path: rawAvatar.trim() })
          : null
      : null
  const avatarInitial = displayServerTitle.trim() !== '' ? displayServerTitle.trim()[0] : '?'

  return (
    <>
      <Card className={cn('h-full overflow-hidden p-0', isInDrawer && 'rounded-none border-0 shadow-none')}>
        <div className="flex h-full flex-col">
          {/* 顶部：完全对齐原版 SideList（bg-muted/60 px-3 py-2 + 32x32 头像 + 文章列表 + 篇数胶囊） */}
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
                {isNotNil(resolvedAvatarUrl) ? (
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
                      {filteredEntries.length}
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
                    onClick={onReconnect}
                    title="重新连接并刷新列表"
                    aria-label="重新连接"
                    className="flex h-8 w-8 cursor-pointer items-center justify-center rounded-md p-0 transition-all duration-200 hover:bg-foreground/10"
                  >
                    <RefreshCw
                      className={cn(
                        'h-3.5 w-3.5 text-foreground/70 hover:text-foreground',
                        connectionStatus === 'connecting' || connectionStatus === 'reconnecting' ? 'animate-spin' : '',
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

          {/* 搜索框与分组筛选条（仅开启搜索或存在多个分类目录时渲染） */}
          {(isSearchOpen || groups.length > 1) && (
            <div className="flex-shrink-0 space-y-2 border-b border-border bg-muted/25 px-3 py-2">
              {isSearchOpen && (
                <div className="relative">
                  <Input
                    value={searchQuery}
                    onChange={(e) => setSearchQuery(e.target.value)}
                    placeholder="搜索标题、标签、作者或路径…"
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
              )}
              {groups.length > 1 && (
                <div className="flex flex-wrap gap-1">
                  <button
                    type="button"
                    onClick={() => setSelectedGroupId('__all__')}
                    className={cn(
                      'cursor-pointer rounded px-2 py-0.5 text-xs transition-colors',
                      selectedGroupId === '__all__'
                        ? 'bg-primary text-primary-foreground'
                        : 'bg-primary/10 text-primary hover:bg-primary/20',
                    )}
                  >
                    全部
                  </button>
                  {groups.map((g) => (
                    <button
                      key={g.id}
                      type="button"
                      onClick={() => setSelectedGroupId(g.id)}
                      className={cn(
                        'cursor-pointer rounded px-2 py-0.5 text-xs transition-colors',
                        selectedGroupId === g.id
                          ? 'bg-primary text-primary-foreground'
                          : 'bg-muted text-muted-foreground hover:text-foreground',
                      )}
                    >
                      {g.name}
                    </button>
                  ))}
                </div>
              )}
            </div>
          )}

          {/* 文章列表滚动区（零内边距贴边分割线，与原版 SideList 完全一致） */}
          <div ref={listContainerRef} className="min-h-0 flex-1 overflow-y-auto">
            {isNil(activeEndpoint) ? (
              <div className="flex h-full flex-col items-center justify-center gap-3 px-4 py-12 text-center">
                <div className="flex h-12 w-12 items-center justify-center rounded-full bg-muted">
                  <Server className="size-5 text-muted-foreground" />
                </div>
                <div className="space-y-1">
                  <p className="text-sm font-medium text-foreground">尚未连接开发服务器</p>
                  <p className="text-xs leading-relaxed text-muted-foreground">
                    启动你的本地或局域网开发服务后，添加地址即可实时预览与调参
                  </p>
                </div>
                <Button type="button" size="sm" className="gap-1.5" onClick={onOpenAddEndpoint}>
                  <Plus className="size-3.5" />
                  <span>连接开发服务器</span>
                </Button>
              </div>
            ) : connectionStatus === 'error' ? (
              <div className="m-3 space-y-2.5 rounded-lg border border-destructive/25 bg-destructive/6 p-3 text-xs">
                <p className="font-medium text-destructive">连接失败</p>
                <p className="leading-relaxed text-destructive/90">
                  {isNotNil(connectionError) ? connectionError : '请检查服务器是否已启动'}
                </p>
                <div className="flex gap-1.5 pt-1">
                  <Button type="button" size="sm" variant="outline" className="h-7 flex-1 text-xs" onClick={onReconnect}>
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
            ) : filteredEntries.length === 0 ? (
              <div className="py-12 px-4 text-center text-sm text-muted-foreground">
                {entries.length === 0 ? '当前服务器暂无文章' : '没有匹配的文章'}
              </div>
            ) : (
              <div>
                {filteredEntries.map((entry) => (
                  <DevArticleItem
                    key={entry.id}
                    entry={entry}
                    isSelected={activeEntryId === entry.id}
                    defaultAuthor={isNotNil(serverInfo) ? serverInfo.project.name : void 0}
                    onClick={() => onSelectEntry(entry.id)}
                  />
                ))}
              </div>
            )}
          </div>
        </div>
      </Card>

      {/* 切换开发服务器面板（100% 沿用 SideList「切换发布者」BookCard 书架弹窗） */}
      <Dialog open={isShowServerDialog} onOpenChange={setIsShowServerDialog}>
        <DialogContent
          aria-describedby={void 0}
          className="w-[calc(100%-32px)] max-w-[900px] gap-0 p-0"
          onOpenAutoFocus={(e) => e.preventDefault()}
        >
          <DialogTitle className="sr-only">切换开发服务器</DialogTitle>
          <div className="flex flex-col">
            <div className="flex flex-shrink-0 items-center justify-between border-b border-border px-6 py-3">
              <h3 className="text-base font-semibold">切换开发服务器</h3>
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
                  <span>添加服务器</span>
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
                const displayName = isCurrent && isNotNil(serverInfo) ? serverInfo.project.name : ep.name
                const avatarForBook = isCurrent && isNotNil(resolvedAvatarUrl) ? resolvedAvatarUrl : void 0
                const countForBook = isCurrent ? entries.length : 0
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
  entry,
  isSelected,
  defaultAuthor,
  onClick,
}: {
  entry: I_DevServerEntry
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

  const authorText = isString(entry.author) && entry.author !== '' ? entry.author : defaultAuthor
  const parsedDay = useMemo(() => {
    const d = getDayjs(entry.stamp)
    return d.isValid() ? d : null
  }, [entry.stamp])

  return (
    <div
      data-article-key={entry.id}
      className={cn(
        'cursor-pointer border-b border-border p-3 transition-all duration-200',
        'hover:bg-accent',
        isSelected && 'bg-primary hover:bg-primary/90',
      )}
      onClick={onClick}
    >
      <div className="min-w-0 flex-1 space-y-2">
        {/* 微信 2.35:1 + 1:1 双封面缩略行（3.35:1 组合比例，与原版 SideList 完全一致） */}
        {isSideListShowCover && isNotNil(entry.cover) && entry.cover.url !== '' && (() => {
          const cover = entry.cover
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
          {entry.title}
        </h3>

        {/* 副标题 / 摘要 */}
        {isSideListShowSubtitle && isString(entry.subtitle) && entry.subtitle !== '' && (
          <p
            className={cn(
              'line-clamp-2 text-left text-xs leading-snug',
              isSelected ? 'text-white/80' : 'text-muted-foreground',
            )}
          >
            {entry.subtitle}
          </p>
        )}

        {/* 标签胶囊 */}
        {isSideListShowTag && isNotNil(entry.tags) && entry.tags.length > 0 && (
          <div className="flex flex-wrap gap-1">
            {entry.tags.map((tag, index) => (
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
          {isSideListShowStamp && entry.stamp !== '' && (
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
                <span>{entry.stamp}</span>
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
