/** @jsxImportSource react */
/**
 * 左栏：推送列表。顶部是当前公众号——头像只是头像，标题直接用公众号名（导航栏已写「草稿箱」），下面一行小字
 * 是 AppID，名称旁是独立的「切换公众号」下拉（不同的草稿箱）；再加刷新。下面是标题搜索，再下面是草稿条目（最新在前），
 * 底部按页加载。没有账号 / 不在桌面运行时 / 接口报错各有自己的占位。
 *
 * 一条草稿就是一次推送，照发送的样子画：多图文画成卡片——头条是通栏封面 + 标题，其余每篇一行小图 + 标题，
 * 点哪篇预览哪篇；单篇草稿保持紧凑的一行。有未保存的修改或编排的草稿右上角带一个点。
 */
import { useEffect, useMemo, useState } from 'react'
import { useNavigate } from 'react-router'
import { Check, ChevronDown, FileStack, Image, Loader2, Plus, RefreshCw, Search, Settings2, Sparkles, X } from 'lucide-react'
import { Card } from '@shadcn/components/ui/card.tsx'
import {
  DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuSeparator, DropdownMenuTrigger,
} from '@shadcn/components/ui/dropdown-menu.tsx'
import { Input } from '@shadcn/components/ui/input.tsx'
import { Button } from '@shadcn/components/ui/button.tsx'
import { cn } from '@shadcn/lib/utils.ts'
import { defaultTo } from 'es-toolkit/compat'
import { isNotNil } from 'es-toolkit/predicate'
import { isDesktopRuntime } from '@dev/desktop'
import { getDayjs } from '@dev/utils/utDateTime/exDayjs'
import routerPaths from '@dev/router/paths.ts'
import type { I_DraftArticle, I_DraftSummary } from '@dev/wechatApi'
import { AvatarView } from '@apps/WechatSettings'
import type { T_DraftBox } from '../../hooks/useDraftBox'
import { draftTitleOf } from '../../draftTitle'
import { coverSourceOf, draftCoverStyle } from '../../draftCover'
import { NEW_PUSH_KEY, isPushDraftClean, useWechatDraftStore } from '../../store/useWechatDraftStore'
import { WechatApiErrorCard } from '../WechatApiErrorCard'

interface I_DraftListProps {
  box: T_DraftBox
  mediaId: string | undefined
  /** 正在看第几篇（头条为 0） */
  articleIndex: number
  isInDrawer?: boolean
}

const articleTitle = (article: I_DraftArticle | undefined): string => (article === undefined || article.title === '' ? '未命名' : article.title)

/** 缩略图：封面原图居中裁成方块；没有封面或加载失败回退为图标块 */
export function DraftThumb({ url, isSelected, size = 48 }: { url: string; isSelected: boolean; size?: number }) {
  const [isBroken, setIsBroken] = useState(false)
  useEffect(() => { setIsBroken(false) }, [url])
  const isUsable = url !== '' && !isBroken
  return (
    <div
      className={cn('flex shrink-0 items-center justify-center overflow-hidden rounded-md', isSelected ? 'bg-white/20 text-white/80' : 'bg-black/5 text-muted-foreground/50')}
      style={{ width: size, height: size }}
    >
      {isUsable ? (
        <img src={url} alt="" className="h-full w-full object-cover" referrerPolicy="no-referrer" draggable={false} onError={() => setIsBroken(true)} />
      ) : (
        <FileStack className="size-5" />
      )}
    </div>
  )
}

/** 未保存标记：有没写回微信的修改或编排时，条目右上角的一个点 */
function UnsavedDot() {
  return <span className="absolute right-2 top-2 size-2 rounded-full bg-amber-500 ring-2 ring-white" title="有未保存的修改" aria-label="有未保存的修改" />
}

/** 更新时间（列表条目脚注用） */
const updateTimeOf = (item: I_DraftSummary): string => (item.updateTime > 0 ? getDayjs(item.updateTime * 1000).format('MM-DD HH:mm') : '')

/** 单篇草稿：紧凑的一行（封面缩略图 + 标题 + 时间） */
function SingleDraftRow({ item, isSelected, isHasUnsaved, onOpen }: { item: I_DraftSummary; isSelected: boolean; isHasUnsaved: boolean; onOpen: (index: number) => void }) {
  const article = item.articles[0]
  const isPicMessage = article?.articleType === 'newspic'
  return (
    <button
      type="button"
      data-draft-id={item.mediaId}
      onClick={() => onOpen(0)}
      className={cn(
        'relative flex w-full items-start gap-3 border-b border-border px-3 py-3 text-left transition-colors duration-200 hover:bg-accent',
        isSelected && 'bg-primary hover:bg-primary/90',
      )}
    >
      <DraftThumb url={defaultTo(article?.thumbUrl, '')} isSelected={isSelected} />
      <div className="min-w-0 flex-1">
        <h3 className={cn('line-clamp-2 text-sm font-medium leading-snug', isSelected ? 'text-white' : '')}>{draftTitleOf(item)}</h3>
        <p className={cn('mt-1 flex items-center gap-1.5 text-xs', isSelected ? 'text-white/80' : 'text-muted-foreground')}>
          {isPicMessage && (
            <span className="inline-flex items-center gap-0.5 rounded bg-black/10 px-1 py-px text-[10px]"><Image className="size-2.5" />图片消息</span>
          )}
          {updateTimeOf(item)}
        </p>
      </div>
      {isHasUnsaved && <UnsavedDot />}
    </button>
  )
}

/** 多图文草稿：照发送的样子画——头条通栏封面 + 标题，其余每篇一行小图 + 标题 */
function MultiDraftCard({ item, isSelected, articleIndex, isHasUnsaved, onOpen }: {
  item: I_DraftSummary
  isSelected: boolean
  articleIndex: number
  isHasUnsaved: boolean
  onOpen: (index: number) => void
}) {
  const head = item.articles[0]
  return (
    <div
      data-draft-id={item.mediaId}
      className={cn('relative border-b border-border transition-colors duration-200', isSelected ? 'bg-primary' : '')}
    >
      {/* 头条 */}
      <button
        type="button"
        onClick={() => onOpen(0)}
        className={cn(
          'block w-full px-2.5 pt-2.5 pb-1 text-left transition-[opacity,background-color]',
          isSelected ? (articleIndex === 0 ? 'bg-white/20' : 'opacity-75 hover:opacity-100') : 'hover:bg-accent',
        )}
      >
        <div className="h-[122px] w-full overflow-hidden rounded-md bg-black/5" style={isNotNil(head) ? draftCoverStyle(coverSourceOf(head), '2.35_1') : undefined} />
        <h3 className={cn('line-clamp-2 px-0.5 pt-2 text-sm font-medium leading-snug', isSelected ? 'text-white' : '')}>{articleTitle(head)}</h3>
      </button>
      {/* 次条 */}
      {item.articles.slice(1).map((article, offset) => {
        const index = offset + 1
        const isViewing = isSelected && articleIndex === index
        return (
          <button
            key={`${index}-${article.thumbUrl}`}
            type="button"
            onClick={() => onOpen(index)}
            className={cn('flex w-full items-center gap-2.5 px-3 py-1.5 text-left transition-colors', isSelected ? (isViewing ? 'bg-white/20' : 'hover:bg-white/10') : 'hover:bg-accent')}
          >
            <div className="size-9 shrink-0 overflow-hidden rounded bg-black/5" style={draftCoverStyle(coverSourceOf(article), '1_1')} />
            <span className={cn('min-w-0 flex-1 truncate text-[13px] leading-5', isSelected ? 'text-white' : '')}>{articleTitle(article)}</span>
          </button>
        )
      })}
      <p className={cn('px-3 pt-1.5 pb-2 text-[11px]', isSelected ? 'text-white/75' : 'text-muted-foreground')}>
        共 {item.articles.length} 篇 · 一次推送{updateTimeOf(item) !== '' ? ` · ${updateTimeOf(item)}` : ''}
      </p>
      {isHasUnsaved && <UnsavedDot />}
    </div>
  )
}

/** 还没创建的新推送：列表顶上钉一行，编到一半切走了也找得回来 */
function NewPushRow({ slotCount, isSelected, onOpen }: { slotCount: number; isSelected: boolean; onOpen: () => void }) {
  return (
    <button
      type="button"
      data-draft-id={NEW_PUSH_KEY}
      onClick={onOpen}
      className={cn(
        'relative flex w-full items-start gap-3 border-b border-dashed border-border px-3 py-3 text-left transition-colors duration-200 hover:bg-accent',
        isSelected && 'bg-primary hover:bg-primary/90',
      )}
    >
      <div className={cn('flex size-12 shrink-0 items-center justify-center rounded-md', isSelected ? 'bg-white/20 text-white/80' : 'bg-black/5 text-muted-foreground/50')}>
        <Sparkles className="size-5" />
      </div>
      <div className="min-w-0 flex-1">
        <h3 className={cn('text-sm font-medium leading-snug', isSelected ? 'text-white' : '')}>新推送</h3>
        <p className={cn('mt-1 text-xs', isSelected ? 'text-white/80' : 'text-muted-foreground')}>{slotCount > 0 ? `${slotCount} 篇 · 还没创建` : '从零编排一次推送'}</p>
      </div>
    </button>
  )
}

/** 首屏加载的占位条（封面块 + 两行文字条） */
function SkeletonRow() {
  return (
    <div className="flex items-start gap-3 border-b border-border px-3 py-3">
      <div className="size-12 shrink-0 animate-pulse rounded-md bg-muted" />
      <div className="flex-1 space-y-2 pt-0.5">
        <div className="h-3.5 w-4/5 animate-pulse rounded bg-muted" />
        <div className="h-3 w-2/5 animate-pulse rounded bg-muted" />
      </div>
    </div>
  )
}

export default function DraftList({ box, mediaId, articleIndex, isInDrawer = false }: I_DraftListProps) {
  const navigate = useNavigate()
  const [query, setQuery] = useState('')
  const { setMobileDraftList } = useWechatDraftStore()
  const { draftList, accounts, activeAccount, pushDraftMap, articleEditMap } = box
  /** 去微信配置页添加公众号 */
  const goAddAccount = () => navigate(`/${routerPaths.wechatSettings}`)

  /** 标题搜索：任意一篇的标题包含关键字就留下这条草稿 */
  const keyword = query.trim().toLowerCase()
  const visibleItems = useMemo(
    () => draftList.items.filter((item) => keyword === '' || item.articles.some((article) => article.title.toLowerCase().includes(keyword))),
    [draftList.items, keyword],
  )
  const isHasMore = draftList.status === 'ready' && draftList.items.length < draftList.totalCount

  const openDraft = (item: I_DraftSummary, index: number) => {
    box.openArticle(item.mediaId, index)
    setMobileDraftList(false)
  }

  /** 这条草稿有没有没写回微信的东西：编排稿不是原样，或哪一篇有未保存的修改 */
  const isDraftDirty = (item: I_DraftSummary): boolean => {
    if (!isPushDraftClean(pushDraftMap[item.mediaId], item.mediaId, item.articles.length)) return true
    return Object.keys(articleEditMap).some((key) => key.startsWith(`${item.mediaId}:`))
  }

  /** 列表区的主体：按场景分占位 */
  const renderBody = () => {
    if (!isDesktopRuntime()) {
      return <p className="px-6 py-10 text-center text-sm leading-relaxed text-muted-foreground">浏览器里无法直连微信接口，请在桌面版应用里打开</p>
    }
    if (accounts.length === 0) {
      return (
        <div className="flex flex-col items-center justify-center px-4 py-12 text-center">
          <Settings2 className="size-8 text-muted-foreground/60" />
          <p className="mt-3 text-sm font-medium">还没有添加公众号账号</p>
          <p className="mt-1 text-xs text-muted-foreground">先在微信配置里添加并验证</p>
          <Button size="sm" variant="outline" className="mt-4" onClick={() => navigate(`/${routerPaths.wechatSettings}`)}>去添加账号</Button>
        </div>
      )
    }
    if (draftList.status === 'error' && isNotNil(draftList.failure)) {
      return <div className="p-3"><WechatApiErrorCard failure={draftList.failure} onRetry={() => void box.refresh()} /></div>
    }
    if (draftList.status === 'loading' && draftList.items.length === 0) {
      return <>{[0, 1, 2].map((index) => <SkeletonRow key={index} />)}</>
    }
    // 编到一半的新推送钉在列表顶上（搜「新推送」也能搜到它）；有它在就不算空、不算搜不到
    const newPushSlots = defaultTo(pushDraftMap[NEW_PUSH_KEY], { slots: [] }).slots.length
    const isShowNewPushRow = newPushSlots > 0 && (keyword === '' || '新推送'.includes(keyword))
    if (draftList.status === 'ready' && draftList.items.length === 0 && !isShowNewPushRow) {
      return (
        <div className="flex flex-col items-center justify-center px-4 py-12 text-center">
          <FileStack className="size-8 text-muted-foreground/60" />
          <p className="mt-3 text-sm text-muted-foreground">草稿箱是空的</p>
          <p className="mt-1 text-xs text-muted-foreground">点右上角 + 新建一次推送</p>
        </div>
      )
    }
    if (visibleItems.length === 0 && !isShowNewPushRow && keyword !== '') {
      return <p className="px-6 py-10 text-center text-sm text-muted-foreground">没有标题包含「{query.trim()}」的草稿</p>
    }
    return (
      <>
        {isShowNewPushRow && (
          <NewPushRow slotCount={newPushSlots} isSelected={mediaId === NEW_PUSH_KEY} onOpen={() => { box.openNewPush(); setMobileDraftList(false) }} />
        )}
        {visibleItems.map((item) => {
          const isSelected = item.mediaId === mediaId
          const isHasUnsaved = isDraftDirty(item)
          return item.articles.length > 1 ? (
            <MultiDraftCard key={item.mediaId} item={item} isSelected={isSelected} articleIndex={articleIndex} isHasUnsaved={isHasUnsaved} onOpen={(index) => openDraft(item, index)} />
          ) : (
            <SingleDraftRow key={item.mediaId} item={item} isSelected={isSelected} isHasUnsaved={isHasUnsaved} onOpen={(index) => openDraft(item, index)} />
          )
        })}
      </>
    )
  }

  return (
    <>
      <Card className={cn('h-full overflow-hidden p-0', isInDrawer && 'rounded-none')}>
        <div className="flex h-full flex-col">
          {/* 顶部：当前公众号——头像只是头像，标题直接用公众号名（下面一行小字 AppID），
              名称旁是独立的「切换公众号」下拉；一个账号都没有时只剩「添加公众号」 */}
          <div className="flex-shrink-0 bg-muted/60 px-3 py-2">
            <div className="flex items-center justify-between gap-2">
              {isNotNil(activeAccount) ? (
                <div className="flex min-w-0 items-center gap-2.5">
                  <AvatarView url={defaultTo(activeAccount.avatarUrl, '')} className="size-9 rounded-lg ring-1 ring-foreground/10">
                    <span className="flex h-full w-full items-center justify-center bg-primary/10 text-sm font-semibold text-primary">{activeAccount.name.slice(0, 1)}</span>
                  </AvatarView>
                  <div className="min-w-0 leading-tight">
                    <div className="flex items-center gap-1.5">
                      <h2 className="min-w-0 truncate text-sm font-semibold">{activeAccount.name}</h2>
                      {draftList.totalCount > 0 && (
                        <span className="inline-flex h-[18px] shrink-0 min-w-[18px] items-center justify-center rounded-full bg-primary/10 px-1.5 py-0 text-[10px] font-medium text-primary">
                          {draftList.totalCount}
                        </span>
                      )}
                    </div>
                    <p className="truncate font-mono text-[11px] text-muted-foreground">{activeAccount.appId}</p>
                  </div>
                  <DropdownMenu>
                    <DropdownMenuTrigger asChild>
                      <button
                        type="button"
                        aria-label="切换公众号"
                        title="切换公众号"
                        className="inline-flex h-7 shrink-0 items-center rounded-md px-1.5 text-muted-foreground transition-colors duration-200 hover:bg-foreground/5 hover:text-foreground focus-visible:ring-2 focus-visible:ring-ring focus-visible:outline-none data-[state=open]:bg-foreground/5 data-[state=open]:text-foreground"
                      >
                        <ChevronDown className="size-3.5" />
                      </button>
                    </DropdownMenuTrigger>
                    <DropdownMenuContent align="start" className="w-64 p-1.5">
                      {accounts.map((account) => {
                        const isCurrent = account.id === activeAccount.id
                        return (
                          <DropdownMenuItem key={account.id} onSelect={() => box.selectAccount(account.id)} className="gap-3 px-2 py-2">
                            <AvatarView url={defaultTo(account.avatarUrl, '')} className="size-9 rounded-lg">
                              <span className="flex h-full w-full items-center justify-center bg-primary/10 text-sm font-semibold text-primary">{account.name.slice(0, 1)}</span>
                            </AvatarView>
                            <span className="min-w-0 flex-1">
                              <span className="block truncate text-sm font-medium">{account.name}</span>
                              <span className="block truncate font-mono text-[11px] text-muted-foreground">{account.appId}</span>
                            </span>
                            {isCurrent && <Check className="shrink-0 text-primary" aria-hidden />}
                            {isCurrent && <span className="sr-only">当前</span>}
                          </DropdownMenuItem>
                        )
                      })}
                      <DropdownMenuSeparator />
                      <DropdownMenuItem onSelect={goAddAccount} className="gap-3 px-2 py-2 text-muted-foreground">
                        <span className="flex size-9 shrink-0 items-center justify-center rounded-lg border border-dashed"><Plus className="size-4" /></span>
                        添加公众号
                      </DropdownMenuItem>
                    </DropdownMenuContent>
                  </DropdownMenu>
                </div>
              ) : (
                <button
                  type="button"
                  onClick={goAddAccount}
                  className="inline-flex h-9 items-center gap-1.5 rounded-lg border border-dashed px-3 text-sm text-muted-foreground transition-colors duration-200 hover:bg-accent hover:text-foreground focus-visible:ring-2 focus-visible:ring-ring focus-visible:outline-none"
                >
                  <Plus className="size-4" />
                  添加公众号
                </button>
              )}
              <div className="flex items-center gap-1">
                <button
                  type="button"
                  onClick={() => { box.openNewPush(); setMobileDraftList(false) }}
                  className="flex h-8 w-8 items-center justify-center rounded-md transition-all duration-200 hover:bg-foreground/10 disabled:opacity-40"
                  aria-label="新建推送"
                  title="新建推送"
                  disabled={accounts.length === 0}
                >
                  <Plus className="h-4 w-4 text-foreground/70 hover:text-foreground" />
                </button>
                <button
                  type="button"
                  onClick={() => void box.refresh()}
                  className="flex h-8 w-8 items-center justify-center rounded-md transition-all duration-200 hover:bg-foreground/10 disabled:opacity-40"
                  aria-label="刷新草稿列表"
                  title="刷新"
                  disabled={draftList.isRefreshing || accounts.length === 0}
                >
                  <RefreshCw className={cn('h-4 w-4 text-foreground/70 hover:text-foreground', draftList.isRefreshing && 'animate-spin')} />
                </button>
                {isInDrawer && (
                  <button
                    type="button"
                    onClick={() => setMobileDraftList(false)}
                    className="flex h-8 w-8 items-center justify-center rounded-md transition-all duration-200 hover:bg-foreground/10"
                    aria-label="关闭"
                  >
                    <X className="h-4 w-4 text-foreground/70 hover:text-foreground" />
                  </button>
                )}
              </div>
            </div>
          </div>
          {/* 标题搜索 */}
          <div className="flex-shrink-0 border-b border-border px-3 py-2">
            <div className="relative">
              <Search className="pointer-events-none absolute left-2.5 top-1/2 size-3.5 -translate-y-1/2 text-muted-foreground/70" />
              <Input
                value={query}
                onChange={(event) => setQuery(event.target.value)}
                placeholder="搜索标题"
                aria-label="搜索草稿标题"
                className="h-8 pl-8 text-sm"
                disabled={draftList.items.length === 0}
              />
            </div>
          </div>
          <div className="min-h-0 flex-1 overflow-y-auto">{renderBody()}</div>
          {/* 底部：还有没取回来的页时按页加载 */}
          {isHasMore && (
            <div className="flex-shrink-0 border-t border-border px-3 py-2">
              <div className="flex items-center justify-between gap-2">
                <span className="text-[11px] text-muted-foreground">已显示 {draftList.items.length} / {draftList.totalCount}</span>
                <Button size="sm" variant="ghost" className="h-7 gap-1.5 px-2.5 text-xs" onClick={() => void box.loadMore()} disabled={draftList.isFetchingMore}>
                  {draftList.isFetchingMore && <Loader2 className="size-3.5 animate-spin" />}
                  {draftList.isFetchingMore ? '加载中…' : '加载更多'}
                </Button>
              </div>
            </div>
          )}
        </div>
      </Card>
    </>
  )
}
