/** @jsxImportSource react */
/**
 * 右栏：两个 Tab 骑在一张不封顶的卡片上，外形与文章预览页的右栏是同一套——Tab 条、卡片、可折叠的区块头都用那一页的零件。
 * - 草稿：这条草稿的篇目（调序 / 并入 / 移出 / 删除 / 同步到微信后台，新推送也从这里起步）与预览的内容宽度；
 *   底下一格「删除这条草稿」（二次确认）。
 * - 文章：正在看的那一篇（封面图、信息、留言、正文），见 ArticleEditor。
 * 停在哪个 Tab、哪些区块收着，都记在界面偏好里。
 * 写进微信这件事界面上一律叫「同步到微信后台」，不叫「保存」（2026-12-08 站长：「这个不应该用保存这个概念，而是用同步到微信后台」）。
 * 写入全部要用户明确点，接口拒绝时把原话显示出来。
 */
import { useState } from 'react'
import { useNavigate } from 'react-router'
import { EyeOff, Loader2, Plus, Trash2 } from 'lucide-react'
import { Button } from '@shadcn/components/ui/button.tsx'
import { Slider } from '@shadcn/components/ui/slider.tsx'
import { ButtonGroupItem, ButtonTable, ButtonTableRow } from '@shadcn/components/ui/button-group.tsx'
import {
  AlertDialog, AlertDialogAction, AlertDialogCancel, AlertDialogContent, AlertDialogDescription, AlertDialogFooter, AlertDialogHeader, AlertDialogTitle,
} from '@shadcn/components/ui/alert-dialog.tsx'
import { defaultTo } from 'es-toolkit/compat'
import { isNil, isNotNil } from 'es-toolkit/predicate'
import routerPaths from '@dev/router/paths.ts'
import PanelTabBar, { DocPenIcon } from '@apps/ArticleViewer/components/ActionPanel/PanelTabBar'
import PanelCard from '@apps/ArticleViewer/components/ActionPanel/PanelCard'
import { useArticleViewerStore } from '@apps/ArticleViewer/store/useArticleViewerStore'
import type { T_DraftBox } from '../../hooks/useDraftBox'
import { WECHAT_DRAFT_LAYOUT, useWechatDraftStore } from '../../store/useWechatDraftStore'
import { VirtualDemoAvatar } from '../../VirtualDemoAvatar'
import { WechatApiErrorCard } from '../WechatApiErrorCard'
import ArticleEditor from './ArticleEditor'
import PushStructure from './PushStructure'
import { PanelBlock } from './shared'

interface I_DraftInfoPanelProps {
  box: T_DraftBox
  mediaId: string | undefined
  /** 正在看第几篇（第一篇为 0） */
  articleIndex: number
  isInDrawer?: boolean
}

/** 「草稿」Tab 的图标：两张叠着的稿纸，配色与文章预览页 Tab 的图标同一套 */
function DraftTabIcon() {
  return (
    <svg viewBox="0 0 1024 1024" className="h-full w-full" fill="none" aria-hidden="true">
      <rect x="112" y="112" width="640" height="640" rx="96" fill="#19BAF9" />
      <rect x="272" y="272" width="640" height="640" rx="96" fill="#0070FF" />
      <rect x="368" y="432" width="448" height="72" rx="36" fill="#FFFFFF" />
      <rect x="368" y="560" width="300" height="72" rx="36" fill="#FFFFFF" />
    </svg>
  )
}

const INFO_PANEL_TABS = [
  ['draft', '草稿'],
  ['article', '文章'],
] as const

const INFO_PANEL_TAB_ICONS: Readonly<Record<string, React.ReactNode>> = {
  draft: <DraftTabIcon />,
  article: <DocPenIcon />,
}

export default function DraftInfoPanel({ box, mediaId, articleIndex, isInDrawer = false }: I_DraftInfoPanelProps) {
  const navigate = useNavigate()
  const { setMobileInfoPanel, infoPanelTab, setInfoPanelTab } = useWechatDraftStore()
  // 预览宽度与文章预览页是同一个设置：两页的分栏大小始终一致
  const { previewWidth, setPreviewWidth } = useArticleViewerStore()
  const [isShowDeleteConfirm, setIsShowDeleteConfirm] = useState(false)

  const summary = isNil(mediaId) ? undefined : box.draftList.items.find((item) => item.mediaId === mediaId)
  const entry = isNil(mediaId) || box.isNewPush ? undefined : box.draftDetailMap[mediaId]
  const articles = isNotNil(entry) && entry.status === 'ready' ? entry.detail.articles : []
  // 地址里的篇序号超出范围（草稿刚被改过）时落到最后一篇
  const index = Math.min(articleIndex, Math.max(articles.length - 1, 0))
  const article = articles[index]
  const articleCount = articles.length > 0 ? articles.length : defaultTo(summary?.articles.length, 0)

  const isCanDelete = !box.isVirtualDemo && isNotNil(mediaId) && !box.isNewPush && isNotNil(summary)

  /** 只有几句话的状态（未选中 / 取数中 / 没有篇）：占一个区块的位置，底下照常留分线，操作表才接得上 */
  const renderState = ({ node }: { node: React.ReactNode }) => (
    <div className="border-b px-5 py-8 text-center text-sm text-muted-foreground">{node}</div>
  )

  /** 当前 Tab 的内容。每个状态都以带分线的区块收尾 */
  const renderBody = (): React.ReactNode => {
    if (box.isVirtualDemo) {
      return (
        <>
          <div className="space-y-3 border-b px-4 pb-4">
            <div className="rounded-lg border border-primary/20 bg-primary/6 p-3 text-xs leading-relaxed">
              <div className="flex items-center justify-between gap-2">
                <span className="inline-flex items-center gap-2 font-semibold text-primary">
                  <span className="inline-flex size-5 shrink-0 overflow-hidden rounded">
                    <VirtualDemoAvatar />
                  </span>
                  <span>ExPubGo 模拟样例</span>
                </span>
                <span
                  className="rounded bg-primary/12 px-1.5 py-0.5 text-[10px] text-primary"
                  style={{ fontFamily: 'var(--expub-code-font-family)' }}
                >
                  DEMO
                </span>
              </div>
              <p className="mt-1.5 text-muted-foreground">
                当前展示本地内置的虚拟公众号与模拟推送，不连接真实微信后台，也不会写入任何数据。
              </p>
            </div>

            {isNotNil(article) && (
              <div className="space-y-1.5 rounded-lg bg-muted/45 p-3 text-xs">
                <p className="font-medium text-foreground">{article.title}</p>
                {article.author !== '' && (
                  <p className="text-[11px] text-muted-foreground">作者：{article.author}</p>
                )}
                {article.digest !== '' && (
                  <p className="text-[11.5px] leading-relaxed text-muted-foreground">{article.digest}</p>
                )}
              </div>
            )}

            <div className="flex flex-col gap-2 pt-1">
              {box.isCanHideVirtualDemo ? (
                <Button
                  type="button"
                  size="sm"
                  variant="outline"
                  onClick={box.hideVirtualDemo}
                  className="w-full cursor-pointer justify-center gap-1.5 text-xs"
                >
                  <EyeOff className="size-3.5" />
                  <span>隐藏首页模拟样例</span>
                </Button>
              ) : (
                <p className="rounded-md bg-muted/50 px-2.5 py-2 text-[11px] leading-relaxed text-muted-foreground">
                  当前尚未配置真实公众号。添加至少 1 个真实账号后（首页专区数量 &gt; 1），即可在此隐藏本模拟样例。
                </p>
              )}
              <Button
                type="button"
                size="sm"
                variant={box.isCanHideVirtualDemo ? 'ghost' : 'default'}
                onClick={() => navigate(`/${routerPaths.wechatSettings}`)}
                className="w-full cursor-pointer justify-center gap-1.5 text-xs"
              >
                <Plus className="size-3.5" />
                <span>{box.isCanHideVirtualDemo ? '管理真实公众号' : '前往添加真实公众号'}</span>
              </Button>
            </div>
          </div>

          {/* 模拟样例也保留实时内容宽度调节滑杆 */}
          <PanelBlock blockKey="width" title="内容宽度" value={previewWidth}>
            <Slider
              value={[previewWidth]}
              onValueChange={(value: number[]) => setPreviewWidth(value[0])}
              min={WECHAT_DRAFT_LAYOUT.PREVIEW_MIN_WIDTH}
              max={WECHAT_DRAFT_LAYOUT.PREVIEW_MAX_WIDTH}
              step={10}
              className="w-full"
              aria-label="预览宽度"
            />
            <div
              className="flex items-center justify-between text-xs text-muted-foreground"
              style={{ fontFamily: 'var(--expub-code-font-family)' }}
            >
              <span>{WECHAT_DRAFT_LAYOUT.PREVIEW_MIN_WIDTH}</span>
              <span>{WECHAT_DRAFT_LAYOUT.PREVIEW_MAX_WIDTH}</span>
            </div>
          </PanelBlock>
        </>
      )
    }
    if (isNil(mediaId)) {
      return renderState({ node: '未选中草稿' })
    }
    if (box.isNewPush) {
      if (infoPanelTab === 'draft') return <PushStructure box={box} baseMediaId={null} articleIndex={0} articleCount={0} />
      return renderState({ node: '新推送还没有篇。先在「草稿」里并入别的草稿，或加一篇本地文章。' })
    }
    if (isNil(entry) || entry.status === 'loading') {
      return renderState({ node: <span className="inline-flex items-center gap-1.5"><Loader2 className="size-3.5 animate-spin" /> 正在取草稿</span> })
    }
    if (entry.status === 'error') {
      return (
        <div className="border-b px-5 py-4">
          <WechatApiErrorCard failure={entry.failure} onRetry={() => box.retryDetail(mediaId)} />
        </div>
      )
    }
    if (isNil(article)) {
      return renderState({ node: '这条草稿里没有篇' })
    }
    if (infoPanelTab === 'article') {
      return <ArticleEditor box={box} mediaId={mediaId} article={article} index={index} articleCount={articleCount} />
    }
    return (
      <>
        <PushStructure box={box} baseMediaId={mediaId} articleIndex={index} articleCount={articleCount} />
        {/* 内容宽度：与文章预览页同一个滑杆，缺省收起只留区块头 */}
        <PanelBlock blockKey="width" title="内容宽度" value={previewWidth} isDefaultCollapsed>
          <Slider
            value={[previewWidth]}
            onValueChange={(value: number[]) => setPreviewWidth(value[0])}
            min={WECHAT_DRAFT_LAYOUT.PREVIEW_MIN_WIDTH}
            max={WECHAT_DRAFT_LAYOUT.PREVIEW_MAX_WIDTH}
            step={10}
            className="w-full"
            aria-label="预览宽度"
          />
          <div className="flex items-center justify-between text-xs text-muted-foreground" style={{ fontFamily: 'var(--expub-code-font-family)' }}>
            <span>{WECHAT_DRAFT_LAYOUT.PREVIEW_MIN_WIDTH}</span>
            <span>{WECHAT_DRAFT_LAYOUT.PREVIEW_MAX_WIDTH}</span>
          </div>
        </PanelBlock>
      </>
    )
  }

  return (
    <div className="min-h-0 flex flex-col">
      {/* Tab 栏骑在下方卡片之上——卡片不封顶，Tab 即它的头 */}
      <PanelTabBar
        activeTab={infoPanelTab}
        onTabChange={setInfoPanelTab}
        tabs={INFO_PANEL_TABS}
        tabIcons={INFO_PANEL_TAB_ICONS}
        isMobileDrawer={isInDrawer}
        onClose={isInDrawer ? () => setMobileInfoPanel(false) : undefined}
      />

      {/* 抽屉里抽屉自己有底色，卡片退成不带边框的容器 */}
      <PanelCard className={isInDrawer ? 'rounded-none border-0 bg-transparent' : undefined}>
        <div className="flex-1 min-h-0 overflow-y-auto pt-4 pb-0">
          <div className="space-y-3">
            <section className="space-y-3">{renderBody()}</section>

            {/* 删除整条草稿：操作表贴底（-mt-3 只抵消外层的 12px 间隔，表的上缘线与上一区块的分线重合） */}
            {isCanDelete && infoPanelTab === 'draft' && (
              <section className="p-0 -mt-3">
                <ButtonTable className="rounded-none border-0 border-b lg:border-b-0">
                  <ButtonTableRow>
                    <ButtonGroupItem
                      className="h-11 text-destructive hover:bg-destructive/10 hover:text-destructive"
                      onClick={() => setIsShowDeleteConfirm(true)}
                      disabled={box.isWriting}
                    >
                      <Trash2 className="h-4 w-4" />
                      <span className="text-sm font-medium">删除这条草稿</span>
                    </ButtonGroupItem>
                  </ButtonTableRow>
                </ButtonTable>
              </section>
            )}
          </div>
        </div>
      </PanelCard>

      {isNotNil(mediaId) && isNotNil(summary) && (
        <AlertDialog open={isShowDeleteConfirm} onOpenChange={setIsShowDeleteConfirm}>
          <AlertDialogContent>
            <AlertDialogHeader>
              <AlertDialogTitle>删除这条草稿？</AlertDialogTitle>
              <AlertDialogDescription>
                共 {summary.articles.length} 篇，删除后无法恢复（每一篇会先留一份写前快照）。
                {Object.keys(box.articleEditMap).some((key) => key.startsWith(`${mediaId}:`)) && ' 没同步到微信后台的修改也会一起丢。'}
              </AlertDialogDescription>
            </AlertDialogHeader>
            <AlertDialogFooter>
              <AlertDialogCancel>取消</AlertDialogCancel>
              <AlertDialogAction
                className="bg-destructive text-white hover:bg-destructive/90"
                onClick={() => void box.deleteDraft({ targetMediaId: mediaId })}
              >
                删除
              </AlertDialogAction>
            </AlertDialogFooter>
          </AlertDialogContent>
        </AlertDialog>
      )}
    </div>
  )
}
