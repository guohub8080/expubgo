/** @jsxImportSource react */
/**
 * 左栏：推送列表。顶部两行——第一行只有身份区（头像、公众号名、AppID、「切换公众号」下拉），
 * 第二行是搜索 + 新建 + 刷新；再下面是草稿条目（最新在前），底部按页加载。
 * 一次推送 = 一张大卡（`DraftPushCard`），保留微信原生卡片版式与 4px 蓝色外描边选中态。
 */
import { useEffect, useMemo, useState } from 'react'
import { useNavigate } from 'react-router'
import {
  Check,
  ChevronsUpDown,
  EyeOff,
  FileStack,
  Loader2,
  Plus,
  RefreshCw,
  Settings2,
  Sparkles,
  X,
} from 'lucide-react'
import { defaultTo } from 'es-toolkit/compat'
import { isNil, isNotNil } from 'es-toolkit/predicate'
import { Badge } from '@shadcn/components/ui/badge.tsx'
import { Button } from '@shadcn/components/ui/button.tsx'
import { Card } from '@shadcn/components/ui/card.tsx'
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from '@shadcn/components/ui/dropdown-menu.tsx'
import { SearchInput, ToolbarRow } from '@shadcn/components/ui/toolbar-row.tsx'
import { cn } from '@shadcn/lib/utils.ts'
import { isDesktopRuntime } from '@dev/desktop'
import routerPaths from '@dev/router/paths.ts'
import type { I_DraftArticle, I_DraftSummary } from '@dev/wechatApi'
import { AvatarView } from '@apps/WechatSettings'
import {
  isVirtualDemoWechatAccountId,
  type I_WechatApiAccount,
} from '@apps/WechatSettings/store/configStore'
import { coverSourceOf, draftCoverStyle } from '../../draftCover'
import { draftTitleOf } from '../../draftTitle'
import { useMaterialImage } from '../../hooks/materialImage'
import type { T_DraftBox } from '../../hooks/useDraftBox'
import {
  NEW_PUSH_KEY,
  articleEditKey,
  useWechatDraftStore,
  type T_DraftSlot,
} from '../../store/useWechatDraftStore'
import { VirtualDemoAvatar } from '../../VirtualDemoAvatar'
import { COVER_RATIO_MAIN, COVER_RATIO_SQUARE } from '../DraftInfoPanel/coverCrops'
import { WechatApiErrorCard } from '../WechatApiErrorCard'

interface I_DraftListProps {
  box: T_DraftBox
  mediaId: string | undefined
  articleIndex: number
  isInDrawer?: boolean
}

const articleTitle = (article: I_DraftArticle | undefined): string =>
  isNil(article) || article.title === '' ? '未命名' : article.title

/** 缩略图：封面原图居中裁成方块；没有封面或加载失败回退为图标块 */
export function DraftThumb({
  url,
  isSelected,
  size = 48,
}: {
  url: string
  isSelected: boolean
  size?: number
}) {
  const [isBroken, setIsBroken] = useState(false)
  useEffect(() => {
    setIsBroken(false)
  }, [url])
  const isUsable = url !== '' && !isBroken
  return (
    <div
      className={cn(
        'flex shrink-0 items-center justify-center overflow-hidden rounded-md',
        isSelected ? 'bg-primary-foreground/20 text-primary-foreground/80' : 'bg-muted text-muted-foreground/50',
      )}
      style={{ width: size, height: size }}
    >
      {isUsable ? (
        <img
          src={url}
          alt=""
          className="h-full w-full object-cover"
          referrerPolicy="no-referrer"
          draggable={false}
          onError={() => setIsBroken(true)}
        />
      ) : (
        <FileStack className="size-5" />
      )}
    </div>
  )
}

/** 未同步标记：右上角 6px 小黄点 */
function UnsavedDot() {
  return (
    <span
      className="absolute top-3 right-3 size-1.5 rounded-full bg-amber-500 ring-2 ring-card"
      title="有还没同步到微信后台的修改"
      aria-label="有还没同步到微信后台的修改"
    />
  )
}

function DraftArticleRow({
  account,
  item,
  article,
  total,
  isHead,
  isLast,
  isSelected,
  isHasUnsaved,
  onOpen,
}: {
  account: I_WechatApiAccount | undefined
  item: I_DraftSummary
  article: I_DraftArticle
  total: number
  isHead: boolean
  isLast: boolean
  isSelected: boolean
  isHasUnsaved: boolean
  onOpen: () => void
}) {
  const original = useMaterialImage({ account, mediaId: article.thumbMediaId })
  const cover =
    original.status === 'ready'
      ? { thumbUrl: original.url, crops: article.crops }
      : coverSourceOf(article)
  const digest = article.digest
  return (
    <button
      type="button"
      data-draft-id={item.mediaId}
      aria-current={isSelected ? 'true' : void 0}
      onClick={onOpen}
      className={cn(
        'relative flex w-full overflow-hidden text-left transition-colors duration-200 hover:bg-accent/40',
        isHead ? 'flex-col' : 'items-center',
        isHead && 'rounded-t-xl',
        isLast && 'rounded-b-xl',
        isSelected && 'z-10 outline-4 outline-primary',
      )}
    >
      {isHead ? (
        <div
          className="bg-black/5"
          style={{ aspectRatio: '2.35 / 1', ...draftCoverStyle(cover, COVER_RATIO_MAIN) }}
        />
      ) : (
        <div
          className="m-2 size-[60px] shrink-0 overflow-hidden rounded-lg bg-black/5"
          style={draftCoverStyle(cover, COVER_RATIO_SQUARE)}
        />
      )}
      <div
        className={cn(
          'min-w-0',
          isHead ? 'pt-2 pb-2.5 pl-2.5' : 'pt-2 pb-2',
          isHasUnsaved ? 'pr-8' : 'pr-2.5',
        )}
      >
        <h3 className="line-clamp-2 text-[13px] leading-[19px] font-medium tracking-tight">
          {total === 1 ? draftTitleOf(item) : articleTitle(article)}
        </h3>
        {digest !== '' && (
          <p
            className={cn(
              'mt-0.5 break-words text-[11px] leading-4 text-muted-foreground',
              isHead ? '' : 'line-clamp-2',
            )}
          >
            {digest}
          </p>
        )}
      </div>
      {isHasUnsaved && <UnsavedDot />}
    </button>
  )
}

function DraftPushCard({
  account,
  item,
  mediaId,
  articleIndex,
  isArticleDirty,
  onOpen,
}: {
  account: I_WechatApiAccount | undefined
  item: I_DraftSummary
  mediaId: string
  articleIndex: number
  isArticleDirty: (index: number) => boolean
  onOpen: (index: number) => void
}) {
  const total = item.articles.length
  const articleRows = item.articles.map((article, index) => (
    <DraftArticleRow
      key={`${item.mediaId}:${index}`}
      account={account}
      item={item}
      article={article}
      total={total}
      isHead={index === 0}
      isLast={index === total - 1}
      isSelected={mediaId === item.mediaId && articleIndex === index}
      isHasUnsaved={isArticleDirty(index)}
      onOpen={() => onOpen(index)}
    />
  ))
  return (
    <div
      data-push-id={item.mediaId}
      className="divide-y divide-border/70 rounded-xl bg-background shadow-[0_1px_2px_rgba(16,24,40,0.05)]"
    >
      {articleRows}
    </div>
  )
}

function NewPushRow({
  slotCount,
  isSelected,
  onOpen,
}: {
  slotCount: number
  isSelected: boolean
  onOpen: () => void
}) {
  return (
    <button
      type="button"
      data-draft-id={NEW_PUSH_KEY}
      aria-current={isSelected ? 'true' : void 0}
      onClick={onOpen}
      className={cn(
        'relative flex w-full flex-col overflow-hidden rounded-xl border border-dashed border-border bg-background text-left transition-colors duration-200 hover:bg-accent/40',
        isSelected && 'z-10 outline-4 outline-primary',
      )}
    >
      <div
        className="flex items-center justify-center bg-black/5 text-muted-foreground/45"
        style={{ aspectRatio: '2.35 / 1' }}
      >
        <Sparkles className="size-5" />
      </div>
      <div className="min-w-0 px-2.5 pt-2 pb-2.5">
        <h3 className="text-[13px] leading-[19px] font-medium tracking-tight">新推送</h3>
        <p className="mt-0.5 text-[11px] leading-4 text-muted-foreground">
          {slotCount > 0 ? '还没创建' : '从零编排一次推送'}
        </p>
      </div>
    </button>
  )
}

function SkeletonRow() {
  return (
    <div className="flex flex-col overflow-hidden rounded-xl bg-background">
      <div className="bg-muted" style={{ aspectRatio: '2.35 / 1' }} />
      <div className="px-2.5 pt-2 pb-2.5">
        <div className="h-3.5 w-4/5 animate-pulse rounded bg-muted" />
        <div className="mt-0.5 h-3 w-3/5 animate-pulse rounded bg-muted" />
      </div>
    </div>
  )
}

export default function DraftList({
  box,
  mediaId,
  articleIndex,
  isInDrawer = false,
}: I_DraftListProps) {
  const navigate = useNavigate()
  const [query, setQuery] = useState('')
  const { setMobileDraftList } = useWechatDraftStore()
  const { draftList, accounts, activeAccount, pushDraftMap, articleEditMap } = box
  const goAddAccount = () => navigate(`/${routerPaths.wechatSettings}`)

  const keyword = query.trim().toLowerCase()
  const visibleItems = useMemo(
    () =>
      draftList.items.filter(
        (item) =>
          keyword === '' ||
          item.articles.some((article) => article.title.toLowerCase().includes(keyword)),
      ),
    [draftList.items, keyword],
  )
  const isHasMore = draftList.status === 'ready' && draftList.items.length < draftList.totalCount

  const openDraft = (item: I_DraftSummary, index: number) => {
    box.openArticle(item.mediaId, index)
    setMobileDraftList(false)
  }

  const isArticleDirtyOf = (item: I_DraftSummary, index: number): boolean => {
    if (isNotNil(articleEditMap[articleEditKey(item.mediaId, index)])) return true
    const isOwnSlot = (slot: T_DraftSlot): boolean =>
      slot.source === 'wechat' && slot.mediaId === item.mediaId && slot.index === index
    if (
      Object.entries(pushDraftMap).some(
        ([ownerMediaId, draft]) =>
          ownerMediaId !== item.mediaId && draft.slots.some(isOwnSlot),
      )
    ) {
      return true
    }
    const own = pushDraftMap[item.mediaId]
    if (isNil(own)) return false
    return own.slots.findIndex(isOwnSlot) !== index
  }

  const renderBody = () => {
    if (!box.isVirtualDemo && !isDesktopRuntime()) {
      return (
        <p className="px-6 py-10 text-center text-sm leading-relaxed text-muted-foreground">
          浏览器里无法直连微信接口，请在桌面版应用里打开
        </p>
      )
    }
    if (accounts.length === 0) {
      return (
        <div className="flex flex-col items-center justify-center px-4 py-12 text-center">
          <Settings2 className="size-8 text-muted-foreground/60" />
          <p className="mt-3 text-sm font-medium">还没有添加公众号账号</p>
          <p className="mt-1 text-xs text-muted-foreground">先在微信配置里添加并验证</p>
          <Button
            size="sm"
            variant="outline"
            className="mt-4"
            onClick={() => navigate(`/${routerPaths.wechatSettings}`)}
          >
            去添加账号
          </Button>
        </div>
      )
    }
    if (draftList.status === 'error' && isNotNil(draftList.failure)) {
      return (
        <div className="p-3">
          <WechatApiErrorCard failure={draftList.failure} onRetry={() => void box.refresh()} />
        </div>
      )
    }
    if (draftList.status === 'loading' && draftList.items.length === 0) {
      return (
        <div className="flex flex-col gap-4 p-2">
          {[0, 1, 2].map((index) => (
            <SkeletonRow key={index} />
          ))}
        </div>
      )
    }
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
      return (
        <p className="px-6 py-10 text-center text-sm text-muted-foreground">
          没有标题包含「{query.trim()}」的草稿
        </p>
      )
    }
    return (
      <div className="flex flex-col gap-4 px-2 py-2">
        {isShowNewPushRow && (
          <NewPushRow
            slotCount={newPushSlots}
            isSelected={mediaId === NEW_PUSH_KEY}
            onOpen={() => {
              box.openNewPush()
              setMobileDraftList(false)
            }}
          />
        )}
        {visibleItems.map((item) => (
          <DraftPushCard
            key={item.mediaId}
            account={activeAccount}
            item={item}
            mediaId={defaultTo(mediaId, '')}
            articleIndex={articleIndex}
            isArticleDirty={(index) => isArticleDirtyOf(item, index)}
            onOpen={(index) => openDraft(item, index)}
          />
        ))}
      </div>
    )
  }

  return (
    <Card className={cn('h-full overflow-hidden p-0', isInDrawer && 'rounded-none')}>
      <div className="flex h-full flex-col">
        {/* 第一行：身份区 + 切换公众号（Base UI data-popup-open 高亮） */}
        <div className="flex-shrink-0 border-b border-border px-3 py-2.5">
          {isNotNil(activeAccount) ? (
            <div className="flex min-w-0 items-center justify-between gap-2">
              <div className="flex min-w-0 items-center gap-2.5">
                {box.isVirtualDemo ? (
                  <span className="inline-flex size-10 shrink-0 items-center justify-center">
                    <VirtualDemoAvatar />
                  </span>
                ) : (
                  <AvatarView
                    url={defaultTo(activeAccount.avatarUrl, '')}
                    className="size-10 rounded-lg ring-1 ring-border"
                  >
                    <span className="flex h-full w-full items-center justify-center bg-primary/10 text-base font-semibold text-primary">
                      {activeAccount.name.slice(0, 1)}
                    </span>
                  </AvatarView>
                )}
                <div className="min-w-0 leading-tight">
                  <div className="flex min-w-0 items-center gap-1.5">
                    <h2 className="min-w-0 truncate text-[15px] font-semibold tracking-tight">
                      {activeAccount.name}
                    </h2>
                    {box.isVirtualDemo ? (
                      <Badge variant="info" size="sm">
                        模拟
                      </Badge>
                    ) : draftList.totalCount > 0 ? (
                      <Badge variant="secondary" size="sm">
                        {draftList.totalCount}
                      </Badge>
                    ) : null}
                  </div>
                  <p className="mt-px truncate font-mono text-[11px] leading-4 text-muted-foreground">
                    {box.isVirtualDemo ? '本地虚拟样例 · 不连微信' : activeAccount.appId}
                  </p>
                </div>
              </div>
              <DropdownMenu>
                <DropdownMenuTrigger asChild>
                  <Button
                    variant="outline"
                    size="icon-xs"
                    aria-label="切换公众号"
                    title="切换公众号"
                    className="ml-auto shrink-0 text-muted-foreground hover:text-foreground data-popup-open:border-ring/50 data-popup-open:bg-accent/70 data-popup-open:text-foreground"
                  >
                    <ChevronsUpDown className="size-3.5" aria-hidden />
                  </Button>
                </DropdownMenuTrigger>
                <DropdownMenuContent align="start" className="w-64 p-1.5">
                  {accounts.map((account) => {
                    const isCurrent = account.id === activeAccount.id
                    const isItemDemo = isVirtualDemoWechatAccountId(account.id)
                    return (
                      <DropdownMenuItem
                        key={account.id}
                        onSelect={() => box.selectAccount(account.id)}
                        className="gap-3 px-2 py-2"
                      >
                        {isItemDemo ? (
                          <span className="inline-flex size-8 shrink-0 overflow-hidden rounded-lg">
                            <VirtualDemoAvatar />
                          </span>
                        ) : (
                          <AvatarView url={defaultTo(account.avatarUrl, '')} className="size-8 rounded-lg">
                            <span className="flex h-full w-full items-center justify-center bg-primary/10 text-xs font-semibold text-primary">
                              {account.name.slice(0, 1)}
                            </span>
                          </AvatarView>
                        )}
                        <span className="min-w-0 flex-1">
                          <span className="flex items-center gap-1.5 text-sm font-medium">
                            <span className="truncate">{account.name}</span>
                            {isItemDemo && (
                              <Badge variant="info" size="sm">
                                模拟
                              </Badge>
                            )}
                          </span>
                          <span className="block truncate font-mono text-[11px] text-muted-foreground">
                            {isItemDemo ? '本地虚拟演示数据' : account.appId}
                          </span>
                        </span>
                        {isCurrent && <Check className="size-4 shrink-0 text-primary" aria-hidden />}
                        {isCurrent && <span className="sr-only">当前</span>}
                      </DropdownMenuItem>
                    )
                  })}
                  <DropdownMenuSeparator />
                  <DropdownMenuItem onSelect={goAddAccount} className="gap-3 px-2 py-2 text-muted-foreground">
                    <span className="flex size-8 shrink-0 items-center justify-center rounded-lg border border-dashed border-border bg-control">
                      <Plus className="size-3.5" />
                    </span>
                    添加公众号
                  </DropdownMenuItem>
                </DropdownMenuContent>
              </DropdownMenu>
            </div>
          ) : (
            <Button
              variant="outline"
              size="sm"
              onClick={goAddAccount}
              className="w-full border-dashed text-muted-foreground hover:text-foreground"
            >
              <Plus className="size-3.5" />
              添加公众号
            </Button>
          )}
        </div>

        {/* 虚拟模拟样例专属轻量条 */}
        {box.isVirtualDemo && (
          <div className="flex flex-shrink-0 items-center justify-between gap-2 border-b border-border bg-primary/6 px-3 py-1.5 text-[11.5px]">
            <span className="min-w-0 truncate text-muted-foreground">
              {box.isCanHideVirtualDemo ? '虚拟演示账号，随时可隐藏' : '虚拟演示 · 添加账号后可隐藏'}
            </span>
            {box.isCanHideVirtualDemo ? (
              <Button variant="outline" size="xs" onClick={box.hideVirtualDemo}>
                <EyeOff className="size-3" />
                隐藏样例
              </Button>
            ) : (
              <Button variant="secondary" size="xs" onClick={goAddAccount}>
                <Plus className="size-3" />
                添加账号
              </Button>
            )}
          </div>
        )}

        {/* 第二行：标题搜索 + 新建 / 刷新（统一由 ToolbarRow size="sm" 锁死 32px 外高） */}
        <div className="flex-shrink-0 border-b border-border px-3 py-2">
          <ToolbarRow size="sm" className="flex-nowrap gap-1.5">
            <SearchInput
              value={query}
              onValueChange={setQuery}
              onClear={() => setQuery('')}
              placeholder="搜索标题"
              aria-label="搜索草稿标题"
              containerClassName="min-w-0 flex-1 sm:w-auto"
              disabled={draftList.items.length === 0}
            />
            <Button
              variant="outline"
              size="icon-sm"
              onClick={() => {
                box.openNewPush()
                setMobileDraftList(false)
              }}
              aria-label="新建推送"
              title={box.isVirtualDemo ? '虚拟样例暂不支持新建推送' : '新建推送'}
              disabled={accounts.length === 0 || box.isVirtualDemo}
            >
              <Plus className="size-3.5" />
            </Button>
            <Button
              variant="outline"
              size="icon-sm"
              onClick={() => void box.refresh()}
              aria-label="刷新草稿列表"
              title="刷新"
              disabled={draftList.isRefreshing || accounts.length === 0}
            >
              <RefreshCw className={cn('size-3.5', draftList.isRefreshing && 'animate-spin')} />
            </Button>
            {isInDrawer && (
              <Button
                variant="outline"
                size="icon-sm"
                onClick={() => setMobileDraftList(false)}
                aria-label="关闭"
              >
                <X className="size-3.5" />
              </Button>
            )}
          </ToolbarRow>
        </div>

        {/* 列表区浅灰底槽（保留微信原生卡片视觉对比） */}
        <div className="min-h-0 flex-1 overflow-y-auto bg-[color-mix(in_oklab,var(--color-muted),var(--color-border)_45%)]">
          {renderBody()}
        </div>

        {/* 底部按页加载 */}
        {isHasMore && (
          <div className="flex-shrink-0 border-t border-border px-3 py-2">
            <div className="flex items-center justify-between gap-2">
              <span className="font-mono text-[11px] text-muted-foreground tabular-nums">
                已显示 {draftList.items.length} / {draftList.totalCount}
              </span>
              <Button
                size="xs"
                variant="outline"
                onClick={() => void box.loadMore()}
                disabled={draftList.isFetchingMore}
              >
                {draftList.isFetchingMore && <Loader2 className="size-3 animate-spin" />}
                {draftList.isFetchingMore ? '加载中…' : '加载更多'}
              </Button>
            </div>
          </div>
        )}
      </div>
    </Card>
  )
}
