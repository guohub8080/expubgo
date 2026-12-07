/** @jsxImportSource react */
/**
 * 素材库 —— 公众号永久素材的管理页：按类型列出（图片 / 语音 / 视频 / 图文），分页翻看（每页 20 条），
 * 能按名称搜全部素材，点开看详情，能上传、删除。
 *
 * 数据全部来自官方接口：素材列表（material/batchget_material，每页最多 20 条、最新在前）、
 * 各类计数（get_materialcount）、上传（add_material）、删除（del_material）。调用凭据来自
 * 「微信配置」里已验证的公众号账号；请求经桌面接缝发出，浏览器里打不开微信接口，页面会直接说明。
 * 这里只能管永久素材：正文图（media/uploadimg）不进素材库、临时素材三天有效，都不在这一页。
 * 有缩略图的类型（图片、图文）所有图等高、宽度按原图比例排；语音 / 视频没有缩略图，排等宽卡片。
 * 数据编排只有页面级的一份（useMaterialLibrary），其余都是它的显示层。
 */
import { useRef, useState } from 'react'
import { useNavigate } from 'react-router'
import { FileStack, ImageOff, Loader2, RefreshCw, Search, Settings2, X, ChevronDown, Plus } from 'lucide-react'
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
import { useWechatMaterialStore } from './store/useWechatMaterialStore'
import { useMaterialLibrary } from './hooks/useMaterialLibrary'
import { MATERIAL_TYPE_LABELS, copyToClipboard, materialCountOf, materialNameOf } from './utils'
import MaterialCard from './components/MaterialCard'
import MaterialDetail from './components/MaterialDetail'
import MaterialFlow, { FlowSkeleton } from './components/MaterialFlow'
import MaterialPager from './components/MaterialPager'
import UploadButton from './components/UploadButton'

/** 导航栏是吸顶的：回到列表顶时要给它让位 */
const NAVBAR_SELECTOR = '[data-expub-site-navbar]'

export default function WechatMaterial() {
  const navigate = useNavigate()
  const library = useMaterialLibrary()
  const { setSelectedMaterial } = useWechatMaterialStore()
  const [isShowAccountDialog, setIsShowAccountDialog] = useState(false)
  /** 卡片上点了删除、等确认的那一条 */
  const [pendingDelete, setPendingDelete] = useState<I_MaterialItem | null>(null)
  /** 列表区的把手：从底部翻页后回到这里 */
  const listRef = useRef<HTMLDivElement>(null)
  const {
    accounts, activeAccount, materialType, materialList, materialCount,
    query, isSearchMode, isSearching, searchProgress, totalCount, totalPages, page, visibleItems,
  } = library
  const listType = materialList.type
  /** 图片与图文有缩略图：按等高排；语音 / 视频没有：排等宽卡片 */
  const isThumbType = listType === 'image' || listType === 'news'
  const isCanOperate = accounts.length > 0 && isDesktopRuntime()
  const typeLabel = (type: T_MaterialType) => MATERIAL_TYPE_LABELS[type]
  const avatarUrl = defaultTo(activeAccount?.avatarUrl, '')
  const accountName = defaultTo(activeAccount?.name, '')
  /** 页头的头像：有账号就弹选择；一个都没有就直接去添加 */
  const openAccountPicker = () => {
    if (accounts.length === 0) navigate(`/${routerPaths.wechatSettings}`)
    else setIsShowAccountDialog(true)
  }

  /** 从底部翻页：人还停在页底，新的一页看不到顶——列表顶已经滚出视口就回到列表顶 */
  const goToPage = (nextPage: number, isBackToListTop: boolean) => {
    library.goToPage(nextPage)
    const node = listRef.current
    if (!isBackToListTop || isNil(node)) return
    const navbar = document.querySelector(NAVBAR_SELECTOR)
    const offset = (isNil(navbar) ? 0 : navbar.getBoundingClientRect().height) + 12
    if (node.getBoundingClientRect().top >= offset) return
    node.style.scrollMarginTop = `${offset}px`
    node.scrollIntoView({ block: 'start' })
  }

  /** 素材区：按类型选排法 */
  const renderItems = () => (isThumbType ? (
    <MaterialFlow
      items={visibleItems}
      type={listType}
      isDisabled={library.isRemoving}
      onOpen={setSelectedMaterial}
      onCopyUrl={(target) => void copyToClipboard({ value: target.url, label: '地址' })}
      onDelete={setPendingDelete}
    />
  ) : (
    <div className="grid gap-3 [grid-template-columns:repeat(auto-fill,minmax(132px,1fr))]">
      {visibleItems.map((item) => (
        <MaterialCard
          key={item.mediaId}
          item={item}
          type={listType}
          isDisabled={library.isRemoving}
          onOpen={setSelectedMaterial}
          onCopyUrl={(target) => void copyToClipboard({ value: target.url, label: '地址' })}
          onDelete={setPendingDelete}
        />
      ))}
    </div>
  ))

  const renderSkeleton = () => (isThumbType ? <FlowSkeleton /> : (
    <div className="grid gap-3 [grid-template-columns:repeat(auto-fill,minmax(132px,1fr))]">
      {Array.from({ length: 8 }, (_value, index) => (
        <div key={index} className="overflow-hidden rounded-lg border">
          <div className="aspect-square animate-pulse bg-muted" />
          <div className="space-y-1.5 px-2.5 py-2"><div className="h-3 w-4/5 animate-pulse rounded bg-muted" /><div className="h-2.5 w-2/5 animate-pulse rounded bg-muted" /></div>
        </div>
      ))}
    </div>
  ))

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
    if (isSearchMode) {
      if (isSearching && visibleItems.length === 0) {
        return (
          <div className="flex items-center justify-center gap-2 rounded-xl border border-dashed px-4 py-12 text-sm text-muted-foreground">
            <Loader2 className="size-4 animate-spin" />
            <span>正在翻遍所有页找「{query.trim()}」…</span>
          </div>
        )
      }
      if (visibleItems.length === 0) {
        return (
          <div className="flex flex-col items-center justify-center rounded-xl border border-dashed px-4 py-14 text-center">
            <FileStack className="size-9 text-muted-foreground/50" />
            <p className="mt-3 text-sm text-muted-foreground">「{typeLabel(materialType)}」里没有名称包含「{query.trim()}」的素材</p>
            {isNotNil(searchProgress) && <p className="mt-1 text-xs text-muted-foreground">只查到 {searchProgress.done} / {searchProgress.total} 页，后面的没查到</p>}
          </div>
        )
      }
      return renderItems()
    }
    if (materialList.status === 'error' && isNotNil(materialList.failure)) {
      return <div className="mx-auto max-w-xl py-6"><WechatApiErrorCard failure={materialList.failure} onRetry={() => void library.refresh()} /></div>
    }
    if (materialList.status !== 'ready') return renderSkeleton()
    if (materialList.items.length === 0) {
      return (
        <div className="flex flex-col items-center justify-center rounded-xl border border-dashed px-4 py-14 text-center">
          <FileStack className="size-9 text-muted-foreground/50" />
          <p className="mt-3 text-sm text-muted-foreground">素材库里的{typeLabel(listType)}是空的</p>
          {listType === 'image' && <p className="mt-1 text-xs text-muted-foreground">点右上角「上传素材」传几张进来</p>}
        </div>
      )
    }
    return renderItems()
  }

  const isShowPager = totalPages > 1 && visibleItems.length > 0
  const isShowFooter = isSearchMode ? visibleItems.length > 0 : materialList.status === 'ready' && materialList.items.length > 0

  return (
    <section className="w-full px-4 pt-3 pb-8">
      <div className="mx-auto w-full max-w-6xl">
        {/* 头部：左上是当前公众号的头像（点了选账号；一个都没有就去添加）+ 标题，右上是上传与刷新 */}
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex min-w-0 items-center gap-3">
            <button
              type="button"
              onClick={openAccountPicker}
              aria-label={accounts.length === 0 ? '添加公众号' : '切换公众号'}
              title={accounts.length === 0 ? '还没有添加公众号，点这里去添加' : '切换公众号'}
              className="group relative shrink-0 rounded-xl transition-transform duration-200 hover:scale-105 focus-visible:ring-2 focus-visible:ring-ring focus-visible:outline-none"
            >
              <AvatarView url={avatarUrl} className="size-11 rounded-xl ring-1 ring-foreground/10 transition-shadow duration-200 group-hover:ring-2 group-hover:ring-primary/40">
                {/* 没有头像图时的占位：有账号显示名称首字，没有账号显示加号 */}
                {accounts.length === 0 ? (
                  <span className="flex h-full w-full items-center justify-center text-muted-foreground/50"><Plus className="size-5" /></span>
                ) : (
                  <span className="flex h-full w-full items-center justify-center bg-primary/10 text-base font-semibold text-primary">{accountName.slice(0, 1)}</span>
                )}
              </AvatarView>
              {accounts.length > 0 && (
                <span className="absolute right-0 bottom-0 flex size-4 items-center justify-center rounded-full bg-background text-foreground/60 ring-1 ring-foreground/10">
                  <ChevronDown className="size-3" />
                </span>
              )}
            </button>
            <div className="min-w-0 leading-tight">
              <h1 className="text-lg font-semibold">素材库</h1>
              <p className="truncate text-xs text-muted-foreground">{accountName === '' ? '公众号的永久素材' : `${accountName} · 公众号的永久素材`}</p>
            </div>
          </div>
          <div className="flex items-center gap-2">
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

        {/* 类型 + 搜索 + 翻页 */}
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
          <div className="flex flex-wrap items-center gap-2">
            <div className="relative w-full max-w-[260px] min-[460px]:w-[260px]">
              <Search className="pointer-events-none absolute top-1/2 left-2.5 size-3.5 -translate-y-1/2 text-muted-foreground/70" />
              <Input
                value={query}
                onChange={(event) => library.search(event.target.value)}
                placeholder="搜索全部素材名称"
                aria-label="搜索素材名称"
                className={cn('h-8 pr-2 pl-8 text-sm', query !== '' && 'pr-8')}
                disabled={materialCountOf(materialCount, materialType) === 0}
              />
              {query !== '' && (
                <button
                  type="button"
                  onClick={() => library.search('')}
                  aria-label="清空搜索"
                  title="清空搜索"
                  className="absolute top-1/2 right-2 flex size-4 -translate-y-1/2 items-center justify-center rounded-full text-muted-foreground transition-colors hover:bg-foreground/10 hover:text-foreground"
                >
                  <X className="size-3.5" />
                </button>
              )}
            </div>
            {isShowPager && <MaterialPager page={page} totalPages={totalPages} onPage={(next) => goToPage(next, false)} isShowNumbers={false} />}
          </div>
        </div>

        {/* 搜索状态：搜到多少、查到第几页 */}
        {isSearchMode && visibleItems.length > 0 && (
          <div className="flex flex-wrap items-center gap-2 pt-3 text-xs text-muted-foreground">
            {isSearching ? <Loader2 className="size-3.5 animate-spin" /> : <Search className="size-3.5" />}
            <span>
              {isSearching
                ? (isNotNil(searchProgress) ? `正在找，已查 ${searchProgress.done} / ${searchProgress.total} 页，目前搜到 ${totalCount} 个` : '正在找…')
                : `搜到 ${totalCount} 个`}
            </span>
            {!isSearching && isNotNil(searchProgress) && <span>（只查到 {searchProgress.done} / {searchProgress.total} 页，后面的没查到）</span>}
          </div>
        )}

        <div ref={listRef} className="mt-3">{renderBody()}</div>

        {/* 底部：小结 + 翻页 */}
        {isShowFooter && (
          <div className="flex flex-wrap items-center justify-between gap-3 pt-5">
            <p className="text-[11px] text-muted-foreground">
              {isSearchMode ? `搜到 ${totalCount} 个` : `共 ${totalCount} 个`}
              <span className="ml-3">第 {page} / {totalPages} 页</span>
            </p>
            {isShowPager && <MaterialPager page={page} totalPages={totalPages} onPage={(next) => goToPage(next, true)} isShowNumbers />}
          </div>
        )}
      </div>

      <MaterialDetail library={library} type={listType} />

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

      {/* 选公众号：点页头的头像打开。最后一行去微信配置页添加 */}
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
                  <AvatarView url={defaultTo(account.avatarUrl, '')} className="size-9 rounded-lg">
                    <span className={cn('flex h-full w-full items-center justify-center text-sm font-semibold', isCurrent ? 'bg-white/20 text-white' : 'bg-primary/10 text-primary')}>
                      {account.name.slice(0, 1)}
                    </span>
                  </AvatarView>
                  <span className="min-w-0 flex-1">
                    <span className="block truncate text-sm font-medium">{account.name}</span>
                    <span className={cn('block truncate font-mono text-[11px]', isCurrent ? 'text-white/80' : 'text-muted-foreground')}>{account.appId}</span>
                  </span>
                </button>
              )
            })}
            <button
              type="button"
              onClick={() => { setIsShowAccountDialog(false); navigate(`/${routerPaths.wechatSettings}`) }}
              className="mt-1 flex w-full items-center gap-3 rounded-lg border border-dashed px-3 py-2 text-left text-sm text-muted-foreground transition-colors hover:bg-accent hover:text-foreground"
            >
              <span className="flex size-9 items-center justify-center rounded-lg"><Plus className="size-4" /></span>
              添加公众号
            </button>
          </div>
        </DialogContent>
      </Dialog>
    </section>
  )
}
