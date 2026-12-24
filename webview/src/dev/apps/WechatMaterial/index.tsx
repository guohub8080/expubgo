/** @jsxImportSource react */
/**
 * 素材库 —— 公众号永久素材的管理页：按类型列出（图片 / 语音 / 视频 / 图文），分页翻看（每页 20 条），
 * 能按名称搜全部素材，点开看详情，能上传。
 * 「删除」不在这里做（2026-12-08 站长：「为了安全起见请去后台删除」——这里只能添加，不能删除）：
 * 卡片与详情里的「删除」钮点开只弹一句说明（DeleteNotice），要删去公众平台后台的素材管理里删。
 *
 * 数据全部来自官方接口：素材列表（material/batchget_material，每页最多 20 条、最新在前）、
 * 各类计数（get_materialcount）、上传（add_material）。调用凭据来自
 * 「微信配置」里已验证的公众号账号；请求经桌面接缝发出，浏览器里打不开微信接口，页面会直接说明。
 * 这里只能管永久素材：正文图（media/uploadimg）不进素材库、临时素材三天有效，都不在这一页。
 * 有缩略图的类型（图片、图文）铺成格子（排布是公共件 ImageFlow，各处「从素材库选」的选择器也是它）；
 * 语音 / 视频没有缩略图，排等宽卡片。
 * 素材区整片摆在一张卡里；页头是与封面制作页共用的公众号页头（WechatAccountHeader）。
 */
import { useRef, useState, type ReactNode } from 'react'
import { useNavigate } from 'react-router'
import { FileStack, ImageOff, Loader2, RefreshCw, Search, Settings2 } from 'lucide-react'
import { Button } from '@shadcn/components/ui/button.tsx'
import {
  Empty,
  EmptyActions,
  EmptyDescription,
  EmptyHeader,
  EmptyIcon,
  EmptyTitle,
} from '@shadcn/components/ui/empty.tsx'
import { PageContainer } from '@shadcn/components/ui/page-shell.tsx'
import { SegmentedControl, SegmentedControlItem } from '@shadcn/components/ui/segmented-control.tsx'
import { SearchInput, ToolbarCluster, ToolbarRow } from '@shadcn/components/ui/toolbar-row.tsx'
import { cn } from '@shadcn/lib/utils.ts'
import { isNil, isNotNil } from 'es-toolkit/predicate'
import { isDesktopRuntime } from '@dev/desktop'
import { WECHAT_MATERIAL_TYPES, type I_MaterialItem, type T_MaterialType } from '@dev/wechatApi'
import routerPaths from '@dev/router/paths.ts'
import WechatAccountHeader from '@dev/components/wechatAccount/WechatAccountHeader'
import { WechatApiErrorCard } from '@apps/WechatDraft/components/WechatApiErrorCard'
import { useWechatMaterialStore } from './store/useWechatMaterialStore'
import { useMaterialLibrary } from './hooks/useMaterialLibrary'
import { MATERIAL_TYPE_LABELS, copyToClipboard, materialCountOf } from './utils'
import DeleteNotice from './components/DeleteNotice'
import MaterialCard from './components/MaterialCard'
import MaterialDetail from './components/MaterialDetail'
import MaterialFlow from './components/MaterialFlow'
import MaterialPager from './components/MaterialPager'
import UploadButton from './components/UploadButton'

/** 导航栏是吸顶的：回到列表顶时要给它让位 */
const NAVBAR_SELECTOR = '[data-expub-site-navbar]'

export default function WechatMaterial() {
  const navigate = useNavigate()
  const library = useMaterialLibrary()
  const { setSelectedMaterial } = useWechatMaterialStore()
  /** 点了「删除」：这里不删，只弹一句说明 */
  const [isShowDeleteNotice, setIsShowDeleteNotice] = useState(false)
  /** 列表区的把手：从底部翻页后回到这里 */
  const listRef = useRef<HTMLDivElement>(null)
  const {
    accounts,
    materialType,
    materialList,
    materialCount,
    query,
    isSearchMode,
    isSearching,
    searchProgress,
    totalCount,
    totalPages,
    page,
    visibleItems,
  } = library
  const listType = materialList.type
  /** 图片与图文有缩略图：排瀑布流；语音 / 视频没有：排等宽卡片 */
  const isThumbType = listType === 'image' || listType === 'news'
  /** 普通列表的这一页取到了没有（搜索结果是从内存里切的，不看它） */
  const isListReady = materialList.status === 'ready'
  const isCanOperate = accounts.length > 0 && isDesktopRuntime()
  const typeLabel = (type: T_MaterialType) => MATERIAL_TYPE_LABELS[type]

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

  /**
   * 素材区的壳：一张卡。素材与它的骨架都摆在这张卡里，取数前后卡不跳。
   * 瀑布流自己带容器查询的锚点（在公共件 ImageFlow 里），这张卡不用再当锚点。
   */
  const renderSurface = (children: ReactNode) => (
    <div className="rounded-xl border border-border bg-card p-3 shadow-xs/5">{children}</div>
  )

  const copyUrl = (target: I_MaterialItem) => void copyToClipboard({ value: target.url, label: '地址' })
  const copyId = (target: I_MaterialItem) => void copyToClipboard({ value: target.mediaId, label: ' ID' })
  const requestDelete = () => setIsShowDeleteNotice(true)

  /**
   * 缩略图那一类的图片墙。取数中和取完后必须是同一个组件（取数中它自己画骨架）：
   * 换成另一个组件再换回来，新挂上的那个第一帧还没量到容器宽度、只画一块占位，页面会先矮一截再长回来，滚动位置就被收回了
   */
  const renderThumbWall = (props: { items: I_MaterialItem[]; isLoading: boolean }) => (
    <MaterialFlow
      items={props.items}
      type={listType}
      isLoading={props.isLoading}
      onOpen={setSelectedMaterial}
      onCopyUrl={copyUrl}
      onCopyId={copyId}
      onDelete={requestDelete}
    />
  )

  /** 素材区：按类型选排法 */
  const renderItems = () =>
    renderSurface(
      isThumbType ? (
        renderThumbWall({ items: visibleItems, isLoading: !isListReady })
      ) : (
        <div className="grid gap-3 [grid-template-columns:repeat(auto-fill,minmax(132px,1fr))]">
          {visibleItems.map((item) => (
            <MaterialCard
              key={item.mediaId}
              item={item}
              type={listType}
              onOpen={setSelectedMaterial}
              onCopyUrl={copyUrl}
              onCopyId={copyId}
              onDelete={requestDelete}
            />
          ))}
        </div>
      ),
    )

  const renderSkeleton = () =>
    renderSurface(
      isThumbType ? (
        renderThumbWall({ items: [], isLoading: true })
      ) : (
        <div className="grid gap-3 [grid-template-columns:repeat(auto-fill,minmax(132px,1fr))]">
          {Array.from({ length: 8 }, (_value, index) => (
            <div key={index} className="overflow-hidden rounded-lg border border-border">
              <div className="aspect-square animate-pulse bg-muted" />
              <div className="space-y-1.5 px-2.5 py-2">
                <div className="h-3 w-4/5 animate-pulse rounded bg-muted" />
                <div className="h-2.5 w-2/5 animate-pulse rounded bg-muted" />
              </div>
            </div>
          ))}
        </div>
      ),
    )

  /** 主体：按场景分占位 */
  const renderBody = () => {
    if (!isDesktopRuntime()) {
      return (
        <Empty className="border-solid bg-card py-14">
          <EmptyIcon>
            <ImageOff />
          </EmptyIcon>
          <EmptyHeader>
            <EmptyTitle>仅桌面端可直连微信素材接口</EmptyTitle>
            <EmptyDescription>浏览器受跨域限制无法直接请求公众平台接口，请在桌面版应用里打开</EmptyDescription>
          </EmptyHeader>
        </Empty>
      )
    }
    if (accounts.length === 0) {
      return (
        <Empty className="border-solid bg-card py-14">
          <EmptyIcon>
            <Settings2 />
          </EmptyIcon>
          <EmptyHeader>
            <EmptyTitle>还没有添加公众号账号</EmptyTitle>
            <EmptyDescription>先在微信配置里添加并验证公众号 AppID 与密钥</EmptyDescription>
          </EmptyHeader>
          <EmptyActions>
            <Button size="sm" variant="outline" onClick={() => navigate(`/${routerPaths.wechatSettings}`)}>
              去添加账号
            </Button>
          </EmptyActions>
        </Empty>
      )
    }
    if (isSearchMode) {
      if (isSearching && visibleItems.length === 0) {
        return (
          <div className="flex items-center justify-center gap-2 rounded-xl border border-dashed border-border bg-card/60 px-4 py-12 text-sm text-muted-foreground">
            <Loader2 className="size-4 animate-spin" />
            <span>正在翻遍所有页找「{query.trim()}」…</span>
          </div>
        )
      }
      if (visibleItems.length === 0) {
        return (
          <Empty className="py-14">
            <EmptyIcon>
              <FileStack />
            </EmptyIcon>
            <EmptyHeader>
              <EmptyTitle>未找到匹配的素材</EmptyTitle>
              <EmptyDescription>
                「{typeLabel(materialType)}」里没有名称包含「{query.trim()}」的素材
                {isNotNil(searchProgress) && `（只查到 ${searchProgress.done} / ${searchProgress.total} 页）`}
              </EmptyDescription>
            </EmptyHeader>
          </Empty>
        )
      }
      return renderItems()
    }
    if (materialList.status === 'error' && isNotNil(materialList.failure)) {
      return (
        <div className="mx-auto max-w-xl py-6">
          <WechatApiErrorCard failure={materialList.failure} onRetry={() => void library.refresh()} />
        </div>
      )
    }
    if (materialList.status !== 'ready') return renderSkeleton()
    if (materialList.items.length === 0) {
      return (
        <Empty className="py-14">
          <EmptyIcon>
            <FileStack />
          </EmptyIcon>
          <EmptyHeader>
            <EmptyTitle>素材库里的{typeLabel(listType)}是空的</EmptyTitle>
            {listType === 'image' && <EmptyDescription>点右上角「上传素材」传几张进来</EmptyDescription>}
          </EmptyHeader>
        </Empty>
      )
    }
    return renderItems()
  }

  const isShowPager = totalPages > 1 && visibleItems.length > 0
  const isShowFooter = isSearchMode
    ? visibleItems.length > 0
    : materialList.status === 'ready' && materialList.items.length > 0

  return (
    <PageContainer width="wide" className="max-w-6xl gap-4 pt-4 pb-8">
      {/* 头部（与封面制作页共用同一个公众号页头）：左上是当前公众号与切换；右上是上传与刷新（统一锁定 32px） */}
      <WechatAccountHeader>
        <UploadButton library={library} isDisabled={!isCanOperate} />
        <Button
          variant="outline"
          size="icon-sm"
          onClick={() => void library.refresh()}
          aria-label="刷新素材库"
          title="刷新"
          disabled={!isCanOperate || materialList.isRefreshing}
        >
          <RefreshCw className={cn('size-3.5', materialList.isRefreshing && 'animate-spin')} />
        </Button>
      </WechatAccountHeader>

      {/* 类型 + 搜索 + 翻页：统一由 ToolbarRow size="sm" 锁死 32px 外高 */}
      <ToolbarRow size="sm">
        <SegmentedControl role="tablist" aria-label="素材类型">
          {WECHAT_MATERIAL_TYPES.map((type) => {
            const isActive = type === materialType
            const count = materialCountOf(materialCount, type)
            return (
              <SegmentedControlItem
                key={type}
                role="tab"
                aria-selected={isActive}
                active={isActive}
                onClick={() => library.selectType(type)}
              >
                <span>{typeLabel(type)}</span>
                {isNotNil(count) && (
                  <span className="font-mono text-[11px] opacity-75 tabular-nums">{count}</span>
                )}
              </SegmentedControlItem>
            )
          })}
        </SegmentedControl>

        <ToolbarCluster>
          <SearchInput
            value={query}
            onValueChange={(nextValue) => library.search(nextValue)}
            onClear={() => library.search('')}
            placeholder="搜索全部素材名称"
            aria-label="搜索素材名称"
            containerClassName="w-full max-w-[260px] min-[460px]:w-[260px]"
            disabled={materialCountOf(materialCount, materialType) === 0}
          />
          {isShowPager && (
            <MaterialPager
              page={page}
              totalPages={totalPages}
              onPage={(next) => goToPage(next, false)}
              isShowNumbers={false}
            />
          )}
        </ToolbarCluster>
      </ToolbarRow>

      {/* 搜索状态：搜到多少、查到第几页 */}
      {isSearchMode && visibleItems.length > 0 && (
        <div className="flex flex-wrap items-center gap-2 text-xs text-muted-foreground">
          {isSearching ? <Loader2 className="size-3.5 animate-spin" /> : <Search className="size-3.5" />}
          <span>
            {isSearching
              ? isNotNil(searchProgress)
                ? `正在找，已查 ${searchProgress.done} / ${searchProgress.total} 页，目前搜到 ${totalCount} 个`
                : '正在找…'
              : `搜到 ${totalCount} 个`}
          </span>
          {!isSearching && isNotNil(searchProgress) && (
            <span>（只查到 {searchProgress.done} / {searchProgress.total} 页，后面的没查到）</span>
          )}
        </div>
      )}

      <div ref={listRef}>{renderBody()}</div>

      {/* 底部：小结 + 翻页 */}
      {isShowFooter && (
        <ToolbarRow size="sm" className="pt-1">
          <p className="font-mono text-xs text-muted-foreground tabular-nums">
            {isSearchMode ? `搜到 ${totalCount} 个` : `共 ${totalCount} 个`}
            <span className="ml-3">
              第 {page} / {totalPages} 页
            </span>
          </p>
          {isShowPager && (
            <MaterialPager
              page={page}
              totalPages={totalPages}
              onPage={(next) => goToPage(next, true)}
              isShowNumbers
            />
          )}
        </ToolbarRow>
      )}

      <MaterialDetail type={listType} onRequestDelete={() => setIsShowDeleteNotice(true)} />

      {/* 点了「删除」：只弹说明（这里不删，去公众平台后台删） */}
      <DeleteNotice isOpen={isShowDeleteNotice} onOpenChange={setIsShowDeleteNotice} />
    </PageContainer>
  )
}
