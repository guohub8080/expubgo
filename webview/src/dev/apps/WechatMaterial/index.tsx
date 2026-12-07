/** @jsxImportSource react */
/**
 * 素材库 —— 公众号永久素材的管理页：按类型列出（图片 / 语音 / 视频 / 图文），滚到底自动取下一页，
 * 按名称搜索已加载的，点开看详情，能上传、删除。
 *
 * 数据全部来自官方接口：素材列表（material/batchget_material，每页最多 20 条、最新在前）、
 * 各类计数（get_materialcount）、上传（add_material）、删除（del_material）。调用凭据来自
 * 「微信配置」里已验证的公众号账号；请求经桌面接缝发出，浏览器里打不开微信接口，页面会直接说明。
 * 这里只能管永久素材：正文图（media/uploadimg）不进素材库、临时素材三天有效，都不在这一页。
 * 数据编排只有页面级的一份（useMaterialLibrary），其余都是它的显示层。
 */
import { useEffect, useMemo, useRef, useState } from 'react'
import { useNavigate } from 'react-router'
import { FileStack, ImageOff, Loader2, RefreshCw, Search, Settings2 } from 'lucide-react'
import { Dialog, DialogContent, DialogTitle } from '@shadcn/components/ui/dialog.tsx'
import {
  AlertDialog, AlertDialogAction, AlertDialogCancel, AlertDialogContent, AlertDialogDescription, AlertDialogFooter, AlertDialogHeader, AlertDialogTitle,
} from '@shadcn/components/ui/alert-dialog.tsx'
import { Input } from '@shadcn/components/ui/input.tsx'
import { Button } from '@shadcn/components/ui/button.tsx'
import { cn } from '@shadcn/lib/utils.ts'
import { defaultTo } from 'es-toolkit/compat'
import { isNil, isNotNil } from 'es-toolkit/predicate'
import { isDesktopRuntime } from '@dev/desktop'
import { WECHAT_MATERIAL_TYPES, type I_MaterialItem, type T_MaterialType } from '@dev/wechatApi'
import routerPaths from '@dev/router/paths.ts'
import { AvatarView } from '@apps/WechatSettings'
import { WechatApiErrorCard } from '@apps/WechatDraft/components/WechatApiErrorCard'
import WechatMaterialIcon from './icon'
import { useWechatMaterialStore } from './store/useWechatMaterialStore'
import { useMaterialLibrary } from './hooks/useMaterialLibrary'
import { MATERIAL_TYPE_LABELS, copyToClipboard, materialCountOf, materialNameOf } from './utils'
import MaterialCard from './components/MaterialCard'
import MaterialDetail from './components/MaterialDetail'
import UploadButton from './components/UploadButton'

export default function WechatMaterial() {
  const navigate = useNavigate()
  const library = useMaterialLibrary()
  const { setSelectedMaterial } = useWechatMaterialStore()
  const [query, setQuery] = useState('')
  const [isShowAccountDialog, setIsShowAccountDialog] = useState(false)
  /** 卡片上点了删除、等确认的那一条 */
  const [pendingDelete, setPendingDelete] = useState<I_MaterialItem | null>(null)
  const { accounts, activeAccount, materialType, materialList, materialCount } = library

  /** 滚到底部附近自动取下一页。观察器只报「进出」：首屏到位时哨兵可能本来就在视口里（不会再报一次），
   *  所以把「在附近」存成状态，列表每变一次（首屏到了、追加了一页、换类型）都重新判断 */
  const sentinelRef = useRef<HTMLDivElement>(null)
  const [isSentinelNear, setIsSentinelNear] = useState(false)
  const loadMoreRef = useRef(library.loadMore)
  loadMoreRef.current = library.loadMore
  useEffect(() => {
    const node = sentinelRef.current
    if (isNil(node)) return
    const observer = new IntersectionObserver(
      (entries) => { setIsSentinelNear(entries.some((entry) => entry.isIntersecting)) },
      { rootMargin: '600px 0px' },
    )
    observer.observe(node)
    return () => observer.disconnect()
  }, [])
  // 依赖不收 isFetchingMore：取下一页失败时不自动重试，滚出去再滚回来才会再试
  useEffect(() => {
    if (!isSentinelNear) return
    void loadMoreRef.current()
  }, [isSentinelNear, materialList.status, materialList.type, materialList.items.length])

  /** 名称搜索：只搜已经加载进来的（没加载的页要滚到底才取） */
  const keyword = query.trim().toLowerCase()
  const visibleItems = useMemo(
    () => materialList.items.filter((item) => keyword === '' || [item.name, ...item.newsTitles].some((text) => text.toLowerCase().includes(keyword))),
    [materialList.items, keyword],
  )
  const isHasMore = materialList.status === 'ready' && materialList.items.length < materialList.totalCount
  const isCanOperate = accounts.length > 0 && isDesktopRuntime()

  const typeLabel = (type: T_MaterialType) => MATERIAL_TYPE_LABELS[type]

  /** 主体：按场景分占位 */
  const renderBody = () => {
    if (!isDesktopRuntime()) {
      return (
        <div className="flex flex-col items-center justify-center rounded-xl border bg-card px-4 py-14 text-center">
          <ImageOff className="size-9 text-muted-foreground/50" />
          <p className="mt-3 text-sm text-muted-foreground">浏览器里无法直连微信接口，请在桌面版应用里打开</p>
        </div>
      )
    }
    if (accounts.length === 0) {
      return (
        <div className="flex flex-col items-center justify-center rounded-xl border bg-card px-4 py-14 text-center">
          <Settings2 className="size-9 text-muted-foreground/60" />
          <p className="mt-3 text-sm font-medium">还没有添加公众号账号</p>
          <p className="mt-1 text-xs text-muted-foreground">先在微信配置里添加并验证</p>
          <Button size="sm" variant="outline" className="mt-4" onClick={() => navigate(`/${routerPaths.wechatSettings}`)}>去添加账号</Button>
        </div>
      )
    }
    if (materialList.status === 'error' && !isNil(materialList.failure)) {
      return <div className="mx-auto max-w-xl py-6"><WechatApiErrorCard failure={materialList.failure} onRetry={() => void library.refresh()} /></div>
    }
    if (materialList.status === 'loading' || materialList.status === 'idle') {
      return (
        <div className="grid gap-3 [grid-template-columns:repeat(auto-fill,minmax(132px,1fr))]">
          {Array.from({ length: 12 }, (_value, index) => (
            <div key={index} className="overflow-hidden rounded-lg border">
              <div className="aspect-square animate-pulse bg-muted" />
              <div className="space-y-1.5 px-2.5 py-2"><div className="h-3 w-4/5 animate-pulse rounded bg-muted" /><div className="h-2.5 w-2/5 animate-pulse rounded bg-muted" /></div>
            </div>
          ))}
        </div>
      )
    }
    if (materialList.items.length === 0) {
      return (
        <div className="flex flex-col items-center justify-center rounded-xl border border-dashed px-4 py-14 text-center">
          <FileStack className="size-9 text-muted-foreground/50" />
          <p className="mt-3 text-sm text-muted-foreground">素材库里的{typeLabel(materialList.type)}是空的</p>
          {materialList.type === 'image' && <p className="mt-1 text-xs text-muted-foreground">点右上角「上传素材」传几张进来</p>}
        </div>
      )
    }
    if (visibleItems.length === 0) {
      return (
        <div className="flex flex-col items-center justify-center rounded-xl border border-dashed px-4 py-14 text-center">
          <p className="text-sm text-muted-foreground">已加载的 {materialList.items.length} 条里没有名称包含「{query.trim()}」的</p>
          {isHasMore && <p className="mt-1 text-xs text-muted-foreground">还有没加载进来的，滚到底会继续取</p>}
        </div>
      )
    }
    return (
      <div className="grid gap-3 [grid-template-columns:repeat(auto-fill,minmax(132px,1fr))]">
        {visibleItems.map((item) => (
          <MaterialCard
            key={item.mediaId}
            item={item}
            type={materialList.type}
            isDisabled={library.isRemoving}
            onOpen={setSelectedMaterial}
            onCopyUrl={(target) => void copyToClipboard({ value: target.url, label: '地址' })}
            onDelete={setPendingDelete}
          />
        ))}
      </div>
    )
  }

  return (
    <section className="w-full px-4 pt-3 pb-8">
      <div className="mx-auto w-full max-w-6xl">
        {/* 头部：标题 + 当前公众号（加了多个账号时点头像切换）+ 上传 + 刷新 */}
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-3">
            <WechatMaterialIcon className="size-9" />
            <div className="leading-tight">
              <h1 className="text-lg font-semibold">素材库</h1>
              <p className="text-xs text-muted-foreground">公众号的永久素材</p>
            </div>
          </div>
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => { if (accounts.length > 1) setIsShowAccountDialog(true) }}
              className={cn('flex items-center gap-2 rounded-lg py-1 pl-1 pr-2.5 transition-colors duration-200', accounts.length > 1 && 'hover:bg-foreground/5')}
              title={accounts.length > 1 ? '切换公众号' : undefined}
            >
              <AvatarView url={defaultTo(activeAccount?.avatarUrl, '')} className="size-7 rounded-md" />
              <span className="max-w-[140px] truncate text-xs font-medium text-muted-foreground">{activeAccount?.name}</span>
            </button>
            <UploadButton library={library} isDisabled={!isCanOperate} />
            <button
              type="button"
              onClick={() => void library.refresh()}
              className="flex h-7 w-7 items-center justify-center rounded-md transition-all duration-200 hover:bg-foreground/10 disabled:opacity-40"
              aria-label="刷新素材库"
              title="刷新"
              disabled={!isCanOperate || materialList.isRefreshing}
            >
              <RefreshCw className={cn('h-4 w-4 text-foreground/70 hover:text-foreground', materialList.isRefreshing && 'animate-spin')} />
            </button>
          </div>
        </div>

        {/* 类型 + 搜索 */}
        <div className="mt-4 flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-1 rounded-lg bg-muted/60 p-1" role="tablist" aria-label="素材类型">
            {WECHAT_MATERIAL_TYPES.map((type) => {
              const isActive = type === materialType
              const count = materialCountOf(materialCount, type)
              return (
                <button
                  key={type}
                  type="button"
                  role="tab"
                  aria-selected={isActive}
                  onClick={() => library.selectType(type)}
                  className={cn(
                    'inline-flex h-7 items-center gap-1.5 rounded-md px-3 text-xs transition-colors duration-200',
                    isActive ? 'bg-background font-medium text-foreground shadow-xs' : 'text-muted-foreground hover:text-foreground',
                  )}
                >
                  {typeLabel(type)}
                  {count !== null && <span className="font-mono text-[11px] tabular-nums">{count}</span>}
                </button>
              )
            })}
          </div>
          <div className="relative w-full max-w-[260px] min-[460px]:w-[260px]">
            <Search className="pointer-events-none absolute left-2.5 top-1/2 size-3.5 -translate-y-1/2 text-muted-foreground/70" />
            <Input
              value={query}
              onChange={(event) => setQuery(event.target.value)}
              placeholder="按名称搜索"
              aria-label="搜索素材名称"
              className="h-8 pl-8 text-sm"
              disabled={materialList.items.length === 0}
            />
          </div>
        </div>

        <div className="mt-3">{renderBody()}</div>

        {/* 哨兵：它进入视口附近就取下一页 */}
        <div ref={sentinelRef} aria-hidden className="h-px" />

        {materialList.status === 'ready' && materialList.items.length > 0 && (
          <div className="flex items-center justify-center gap-2 pt-4 text-[11px] text-muted-foreground">
            {materialList.isFetchingMore && <Loader2 className="size-3 animate-spin" />}
            <span>已显示 {materialList.items.length} / {materialList.totalCount}{isHasMore ? '' : '，已经到底了'}</span>
          </div>
        )}
      </div>

      <MaterialDetail library={library} type={materialList.type} />

      {/* 卡片上的删除：二次确认（不可撤销；正被草稿用作封面的素材删了，那些草稿的封面会失效） */}
      <AlertDialog open={isNotNil(pendingDelete)} onOpenChange={(isOpen) => { if (!isOpen) setPendingDelete(null) }}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>删除这个素材？</AlertDialogTitle>
            <AlertDialogDescription className="break-all">
              {isNotNil(pendingDelete) ? materialNameOf(pendingDelete) : ''}
              <span className="block">删除后无法恢复。如果它正被草稿用作封面，那些草稿的封面会失效。</span>
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>取消</AlertDialogCancel>
            <AlertDialogAction
              className="bg-destructive text-white hover:bg-destructive/90"
              onClick={() => { const target = pendingDelete; setPendingDelete(null); if (isNotNil(target)) void library.remove(target.mediaId) }}
            >
              删除
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>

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
                  onClick={() => { library.selectAccount(account.id); setIsShowAccountDialog(false) }}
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
    </section>
  )
}
