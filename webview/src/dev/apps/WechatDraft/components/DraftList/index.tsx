/** @jsxImportSource react */
/**
 * 左栏：推送列表。顶部两行——第一行只有身份区（头像、公众号名、AppID、「切换公众号」下拉），
 * 第二行是搜索 + 新建 + 刷新；再下面是草稿条目（最新在前），底部按页加载。
 * 没有账号 / 不在桌面运行时 / 接口报错各有自己的占位。
 *
 * **每一篇文章都是一张单独的卡**（2026-12-08 站长：「所有文章都是一个单独的卡片，如果想表达这是一次推送的不同的文章，
 * 那么就上下卡片之间用一条垂直居中的宽的竖线串起来，在缝隙处」）：同一次推送的几张卡上下排开，卡与卡的缝隙里有连线
 * （`PushConnector`）串起来，不同推送之间没有；一条草稿就是一次推送（`DraftPushGroup`），2 篇紧接 1 篇、2 篇紧接 2 篇，
 * 靠有没有连线分得清。列表区是浅灰底槽、卡是白的：靠底色区分卡片，卡上不再描边，免得左栏外框里再套一圈框。
 * 每张卡竖着三行（`DraftArticleCard`），几何完全一致：第一行是封面
 * （**贴着卡片**：上、左、右都不留边，卡片的圆角就是它的圆角——同日站长：「图片没有左右、上的 gap 了，图片就贴着那个卡片」；
 * 2.35:1 与 1:1 两档拼成一整块 3.35:1，中间不留缝——同日站长：「拼成中间无缝，整体是保持圆角的状态」「这个还只是渲染，
 * 数据还是要从远程获取的」），第二行标题，第三行副标题（有才写；标题与副标题左右留边）——此外什么都不写：
 * 不写时间、不写「头条 / 次条」、也不写「N 篇」，一次推送里有几篇，看有几张卡连在一起。
 * **选中**：那一篇的卡片左侧有一根独立的竖条（`SelectedBar`，浮在卡片外面、不占位置），卡片底色不变
 * （同日站长：「点击哪个文章，哪个文章会在左侧有一个不影响布局的独立竖条，底色不再变成高亮」）。
 * 组只是容器，没有组头、没有父行、没有展开箭头，不会被读成「父子层级」。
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

/** 选中标记：选中那一篇左侧的一整条蓝色，从卡片左缘一直顶到竖栏左缘（宽度 = 列表两侧的留白，与下面列表容器的 `px-2` 同宽），
 *  浮在卡片外面、不占位置（2026-12-08 站长：「点击哪个文章，哪个文章会在左侧有一个不影响布局的独立竖条，底色不再变成高亮」；
 *  同日定稿：「蓝色紧贴左边和选中的卡片，然后选中的卡片的整体的左上和左下的 border-radius 设置为 0」
 *  「为什么不加宽到左边顶着整个竖栏的左边」——蓝色与卡片连成一个整体，左边是平的、右边才是圆角） */
function SelectedBar() {
  return <span aria-hidden className="pointer-events-none absolute inset-y-0 right-full w-2 bg-primary" />
}

/** 同一次推送的上下两张卡之间的连线：横着居中、正好填满卡与卡的缝隙；很宽（2026-12-08 站长：「完全可以夸张到 200pixel 宽」，随后定「改为 100pixel」），窄栏里最多占卡片七成 */
function PushConnector() {
  return <span aria-hidden className="absolute top-0 left-1/2 h-2.5 w-[100px] max-w-[70%] -translate-x-1/2 -translate-y-full bg-foreground/20" />
}

/**
 * 一篇文章 = 一张卡，竖着三行：封面（贴着卡片的上、左、右；2.35:1 与 1:1 两档拼成一整块，中间无缝）、标题、副标题（有才写）。
 * 同一次推送的几张卡上下排开，卡与卡的缝隙里有一条连线（`PushConnector`）串起来；不同推送之间没有连线。
 * 选中：卡片左侧一根独立的竖条（`SelectedBar`），卡片底色不变。纸与纸一样大、一样平级，不分主次。
 *
 * 封面按原图裁：草稿带回来的封面地址是微信按这一篇的展示比例裁过的那张，而两档坐标是相对原图的，
 * 所以按素材 id 另取原图来裁（取回的地址有缓存）；原图还没取到、或这篇没有素材 id 时，先用手上的地址顶着。
 */
function DraftArticleCard({ account, item, article, total, isSelected, isHasUnsaved, isLinkedAbove, onOpen }: {
  account: I_WechatApiAccount | undefined
  item: I_DraftSummary
  article: I_DraftArticle
  total: number
  isSelected: boolean
  isHasUnsaved: boolean
  /** 上面是不是同一次推送的上一篇：是的话卡顶的缝隙里有连线 */
  isLinkedAbove: boolean
  onOpen: () => void
}) {
  const original = useMaterialImage({ account, mediaId: article.thumbMediaId })
  const cover = original.status === 'ready' ? { thumbUrl: original.url, crops: article.crops } : coverSourceOf(article)
  return (
    <div className="relative">
      {/* 连线与选中竖条都浮在卡片外面：不占位置，也不被卡片的圆角裁掉 */}
      {isLinkedAbove && <PushConnector />}
      {isSelected && <SelectedBar />}
      <button
        type="button"
        data-draft-id={item.mediaId}
        aria-current={isSelected ? 'true' : undefined}
        onClick={onOpen}
        className={cn(
          'flex w-full flex-col overflow-hidden bg-background text-left shadow-[0_1px_2px_rgba(16,24,40,0.05)] transition-colors duration-200 hover:bg-accent/40',
          // 选中时左上、左下变成直角：好让左缘的蓝色竖条与卡片接成一个整体
          isSelected ? 'rounded-r-xl rounded-l-none' : 'rounded-xl',
        )}
      >
        {/* 第一行：封面。贴着卡片：上、左、右都不留边，卡片的圆角就是它的圆角（自己不圆角，下面两个角是直的）。
            两档拼成一整块（3.35:1）：中间不留缝；只是显示上拼，两档的图与裁剪照旧各是各的。
            按权重 2.35 : 1 分宽，两格天然等高，随栏宽自适应 */}
        <div className="flex overflow-hidden bg-black/5" style={{ aspectRatio: `${COVER_COMBINED_AR} / 1` }}>
          <div className="min-w-0 flex-[2.35_1_0%]" style={draftCoverStyle(cover, COVER_RATIO_MAIN)} />
          <div className="min-w-0 flex-1" style={draftCoverStyle(cover, COVER_RATIO_SQUARE)} />
        </div>
        {/* 第二行标题、第三行副标题（没有就不占行）：左右与下面留边。两行贴紧成一组。
            副标题是正文的摘要，本身就短，不截断、有多长写多长 */}
        <div className="min-w-0 px-2.5 pt-2 pb-2.5">
          <h3 className="line-clamp-2 text-[13px] leading-[19px] font-medium tracking-tight">
            {total === 1 ? draftTitleOf(item) : articleTitle(article)}
          </h3>
          {article.digest !== '' && (
            <p className="mt-0.5 text-[11px] leading-4 break-words text-muted-foreground">
              {article.digest}
            </p>
          )}
        </div>
        {isHasUnsaved && <UnsavedDot />}
      </button>
    </div>
  )
}

/**
 * 一次推送 = 一组卡（`DraftPushGroup`）：这一推送的每一篇各是一张卡，上下排开，卡与卡的缝隙里有连线串起来；
 * 不同推送的卡之间没有连线，所以 2 篇紧接 1 篇、2 篇紧接 2 篇，任意组合相邻都分得清是哪几次推送。
 * 组只是容器：不写标题、不可点、不在条目序列里，所以不会被读成「父级」。
 */
function DraftPushGroup({ account, item, mediaId, articleIndex, isHasUnsaved, onOpen }: {
  account: I_WechatApiAccount | undefined
  item: I_DraftSummary
  mediaId: string
  articleIndex: number
  isHasUnsaved: boolean
  onOpen: (index: number) => void
}) {
  const total = item.articles.length
  const articleCards = item.articles.map((article, index) => (
    <DraftArticleCard
      key={`${item.mediaId}:${index}`}
      account={account}
      item={item}
      article={article}
      total={total}
      isSelected={mediaId === item.mediaId && articleIndex === index}
      isHasUnsaved={isHasUnsaved}
      isLinkedAbove={index > 0}
      onOpen={() => onOpen(index)}
    />
  ))
  return (
    <div data-push-id={item.mediaId} className="flex flex-col gap-2.5">
      {articleCards}
    </div>
  )
}

/** 还没创建的新推送：列表顶上钉一张卡（虚线），编到一半切走了也找得回来；与文章卡同形，封面位是空的 */
function NewPushRow({ slotCount, isSelected, onOpen }: { slotCount: number; isSelected: boolean; onOpen: () => void }) {
  return (
    <div className="relative">
      {isSelected && <SelectedBar />}
      <button
        type="button"
        data-draft-id={NEW_PUSH_KEY}
        aria-current={isSelected ? 'true' : undefined}
        onClick={onOpen}
        className={cn(
          'flex w-full flex-col overflow-hidden border border-dashed border-border bg-background text-left transition-colors duration-200 hover:bg-accent/40',
          isSelected ? 'rounded-r-xl rounded-l-none' : 'rounded-xl',
        )}
      >
        {/* 封面位：与文章卡同形，贴着这张卡的上、左、右 */}
        <div className="flex bg-black/5" style={{ aspectRatio: `${COVER_COMBINED_AR} / 1` }}>
          <div className="flex min-w-0 flex-[2.35_1_0%] items-center justify-center text-muted-foreground/45">
            <Sparkles className="size-5" />
          </div>
          <div className="min-w-0 flex-1" />
        </div>
        <div className="min-w-0 px-2.5 pt-2 pb-2.5">
          <h3 className="text-[13px] leading-[19px] font-medium tracking-tight">新推送</h3>
          <p className="mt-0.5 text-[11px] leading-4 text-muted-foreground">
            {slotCount > 0 ? '还没创建' : '从零编排一次推送'}
          </p>
        </div>
      </button>
    </div>
  )
}

/** 首屏加载的占位（封面位 + 两行文字条），与条目同形 */
function SkeletonRow() {
  return (
    <div className="flex flex-col overflow-hidden rounded-xl bg-background">
      <div className="flex bg-muted" style={{ aspectRatio: `${COVER_COMBINED_AR} / 1` }}>
        <div className="min-w-0 flex-[2.35_1_0%]" />
        <div className="min-w-0 flex-1" />
      </div>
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
    // 两侧留白 8px：选中那一篇左侧的蓝色竖条从卡片左缘顶到竖栏左缘，宽度就是这里的 px-2（`SelectedBar` 的 w-2），改一处要改另一处
    return (
      <div className="flex flex-col gap-2.5 px-2 py-2">
        {isShowNewPushRow && (
          <NewPushRow slotCount={newPushSlots} isSelected={mediaId === NEW_PUSH_KEY} onOpen={() => { box.openNewPush(); setMobileDraftList(false) }} />
        )}
        {/* 一条草稿 = 一次推送 = 一组卡：每一篇各是一张卡，同一次推送的卡用连线串起来 */}
        {visibleItems.map((item) => (
          <DraftPushGroup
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
