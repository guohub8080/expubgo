/** @jsxImportSource react */
/**
 * 左栏：推送列表。顶部两行——第一行只有身份区（头像、公众号名、AppID、「切换公众号」下拉），
 * 第二行是搜索 + 新建 + 刷新；再下面是草稿条目（最新在前），底部按页加载。
 * 没有账号 / 不在桌面运行时 / 接口报错各有自己的占位。
 *
 * **一次推送就是一张大卡，版式照公众号后台原生的样子**（2026-12-08 站长：「就做成微信的原生的那种吧」「多个文章的并一个卡片啊，
 * 一次推送就是一个大卡」「以上还是只是改的是渲染展示，而不是原始数据」）：一条草稿就是一次推送（`DraftPushCard`），这一条推送的
 * 每一篇都在同一张卡里（`DraftArticleRow`），篇与篇之间只隔一条浅分线；**卡片之间的间距都一样**。
 * 头条（第一篇）是通栏大图，只放 2.35:1 这一档，贴着卡片的上、左、右，下面是标题、副标题；
 * 次条是横排：左边一个四周留边的 1:1 小方块，右边是标题与副标题。两档的图与裁剪数据照旧各是各的，这里只是各取一档来显示。
 * 列表区是浅灰底槽、卡是白的：靠底色区分卡片，卡上不再描边，免得左栏外框里再套一圈框。
 * 副标题是正文的摘要，有才写：头条里不截断，次条的小方块旁边最多两行。此外什么都不写：不写时间、不写「头条 / 次条」、
 * 也不写「N 篇」，一次推送里有几篇，看卡里有几块。
 * **选中**：那一篇外侧有一圈 4px 的蓝色描边（outline，不占位置，压在四周的留白上、伸得进邻篇也伸得出卡片），
 * 卡片的形状与底色都不变（站长：「是外描边啊」）。所以卡片自己不裁切，首尾两篇各自圆角。
 * 卡只是容器，没有组头、没有父行、没有展开箭头，不会被读成「父子层级」。
 * **黄点只给真正改过的那一篇**（站长：「谁具体的改才冒黄色的点」）：这一篇自己的信息改过，或者编排稿里它的位置变了、被移走了、
 * 被并进了别的推送；同一张卡里没动过的篇不带点。
 */
import { useEffect, useMemo, useState } from 'react'
import { useNavigate } from 'react-router'
import { Check, ChevronDown, EyeOff, FileStack, Loader2, Plus, RefreshCw, Search, Settings2, Sparkles, X } from 'lucide-react'
import { Card } from '@shadcn/components/ui/card.tsx'
import {
  DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuSeparator, DropdownMenuTrigger,
} from '@shadcn/components/ui/dropdown-menu.tsx'
import { Input } from '@shadcn/components/ui/input.tsx'
import { Button } from '@shadcn/components/ui/button.tsx'
import { cn } from '@shadcn/lib/utils.ts'
import { defaultTo } from 'es-toolkit/compat'
import { isNil, isNotNil } from 'es-toolkit/predicate'
import { isDesktopRuntime } from '@dev/desktop'
import routerPaths from '@dev/router/paths.ts'
import type { I_DraftArticle, I_DraftSummary } from '@dev/wechatApi'
import { AvatarView } from '@apps/WechatSettings'
import { isVirtualDemoWechatAccountId, type I_WechatApiAccount } from '@apps/WechatSettings/store/configStore'
import { VirtualDemoAvatar } from '../../VirtualDemoAvatar'
import type { T_DraftBox } from '../../hooks/useDraftBox'
import { useMaterialImage } from '../../hooks/materialImage'
import { coverSourceOf, draftCoverStyle } from '../../draftCover'
import { draftTitleOf } from '../../draftTitle'
import { COVER_RATIO_MAIN, COVER_RATIO_SQUARE } from '../DraftInfoPanel/coverCrops'
import { NEW_PUSH_KEY, articleEditKey, useWechatDraftStore, type T_DraftSlot } from '../../store/useWechatDraftStore'
import { WechatApiErrorCard } from '../WechatApiErrorCard'

interface I_DraftListProps {
  box: T_DraftBox
  mediaId: string | undefined
  /** 正在看第几篇（第一篇为 0） */
  articleIndex: number
  isInDrawer?: boolean
}

const articleTitle = (article: I_DraftArticle | undefined): string => (isNil(article) || article.title === '' ? '未命名' : article.title)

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

/** 未同步标记：这一篇有还没同步到微信后台的修改或编排时，右上角的一个小黄点（2026-12-08 站长：「再小一些，现在太粗了」→ 6px） */
function UnsavedDot() {
  return <span className="absolute top-3 right-3 size-1.5 rounded-full bg-amber-500 ring-2 ring-white" title="有还没同步到微信后台的修改" aria-label="有还没同步到微信后台的修改" />
}

/**
 * 一次推送里的某一篇，版式照公众号后台原生的样子（2026-12-08 站长：「就做成微信的原生的那种吧」「头条的图就是 2.35：1；
 * 如果是次条，那么就是只在左边放一个有 margin 的方形 1:1 的图，然后右边是题目和 Description」）。
 * 头条是通栏大图（只放 2.35:1 这一档，贴着卡片的上、左、右），下面标题、副标题；次条是横排，左边一个四周留边的 1:1 小方块，右边标题、副标题。
 * 选中：这一篇**外侧**一圈 4px 蓝色描边（outline，不占位置、不是 border——站长：「蓝色边框翻倍，成 4pixel 描边，而且不是 border
 * （因为 border 会占用空间）」「是外描边啊」；粗细来回试过 6px、5px，都被嫌粗，最后「再细一些」→ 4px），压在四周的留白上；形状与底色不变。
 *
 * 封面按原图裁：草稿带回来的封面地址是微信按这一篇的展示比例裁过的那张，而两档坐标是相对原图的，
 * 所以按素材 id 另取原图来裁（取回的地址有缓存）；原图还没取到、或这篇没有素材 id 时，先用手上的地址顶着。
 * 两档的图与裁剪数据照旧各是各的，这里只是各取一档来显示（站长：「以上还是只是改的是渲染展示，而不是原始数据」）。
 */
function DraftArticleRow({ account, item, article, total, isHead, isLast, isSelected, isHasUnsaved, onOpen }: {
  account: I_WechatApiAccount | undefined
  item: I_DraftSummary
  article: I_DraftArticle
  total: number
  /** 是不是这一次推送的头条：头条是通栏大图，其余是左边小方块的横排 */
  isHead: boolean
  /** 是不是这一次推送的最后一篇：卡片底下的两个圆角落在它身上 */
  isLast: boolean
  isSelected: boolean
  isHasUnsaved: boolean
  onOpen: () => void
}) {
  const original = useMaterialImage({ account, mediaId: article.thumbMediaId })
  const cover = original.status === 'ready' ? { thumbUrl: original.url, crops: article.crops } : coverSourceOf(article)
  const digest = article.digest
  return (
    <button
      type="button"
      data-draft-id={item.mediaId}
      aria-current={isSelected ? 'true' : undefined}
      onClick={onOpen}
      className={cn(
        'relative flex w-full overflow-hidden text-left transition-colors duration-200 hover:bg-accent/40',
        isHead ? 'flex-col' : 'items-center',
        // 卡片的圆角由首尾两篇自己圆（卡片不裁切，选中的外描边才伸得出去）
        isHead && 'rounded-t-xl',
        isLast && 'rounded-b-xl',
        // 选中：外侧一圈 4px 描边，浮在相邻的内容之上
        isSelected && 'z-10 outline-4 outline-primary',
      )}
    >
      {/* 头条：封面通栏，贴着卡片的上、左、右，卡片的圆角就是它的圆角（2.35:1 这一档）。
          次条：左边一个 1:1 的小方块，四周留边 */}
      {isHead ? (
        <div className="bg-black/5" style={{ aspectRatio: '2.35 / 1', ...draftCoverStyle(cover, COVER_RATIO_MAIN) }} />
      ) : (
        <div className="m-2 size-[60px] shrink-0 overflow-hidden rounded-lg bg-black/5" style={draftCoverStyle(cover, COVER_RATIO_SQUARE)} />
      )}
      {/* 标题、副标题（没有就不占行）。头条里两行贴紧成一组、副标题不截断；次条的小方块旁边最多各两行。
          有未保存的标记时右边多留一点，别让标题压到那个点 */}
      <div className={cn('min-w-0', isHead ? 'pt-2 pb-2.5 pl-2.5' : 'pt-2 pb-2', isHasUnsaved ? 'pr-8' : 'pr-2.5')}>
        <h3 className="line-clamp-2 text-[13px] leading-[19px] font-medium tracking-tight">
          {total === 1 ? draftTitleOf(item) : articleTitle(article)}
        </h3>
        {digest !== '' && (
          <p className={cn('mt-0.5 text-[11px] leading-4 break-words text-muted-foreground', isHead ? '' : 'line-clamp-2')}>
            {digest}
          </p>
        )}
      </div>
      {isHasUnsaved && <UnsavedDot />}
    </button>
  )
}

/**
 * 一次推送 = 一张大卡（`DraftPushCard`，2026-12-08 站长：「多个文章的并一个卡片啊，一次推送就是一个大卡」）：
 * 这一条推送的每一篇都在这张卡里，头条在上、次条在下，篇与篇之间只隔一条浅分线。
 * 卡只是容器：不写标题、不可点、不在条目序列里，所以不会被读成「父级」。
 */
function DraftPushCard({ account, item, mediaId, articleIndex, isArticleDirty, onOpen }: {
  account: I_WechatApiAccount | undefined
  item: I_DraftSummary
  mediaId: string
  articleIndex: number
  /** 第几篇有没保存的东西（黄点只给真正改过的那一篇） */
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
    // 不裁切：选中的那一篇的外描边要伸到卡片外面；首尾两篇自己圆角
    <div
      data-push-id={item.mediaId}
      className="divide-y divide-border/70 rounded-xl bg-background shadow-[0_1px_2px_rgba(16,24,40,0.05)]"
    >
      {articleRows}
    </div>
  )
}

/** 还没创建的新推送：列表顶上钉一张卡（虚线），编到一半切走了也找得回来；与头条同形，封面位是空的 */
function NewPushRow({ slotCount, isSelected, onOpen }: { slotCount: number; isSelected: boolean; onOpen: () => void }) {
  return (
    <button
      type="button"
      data-draft-id={NEW_PUSH_KEY}
      aria-current={isSelected ? 'true' : undefined}
      onClick={onOpen}
      className={cn(
        'relative flex w-full flex-col overflow-hidden rounded-xl border border-dashed border-border bg-background text-left transition-colors duration-200 hover:bg-accent/40',
        isSelected && 'z-10 outline-4 outline-primary',
      )}
    >
      {/* 封面位：与头条同形，贴着这张卡的上、左、右 */}
      <div className="flex items-center justify-center bg-black/5 text-muted-foreground/45" style={{ aspectRatio: '2.35 / 1' }}>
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

/** 首屏加载的占位（封面位 + 两行文字条），与条目同形 */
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

  /**
   * 这一篇有没有没写回微信的东西。左栏的黄点只给真正改过的那一篇（2026-12-08 站长：「谁具体的改才冒黄色的点」）：
   * 自己的信息改过；或者编排稿里它的位置变了、被移走了、被并进了别的推送。
   */
  const isArticleDirtyOf = (item: I_DraftSummary, index: number): boolean => {
    if (isNotNil(articleEditMap[articleEditKey(item.mediaId, index)])) return true
    const isOwnSlot = (slot: T_DraftSlot): boolean => slot.source === 'wechat' && slot.mediaId === item.mediaId && slot.index === index
    // 被并进别的推送：保存时这一篇会跟着走
    if (Object.entries(pushDraftMap).some(([ownerMediaId, draft]) => ownerMediaId !== item.mediaId && draft.slots.some(isOwnSlot))) return true
    const own = pushDraftMap[item.mediaId]
    if (isNil(own)) return false
    // 在自己的推送里换了位置，或者已经不在篇目里了
    return own.slots.findIndex(isOwnSlot) !== index
  }

  /** 列表区的主体：按场景分占位 */
  const renderBody = () => {
    if (!box.isVirtualDemo && !isDesktopRuntime()) {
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
      return <div className="flex flex-col gap-4 p-2">{[0, 1, 2].map((index) => <SkeletonRow key={index} />)}</div>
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
    // 卡片（一次推送一张）之间 16px
    return (
      <div className="flex flex-col gap-4 px-2 py-2">
        {isShowNewPushRow && (
          <NewPushRow slotCount={newPushSlots} isSelected={mediaId === NEW_PUSH_KEY} onOpen={() => { box.openNewPush(); setMobileDraftList(false) }} />
        )}
        {/* 一条草稿 = 一次推送 = 一张大卡：头条在上、次条在下，同一张卡里 */}
        {visibleItems.map((item) => (
          <DraftPushCard
            key={item.mediaId}
            account={activeAccount}
            item={item}
            mediaId={mediaId}
            articleIndex={articleIndex}
            isArticleDirty={(index) => isArticleDirtyOf(item, index)}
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
                  {box.isVirtualDemo ? (
                    <span className="inline-flex size-10 shrink-0 overflow-hidden rounded-lg ring-1 ring-foreground/10">
                      <VirtualDemoAvatar />
                    </span>
                  ) : (
                    <AvatarView url={defaultTo(activeAccount.avatarUrl, '')} className="size-10 rounded-lg ring-1 ring-foreground/10">
                      <span className="flex h-full w-full items-center justify-center bg-primary/10 text-base font-semibold text-primary">{activeAccount.name.slice(0, 1)}</span>
                    </AvatarView>
                  )}
                  <div className="min-w-0 leading-tight">
                    <div className="flex min-w-0 items-center gap-1.5">
                      <h2 className="min-w-0 truncate text-[15px] font-semibold tracking-tight">{activeAccount.name}</h2>
                      {box.isVirtualDemo ? (
                        <span className="inline-flex h-[18px] shrink-0 items-center justify-center rounded-full bg-emerald-500/12 px-1.5 py-0 text-[10px] font-medium text-emerald-700 dark:text-emerald-300">
                          模拟
                        </span>
                      ) : draftList.totalCount > 0 ? (
                        <span className="inline-flex h-[18px] shrink-0 min-w-[18px] items-center justify-center rounded-full bg-primary/10 px-1.5 py-0 text-[10px] font-medium tabular-nums text-primary">
                          {draftList.totalCount}
                        </span>
                      ) : null}
                    </div>
                    <p className="mt-px truncate font-mono text-[11px] leading-4 text-muted-foreground">
                      {box.isVirtualDemo ? '本地虚拟样例 · 不连微信' : activeAccount.appId}
                    </p>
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
                      const isItemDemo = isVirtualDemoWechatAccountId(account.id)
                      return (
                        <DropdownMenuItem key={account.id} onSelect={() => box.selectAccount(account.id)} className="gap-3 px-2 py-2">
                          {isItemDemo ? (
                            <span className="inline-flex size-9 shrink-0 overflow-hidden rounded-lg">
                              <VirtualDemoAvatar />
                            </span>
                          ) : (
                            <AvatarView url={defaultTo(account.avatarUrl, '')} className="size-9 rounded-lg">
                              <span className="flex h-full w-full items-center justify-center bg-primary/10 text-sm font-semibold text-primary">{account.name.slice(0, 1)}</span>
                            </AvatarView>
                          )}
                          <span className="min-w-0 flex-1">
                            <span className="flex items-center gap-1.5 text-sm font-medium">
                              <span className="truncate">{account.name}</span>
                              {isItemDemo && (
                                <span className="shrink-0 rounded bg-emerald-500/12 px-1 py-px text-[10px] font-medium text-emerald-700 dark:text-emerald-300">
                                  模拟
                                </span>
                              )}
                            </span>
                            <span className="block truncate font-mono text-[11px] text-muted-foreground">
                              {isItemDemo ? '本地虚拟演示数据' : account.appId}
                            </span>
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
          {/* 虚拟模拟样例专属轻量条：有真实公众号（专区总数 > 1）时提供一键隐藏入口 */}
          {box.isVirtualDemo && (
            <div className="flex flex-shrink-0 items-center justify-between gap-2 border-b border-border bg-emerald-500/6 px-3 py-2 text-[11.5px]">
              <span className="min-w-0 truncate text-muted-foreground">
                {box.isCanHideVirtualDemo ? '虚拟演示账号，随时可隐藏' : '虚拟演示 · 添加账号后可隐藏'}
              </span>
              {box.isCanHideVirtualDemo ? (
                <button
                  type="button"
                  onClick={box.hideVirtualDemo}
                  className="inline-flex shrink-0 cursor-pointer items-center gap-1 rounded-md border border-border/80 bg-background px-2 py-1 text-[11px] font-medium text-foreground transition-colors hover:bg-accent"
                >
                  <EyeOff className="size-3" />
                  <span>隐藏样例</span>
                </button>
              ) : (
                <button
                  type="button"
                  onClick={goAddAccount}
                  className="inline-flex shrink-0 cursor-pointer items-center gap-1 rounded-md bg-primary/10 px-2 py-1 text-[11px] font-medium text-primary transition-colors hover:bg-primary/18"
                >
                  <Plus className="size-3" />
                  <span>添加账号</span>
                </button>
              )}
            </div>
          )}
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
                  className="h-8 border-border/70 bg-background pr-2 pl-8 text-sm"
                  disabled={draftList.items.length === 0}
                />
              </div>
              <button
                type="button"
                onClick={() => { box.openNewPush(); setMobileDraftList(false) }}
                className="flex h-8 w-8 shrink-0 items-center justify-center rounded-md transition-all duration-200 hover:bg-foreground/10 disabled:opacity-40"
                aria-label="新建推送"
                title={box.isVirtualDemo ? '虚拟样例暂不支持新建推送' : '新建推送'}
                disabled={accounts.length === 0 || box.isVirtualDemo}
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
