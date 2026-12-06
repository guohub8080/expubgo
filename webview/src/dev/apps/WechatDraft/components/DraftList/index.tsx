/** @jsxImportSource react */
/**
 * 左栏：草稿列表。顶部是当前公众号（点头像切换账号）+ 刷新；下面是草稿条目（最新在前），
 * 底部按页加载。没有账号 / 不在桌面运行时 / 接口报错各有自己的占位。
 */
import { useEffect, useState } from 'react'
import { useNavigate } from 'react-router'
import { FileStack, Loader2, RefreshCw, Settings2, X } from 'lucide-react'
import { Card } from '@shadcn/components/ui/card.tsx'
import { Dialog, DialogContent, DialogTitle } from '@shadcn/components/ui/dialog.tsx'
import { Button } from '@shadcn/components/ui/button.tsx'
import { cn } from '@shadcn/lib/utils.ts'
import { defaultTo } from 'es-toolkit/compat'
import { isNotNil } from 'es-toolkit/predicate'
import { isDesktopRuntime } from '@dev/desktop'
import { getDayjs } from '@dev/utils/utDateTime/exDayjs'
import routerPaths from '@dev/router/paths.ts'
import type { I_DraftSummary } from '@dev/wechatApi'
import { AvatarView } from '@apps/WechatSettings'
import type { T_DraftBox } from '../../hooks/useDraftBox'
import { draftTitleOf } from '../../draftTitle'
import { useWechatDraftStore } from '../../store/useWechatDraftStore'
import { WechatApiErrorCard } from '../WechatApiErrorCard'

interface I_DraftListProps {
  box: T_DraftBox
  mediaId: string | undefined
  isInDrawer?: boolean
}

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

/** 列表里的一条草稿：左边封面缩略图，右边标题 + 篇数 + 更新时间 */
function DraftItem({ item, isSelected, onClick }: { item: I_DraftSummary; isSelected: boolean; onClick: () => void }) {
  const head = item.articles[0]
  return (
    <button
      type="button"
      data-draft-id={item.mediaId}
      onClick={onClick}
      className={cn(
        'flex w-full items-start gap-3 border-b border-border px-3 py-3 text-left transition-colors duration-200 hover:bg-accent',
        isSelected && 'bg-primary hover:bg-primary/90',
      )}
    >
      <DraftThumb url={defaultTo(head?.thumbUrl, '')} isSelected={isSelected} />
      <div className="min-w-0 flex-1">
        <h3 className={cn('line-clamp-2 text-sm font-medium leading-snug', isSelected ? 'text-white' : '')}>{draftTitleOf(item)}</h3>
        <p className={cn('mt-1 text-xs', isSelected ? 'text-white/80' : 'text-muted-foreground')}>
          {item.articles.length > 1 ? `${item.articles.length} 篇 · ` : ''}
          {item.updateTime > 0 ? getDayjs(item.updateTime * 1000).format('YYYY-MM-DD HH:mm') : ''}
        </p>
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

export default function DraftList({ box, mediaId, isInDrawer = false }: I_DraftListProps) {
  const navigate = useNavigate()
  const [isShowAccountDialog, setIsShowAccountDialog] = useState(false)
  const { setMobileDraftList } = useWechatDraftStore()
  const { draftList, accounts, activeAccount } = box
  const isHasMore = draftList.status === 'ready' && draftList.items.length < draftList.totalCount

  const openDraft = (item: I_DraftSummary) => {
    navigate(`/${routerPaths.wechatDraft}/${encodeURIComponent(item.mediaId)}`)
    setMobileDraftList(false)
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
    if (draftList.status === 'ready' && draftList.items.length === 0) {
      return (
        <div className="flex flex-col items-center justify-center px-4 py-12 text-center">
          <FileStack className="size-8 text-muted-foreground/60" />
          <p className="mt-3 text-sm text-muted-foreground">草稿箱是空的</p>
        </div>
      )
    }
    return draftList.items.map((item) => (
      <DraftItem key={item.mediaId} item={item} isSelected={item.mediaId === mediaId} onClick={() => openDraft(item)} />
    ))
  }

  return (
    <>
      <Card className={cn('h-full overflow-hidden p-0', isInDrawer && 'rounded-none')}>
        <div className="flex h-full flex-col">
          {/* 顶部：当前公众号（加了多个账号时点头像切换）+ 刷新 */}
          <div className="flex-shrink-0 bg-muted/60 px-3 py-2">
            <div className="flex items-center justify-between">
              <button
                type="button"
                onClick={() => { if (accounts.length > 1) setIsShowAccountDialog(true) }}
                className={cn('flex items-center gap-2 rounded-xl px-3 py-1.5 -ml-1.5 transition-colors duration-200', accounts.length > 1 && 'cursor-pointer hover:bg-foreground/5')}
              >
                <AvatarView url={defaultTo(activeAccount?.avatarUrl, '')} className="size-8 rounded-lg" />
                <div className="flex flex-col text-left leading-tight">
                  <div className="flex items-center gap-2">
                    <h2 className="text-base font-semibold">草稿箱</h2>
                    {draftList.totalCount > 0 && (
                      <span className="inline-flex h-[18px] min-w-[18px] items-center justify-center rounded-full bg-primary/10 px-1.5 py-0 text-[10px] font-medium text-primary">
                        {draftList.totalCount}
                      </span>
                    )}
                  </div>
                  {activeAccount !== undefined && <span className="text-[11px] font-medium text-muted-foreground">{activeAccount.name}</span>}
                </div>
              </button>
              <div className="flex items-center gap-1">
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
          <div className="border-t border-border" />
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

      {/* 切换公众号：只有添加了多个账号才点得开 */}
      <Dialog open={isShowAccountDialog} onOpenChange={setIsShowAccountDialog}>
        <DialogContent aria-describedby={undefined} className="max-w-sm rounded-lg">
          <DialogTitle>切换公众号</DialogTitle>
          <div className="flex flex-col gap-1">
            {accounts.map((account) => {
              const isCurrent = account.id === activeAccount?.id
              return (
                <button
                  key={account.id}
                  type="button"
                  onClick={() => { box.selectAccount(account.id); setIsShowAccountDialog(false) }}
                  className={cn('flex items-center gap-3 rounded-lg px-3 py-2 text-left transition-colors', isCurrent ? 'bg-primary text-white hover:bg-primary/90' : 'hover:bg-accent')}
                >
                  <AvatarView url={defaultTo(account.avatarUrl, '')} className="size-9 rounded-lg" />
                  <span className="min-w-0 flex-1">
                    <span className="block truncate text-sm font-medium">{account.name}</span>
                    <span className={cn('block truncate font-mono text-[11px]', isCurrent ? 'text-white/80' : 'text-muted-foreground')}>{account.appId}</span>
                  </span>
                </button>
              )
            })}
          </div>
        </DialogContent>
      </Dialog>
    </>
  )
}
