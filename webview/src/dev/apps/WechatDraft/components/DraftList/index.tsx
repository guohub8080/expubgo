/** @jsxImportSource react */
/**
 * 左栏：推送列表。顶部两行——第一行只有身份区（头像、公众号名、AppID、「切换公众号」下拉），
 * 第二行是搜索 + 新建 + 刷新；再下面是草稿条目（最新在前），底部按页加载。
 * 没有账号 / 不在桌面运行时 / 接口报错各有自己的占位。
 *
 * 一条草稿就是一次推送，**一次推送正好是一张卡**（`DraftPushClip`）：不管这条草稿里有 1 篇还是 8 篇，
 * 都只是「一张卡里 1 张或 8 张纸」的差别——卡的边界就是分组边界，所以 2 篇紧接 1 篇、2 篇紧接 2 篇，
 * 相邻两条永远各自成卡，不会连成一片。列表区是浅灰底槽、卡是白的：靠底色区分卡片，卡上不再描边，
 * 免得左栏外框里再套一圈框。卡里每一篇竖着三行（`DraftArticleRow`），几何完全一致：第一行是封面
 * （2.35:1 与 1:1 两档拼成一整块 3.35:1：中间不留缝、只有外圈四个角是圆的——2026-12-08 站长：「拼成中间无缝，
 * 整体是保持圆角的状态」「这个还只是渲染，数据还是要从远程获取的」），第二行标题，第三行副标题（有才写）——此外什么都不写：
 * 不写时间、不写「头条 / 次条」、也不写「N 篇」，一条推送里有几篇，看卡里有几篇。组内只隔一条浅分线。
 * 卡只是容器，没有组头、没有父行、没有展开箭头，不会被读成「父子层级」。
 * 有未保存的修改或编排的草稿带一个琥珀点（同一条草稿的每一篇都带，落在封面右上角）。
 */
import { useEffect, useMemo, useState } from 'react'
import { useNavigate } from 'react-router'
import { Check, ChevronDown, FileStack, Loader2, Plus, RefreshCw, Search, Settings2, Sparkles, X } from 'lucide-react'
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
import routerPaths from '@dev/router/paths.ts'
import { COVER_COMBINED_AR } from '@dev/components/wechatCoverCrop/cropModel'
import type { I_DraftArticle, I_DraftSummary } from '@dev/wechatApi'
import { AvatarView } from '@apps/WechatSettings'
import type { I_WechatApiAccount } from '@apps/WechatSettings/store/configStore'
import type { T_DraftBox } from '../../hooks/useDraftBox'
import { useMaterialImage } from '../../hooks/materialImage'
import { coverSourceOf, draftCoverStyle } from '../../draftCover'
import { draftTitleOf } from '../../draftTitle'
import { COVER_RATIO_MAIN, COVER_RATIO_SQUARE } from '../DraftInfoPanel/coverCrops'
import { NEW_PUSH_KEY, isPushDraftClean, useWechatDraftStore } from '../../store/useWechatDraftStore'
import { WechatApiErrorCard } from '../WechatApiErrorCard'

interface I_DraftListProps {
  box: T_DraftBox
  mediaId: string | undefined
  /** 正在看第几篇（第一篇为 0） */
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

/** 未保存标记：有没写回微信的修改或编排时，封面右上角的一个点 */
function UnsavedDot() {
  return <span className="absolute top-3 right-3 size-2 rounded-full bg-amber-500 ring-2 ring-white" title="有未保存的修改" aria-label="有未保存的修改" />
}

/**
 * 一次推送里的某一篇，竖着三行：封面（2.35:1 与 1:1 两档拼成一整块，中间无缝、外圈圆角）、标题、副标题（有才写）。
 * 多篇的推送里，每一篇都是这样一块，收在同一张卡（`DraftPushClip`）里；单篇的推送就是一张只有一块的卡。
 * 纸与纸一样大、一样平级，不分主次。
 *
 * 封面按原图裁：草稿带回来的封面地址是微信按这一篇的展示比例裁过的那张，而两档坐标是相对原图的，
 * 所以按素材 id 另取原图来裁（取回的地址有缓存）；原图还没取到、或这篇没有素材 id 时，先用手上的地址顶着。
 */
function DraftArticleRow({ account, item, article, total, isSelected, isHasUnsaved, onOpen }: {
  account: I_WechatApiAccount | undefined
  item: I_DraftSummary
  article: I_DraftArticle
  total: number
  isSelected: boolean
  isHasUnsaved: boolean
  onOpen: () => void
}) {
  const original = useMaterialImage({ account, mediaId: article.thumbMediaId })
  const cover = original.status === 'ready' ? { thumbUrl: original.url, crops: article.crops } : coverSourceOf(article)
  return (
    <button
      type="button"
      data-draft-id={item.mediaId}
      onClick={onOpen}
      className={cn(
        'relative flex w-full flex-col gap-2 px-2.5 py-2.5 text-left transition-colors duration-200',
        isSelected ? 'bg-primary' : 'hover:bg-accent/40',
      )}
    >
      {/* 第一行：封面。两档拼成一整块（3.35:1）：中间不留缝、只有外圈四个角是圆的；只是显示上拼，
          两档的图与裁剪照旧各是各的。按权重 2.35 : 1 分宽，两格天然等高，随栏宽自适应 */}
      <div className={cn('flex overflow-hidden rounded-md', isSelected ? 'bg-white/20' : 'bg-black/5')} style={{ aspectRatio: `${COVER_COMBINED_AR} / 1` }}>
        <div className="min-w-0 flex-[2.35_1_0%]" style={draftCoverStyle(cover, COVER_RATIO_MAIN)} />
        <div className="min-w-0 flex-1" style={draftCoverStyle(cover, COVER_RATIO_SQUARE)} />
      </div>
      {/* 第二行标题、第三行副标题（没有就不占行）：两行贴紧成一组。副标题是正文的摘要，本身就短，不截断、有多长写多长 */}
      <div className="min-w-0">
        <h3 className={cn('line-clamp-2 text-[13px] leading-[19px] font-medium tracking-tight', isSelected && 'text-white')}>
          {total === 1 ? draftTitleOf(item) : articleTitle(article)}
        </h3>
        {article.digest !== '' && (
          <p className={cn('mt-0.5 text-[11px] leading-4 break-words', isSelected ? 'text-white/70' : 'text-muted-foreground')}>
            {article.digest}
          </p>
        )}
      </div>
      {isHasUnsaved && <UnsavedDot />}
    </button>
  )
}

/**
 * 一次推送 = 一张卡（`DraftPushClip`）：几篇都在同一张卡里，卡的边界就是分组边界。
 * 卡只是容器：不写标题、不可点、不在条目序列里，所以不会被读成「父级」。
 * 篇数不同的两条推送相邻时，一张一块的卡与一张两块的卡各自带边与间距——任意组合都能一眼分开。
 */
function DraftPushClip({ account, item, mediaId, articleIndex, isHasUnsaved, onOpen }: {
  account: I_WechatApiAccount | undefined
  item: I_DraftSummary
  mediaId: string
  articleIndex: number
  isHasUnsaved: boolean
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
      isSelected={mediaId === item.mediaId && articleIndex === index}
      isHasUnsaved={isHasUnsaved}
      onOpen={() => onOpen(index)}
    />
  ))
  return (
    <div
      data-push-id={item.mediaId}
      className="divide-y divide-border/70 overflow-hidden rounded-xl bg-background shadow-[0_1px_2px_rgba(16,24,40,0.05)]"
    >
      {articleRows}
    </div>
  )
}

/** 还没创建的新推送：列表顶上钉一行（虚线），编到一半切走了也找得回来；与草稿条目同形，封面位是空的 */
function NewPushRow({ slotCount, isSelected, onOpen }: { slotCount: number; isSelected: boolean; onOpen: () => void }) {
  return (
    <button
      type="button"
      data-draft-id={NEW_PUSH_KEY}
      onClick={onOpen}
      className={cn(
        'relative flex w-full flex-col gap-2 rounded-xl border border-dashed px-2.5 py-2.5 text-left transition-colors duration-200',
        isSelected ? 'border-transparent bg-primary' : 'border-border hover:bg-accent/40',
      )}
    >
      <div className={cn('flex overflow-hidden rounded-md', isSelected ? 'bg-white/20' : 'bg-black/5')} style={{ aspectRatio: `${COVER_COMBINED_AR} / 1` }}>
        <div className={cn('flex min-w-0 flex-[2.35_1_0%] items-center justify-center', isSelected ? 'text-white/80' : 'text-muted-foreground/45')}>
          <Sparkles className="size-5" />
        </div>
        <div className="min-w-0 flex-1" />
      </div>
      <div className="min-w-0">
        <h3 className={cn('text-[13px] leading-[19px] font-medium tracking-tight', isSelected && 'text-white')}>新推送</h3>
        <p className={cn('mt-0.5 text-[11px] leading-4', isSelected ? 'text-white/70' : 'text-muted-foreground')}>
          {slotCount > 0 ? '还没创建' : '从零编排一次推送'}
        </p>
      </div>
    </button>
  )
}

/** 首屏加载的占位（封面位 + 两行文字条），与条目同形 */
function SkeletonRow() {
  return (
    <div className="flex flex-col gap-2 rounded-xl bg-background px-2.5 py-2.5">
      <div className="flex overflow-hidden rounded-md bg-muted" style={{ aspectRatio: `${COVER_COMBINED_AR} / 1` }}>
        <div className="min-w-0 flex-[2.35_1_0%]" />
        <div className="min-w-0 flex-1" />
      </div>
      <div>
        <div className="h-3.5 w-4/5 animate-pulse rounded bg-muted" />
        <div className="mt-0.5 h-3 w-3/5 animate-pulse rounded bg-muted" />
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
      return <div className="flex flex-col gap-1.5 p-2">{[0, 1, 2].map((index) => <SkeletonRow key={index} />)}</div>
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
      <div className="flex flex-col gap-2.5 px-2 py-2">
        {isShowNewPushRow && (
          <NewPushRow slotCount={newPushSlots} isSelected={mediaId === NEW_PUSH_KEY} onOpen={() => { box.openNewPush(); setMobileDraftList(false) }} />
        )}
        {/* 一条草稿 = 一张卡：同一次推送的几篇收在同一张卡里，块与块几何一致 */}
        {visibleItems.map((item) => (
          <DraftPushClip
            key={item.mediaId}
            account={activeAccount}
            item={item}
            mediaId={mediaId}
            articleIndex={articleIndex}
            isHasUnsaved={isDraftDirty(item)}
            onOpen={(index) => openDraft(item, index)}
          />
        ))}
      </div>
    )
  }

  return (
    <>
      <Card className={cn('h-full overflow-hidden p-0', isInDrawer && 'rounded-none')}>
        <div className="flex h-full flex-col">
          {/* 顶部第一行：身份区横铺满整行——头像与公众号名（名称旁草稿数徽章）在左，
              AppID 在名称下一行，「切换公众号」贴在行末对准右缘；一个账号都没有时整行是「添加公众号」。
              搜索、新建、刷新这些操作在第二行 */}
          <div className="flex-shrink-0 border-b border-border px-3 py-2.5">
            {isNotNil(activeAccount) ? (
              <div className="flex min-w-0 items-center justify-between gap-2">
                <div className="flex min-w-0 items-center gap-2.5">
                  <AvatarView url={defaultTo(activeAccount.avatarUrl, '')} className="size-10 rounded-lg ring-1 ring-foreground/10">
                    <span className="flex h-full w-full items-center justify-center bg-primary/10 text-base font-semibold text-primary">{activeAccount.name.slice(0, 1)}</span>
                  </AvatarView>
                  <div className="min-w-0 leading-tight">
                    <div className="flex min-w-0 items-center gap-1.5">
                      <h2 className="min-w-0 truncate text-[15px] font-semibold tracking-tight">{activeAccount.name}</h2>
                      {draftList.totalCount > 0 && (
                        <span className="inline-flex h-[18px] shrink-0 min-w-[18px] items-center justify-center rounded-full bg-primary/10 px-1.5 py-0 text-[10px] font-medium tabular-nums text-primary">
                          {draftList.totalCount}
                        </span>
                      )}
                    </div>
                    <p className="mt-px truncate font-mono text-[11px] leading-4 text-muted-foreground">{activeAccount.appId}</p>
                  </div>
                </div>
                <DropdownMenu>
                  <DropdownMenuTrigger asChild>
                    <button
                      type="button"
                      aria-label="切换公众号"
                      title="切换公众号"
                      className="ml-auto inline-flex size-7 shrink-0 items-center justify-center rounded-full border border-border/80 bg-background/70 text-muted-foreground shadow-xs transition-colors duration-200 hover:bg-background hover:text-foreground focus-visible:ring-2 focus-visible:ring-ring focus-visible:outline-none data-[state=open]:bg-background data-[state=open]:text-foreground"
                    >
                      <ChevronDown className="size-3.5" aria-hidden />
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
                className="flex h-9 w-full items-center justify-center gap-1.5 rounded-lg border border-dashed px-3 text-sm text-muted-foreground transition-colors duration-200 hover:bg-accent hover:text-foreground focus-visible:ring-2 focus-visible:ring-ring focus-visible:outline-none"
              >
                <Plus className="size-4" />
                添加公众号
              </button>
            )}
          </div>
          {/* 第二行：标题搜索 + 新建 / 刷新（抽屉形态再多个关闭） */}
          <div className="flex-shrink-0 border-b border-border px-3 py-2">
            <div className="flex items-center gap-1">
              <div className="relative min-w-0 flex-1">
                <Search className="pointer-events-none absolute left-2.5 top-1/2 size-3.5 -translate-y-1/2 text-muted-foreground/70" />
                <Input
                  value={query}
                  onChange={(event) => setQuery(event.target.value)}
                  placeholder="搜索标题"
                  aria-label="搜索草稿标题"
                  className="h-8 pr-2 pl-8 text-sm"
                  disabled={draftList.items.length === 0}
                />
              </div>
              <button
                type="button"
                onClick={() => { box.openNewPush(); setMobileDraftList(false) }}
                className="flex h-8 w-8 shrink-0 items-center justify-center rounded-md transition-all duration-200 hover:bg-foreground/10 disabled:opacity-40"
                aria-label="新建推送"
                title="新建推送"
                disabled={accounts.length === 0}
              >
                <Plus className="h-4 w-4 text-foreground/70 hover:text-foreground" />
              </button>
              <button
                type="button"
                onClick={() => void box.refresh()}
                className="flex h-8 w-8 shrink-0 items-center justify-center rounded-md transition-all duration-200 hover:bg-foreground/10 disabled:opacity-40"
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
                  className="flex h-8 w-8 shrink-0 items-center justify-center rounded-md transition-all duration-200 hover:bg-foreground/10"
                  aria-label="关闭"
                >
                  <X className="h-4 w-4 text-foreground/70 hover:text-foreground" />
                </button>
              )}
            </div>
          </div>
          {/* 列表区是浅灰底槽：卡片是白的，靠底槽区分卡片，不必再给每张卡描重边（否则框套框） */}
          <div className="min-h-0 flex-1 overflow-y-auto bg-[color-mix(in_oklab,var(--color-muted),var(--color-border)_45%)]">{renderBody()}</div>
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
