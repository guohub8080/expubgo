/**
 * 微信草稿箱 —— 公众号草稿箱的编排与编辑页。
 *
 * 数据全部来自官方接口：草稿列表（draft/batchget，不带正文）、点开后的草稿详情（draft/get）、
 * 图片消息的图片（material/get_material）。调用凭据来自「微信配置」里已验证的公众号账号；
 * 请求经桌面接缝发出，浏览器里打不开微信接口，页面会直接说明。
 *
 * 一条草稿就是一次推送：左栏把每条草稿画成一张卡、卡里一篇一行，点哪篇预览哪篇；
 * 右栏编排这次推送（调序 / 并入 / 移除，保存 = 重建草稿）并编辑当前篇（整篇更新）。
 *
 * 布局与微信文章预览页同源：左列表 + 中预览 + 右信息栏，分栏大小取那一页的布局常量（见 WECHAT_DRAFT_LAYOUT）；
 * 中栏只渲染草稿正文本身（见 DraftPreview）。宽屏三栏整体居中；
 * 中屏列表走抽屉；窄屏列表与信息栏都走抽屉。选中的草稿与篇记在地址里
 * （/wechat-draft/<mediaId>/<篇序号>），数据编排只有页面级的一份（useDraftBox）——
 * 栏位只是它的显示层，开关栏位不影响取数。
 */
import { useEffect, useRef } from 'react'
import { useParams } from 'react-router'
import { useWindowSize } from 'react-use'
import { defaultTo } from 'es-toolkit/compat'
import { isNil } from 'es-toolkit/predicate'
import { useExPubSettings } from '@guohub8080/expub-suitekit'
import { ExPubNavbarSlot } from '@guohub8080/expub-suitekit/layout'
import { Sheet, SheetContent, SheetDescription, SheetTitle } from '@shadcn/components/ui/sheet.tsx'
import { WECHAT_DRAFT_LAYOUT, useWechatDraftStore } from './store/useWechatDraftStore'
import { parseArticleIndex, useDraftBox } from './hooks/useDraftBox'
import { DraftNavbarActions } from './NavbarActions'
import DraftList from './components/DraftList'
import DraftPreview from './components/DraftPreview'
import DraftInfoPanel from './components/DraftInfoPanel'

/** 三栏统一间距（中缝、侧栏外缘与上下留白同一个值），与文章预览页一致 */
const UNI_MARGIN = 15

/** 三种栏数下三栏容器的最大宽度（与文章预览页一致） */
const CONTAINER_MAX_WIDTH = { 1: '800px', 2: '1200px', 3: '1440px' } as const

type T_Breakpoint = 'narrow' | 'medium' | 'wide'

/** 造一个抽屉的开关回调：关闭前先让抽屉里的控件失焦，避免焦点留在已被隐藏的节点上 */
function createDrawerCloseHandler(setIsOpen: (isOpen: boolean) => void) {
  return (isOpen: boolean) => {
    if (!isOpen) {
      const active = document.activeElement
      if (active instanceof HTMLElement && active.closest('[data-slot="sheet-content"]')) active.blur()
    }
    setIsOpen(isOpen)
  }
}

export default function WechatDraft() {
  const navigationHeight = useExPubSettings().values.navbar.height
  const { mediaId, articleIndex: articleIndexParam } = useParams()
  const articleIndex = parseArticleIndex(articleIndexParam)
  const { width } = useWindowSize()
  const {
    isShowDraftList, isShowInfoPanel, isMobileShowDraftList, isMobileShowInfoPanel,
    setIsShowDraftList, setIsShowInfoPanel, setMobileDraftList, setMobileInfoPanel,
  } = useWechatDraftStore()
  const box = useDraftBox({ mediaId })

  // 换了草稿或篇：页面滚回顶（首次挂载除外——保留浏览器自己的滚动恢复）
  const lastViewKeyRef = useRef<string | null>(null)
  useEffect(() => {
    const viewKey = `${defaultTo(mediaId, '')}:${articleIndex}`
    if (lastViewKeyRef.current === viewKey) return
    const isFirstMount = isNil(lastViewKeyRef.current)
    lastViewKeyRef.current = viewKey
    if (!isFirstMount) window.scrollTo({ top: 0 })
  }, [mediaId, articleIndex])

  // 断点变化时自动调整栏位：只在跨断点那一拍动手，不覆盖用户平时的手动开关
  const lastBreakpointRef = useRef<T_Breakpoint | null>(null)
  useEffect(() => {
    if (!Number.isFinite(width)) return
    const breakpoint: T_Breakpoint = width >= WECHAT_DRAFT_LAYOUT.LEFT_DRAWER_BREAKPOINT ? 'wide' : width >= WECHAT_DRAFT_LAYOUT.RIGHT_DRAWER_BREAKPOINT ? 'medium' : 'narrow'
    if (lastBreakpointRef.current === breakpoint) return
    lastBreakpointRef.current = breakpoint
    setIsShowDraftList(breakpoint === 'wide')
    setIsShowInfoPanel(breakpoint !== 'narrow')
  }, [width, setIsShowDraftList, setIsShowInfoPanel])

  const isShouldUseLeftDrawer = width < WECHAT_DRAFT_LAYOUT.LEFT_DRAWER_BREAKPOINT
  const isShouldUseRightDrawer = width < WECHAT_DRAFT_LAYOUT.RIGHT_DRAWER_BREAKPOINT
  const isShowLeftColumn = isShowDraftList && !isShouldUseLeftDrawer
  const isShowRightColumn = isShowInfoPanel && !isShouldUseRightDrawer
  const visibleColumns = [isShowLeftColumn, true, isShowRightColumn].filter(Boolean).length
  const handleDraftListDrawer = createDrawerCloseHandler(setMobileDraftList)
  const handleInfoPanelDrawer = createDrawerCloseHandler(setMobileInfoPanel)

  return (
    <div className="w-full relative flex justify-center" style={{ minHeight: `calc(100vh - ${navigationHeight}px)` }}>
      <ExPubNavbarSlot>
        <DraftNavbarActions />
      </ExPubNavbarSlot>
      {/* 左侧抽屉：列表收起或窗口不够宽时用 */}
      <Sheet open={isMobileShowDraftList} onOpenChange={handleDraftListDrawer}>
        <SheetContent side="left" className="p-0" hideClose={true} style={{ width: `${WECHAT_DRAFT_LAYOUT.LIST_WIDTH}px` }}>
          <SheetTitle className="sr-only">草稿列表</SheetTitle>
          <SheetDescription className="sr-only">公众号草稿箱</SheetDescription>
          <DraftList box={box} mediaId={mediaId} articleIndex={articleIndex} isInDrawer />
        </SheetContent>
      </Sheet>

      {/* 右侧抽屉：信息栏收起或窗口不够宽时用 */}
      <Sheet open={isMobileShowInfoPanel} onOpenChange={handleInfoPanelDrawer}>
        <SheetContent side="right" className="p-0" hideClose={true} style={{ width: `${WECHAT_DRAFT_LAYOUT.INFO_PANEL_WIDTH}px` }}>
          <SheetTitle className="sr-only">推送与文章</SheetTitle>
          <SheetDescription className="sr-only">选中草稿的编排与当前篇的编辑</SheetDescription>
          <DraftInfoPanel box={box} mediaId={mediaId} articleIndex={articleIndex} isInDrawer />
        </SheetContent>
      </Sheet>

      {/* 三栏容器：按显示栏数动态居中 */}
      <div className="flex w-full relative" style={{ maxWidth: CONTAINER_MAX_WIDTH[visibleColumns as 1 | 2 | 3], justifyContent: 'center', gap: UNI_MARGIN }}>
        {isShowLeftColumn && (
          <aside
            className="flex-shrink-0 sticky"
            style={{
              width: `${WECHAT_DRAFT_LAYOUT.LIST_WIDTH}px`,
              height: `calc(100vh - ${navigationHeight}px)`,
              top: `${navigationHeight}px`,
              zIndex: 40,
              paddingLeft: UNI_MARGIN,
              paddingTop: UNI_MARGIN,
              paddingBottom: UNI_MARGIN,
            }}
          >
            <DraftList box={box} mediaId={mediaId} articleIndex={articleIndex} />
          </aside>
        )}

        {/* 中栏与文章预览页同一个上限宽：三栏拼出来的整幅与那一页一样 */}
        <main className="flex-1" style={{ maxWidth: `${WECHAT_DRAFT_LAYOUT.PREVIEW_MAX_WIDTH}px`, minWidth: 0 }}>
          <DraftPreview box={box} mediaId={mediaId} articleIndex={articleIndex} />
        </main>

        {isShowRightColumn && (
          <aside
            className="flex-shrink-0 sticky flex flex-col"
            style={{
              width: `${WECHAT_DRAFT_LAYOUT.INFO_PANEL_WIDTH}px`,
              maxHeight: `calc(100vh - ${navigationHeight}px)`,
              top: `${navigationHeight}px`,
              zIndex: 40,
              paddingTop: UNI_MARGIN,
              paddingBottom: UNI_MARGIN,
              paddingRight: UNI_MARGIN,
            }}
          >
            <DraftInfoPanel box={box} mediaId={mediaId} articleIndex={articleIndex} />
          </aside>
        )}
      </div>
    </div>
  )
}
