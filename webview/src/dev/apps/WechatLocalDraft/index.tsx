/** @jsxImportSource react */
/**
 * 本地草稿箱（/wechat-local-draft）—— 极简纯本地 HTML 草稿编辑与预览工作台。
 *
 * 三栏架构（100% 沿用原 ArticleViewer 的界面语言）：
 * - 左栏：本地分组（档案文件夹 FolderCard）+ 具体草稿条目列表；
 * - 中栏：随右栏 Tab 切换——选「草稿」显示 Monaco HTML 编辑器，选「预览」显示编译后的 HTML 画布；
 * - 右栏：异形文件夹双 Tab（草稿 / 预览）+ 贴底 ButtonTable 操作表。
 */
import { useEffect, useRef } from 'react'
import { useNavigate, useParams } from 'react-router'
import { useWindowSize } from 'react-use'
import { getDefaultStore } from 'jotai'
import { toast } from '@shadcn/lib/toast'
import { defaultTo, isFinite } from 'es-toolkit/compat'
import { isNil, isNotNil } from 'es-toolkit/predicate'
import { useExPubSettings } from '@guohub8080/expub-suitekit'
import { ExPubNavbarSlot } from '@guohub8080/expub-suitekit/layout'
import { useExPubSvgClock } from '@guohub8080/expub-tool/protocol-hook'
import { Sheet, SheetContent, SheetDescription, SheetTitle } from '@shadcn/components/ui/sheet.tsx'
import routerPaths from '@dev/router/paths'
import { ImgPopSim } from '@apps/ArticleViewer/components/ImgPopSim'
import {
  ARTICLE_VIEWER_LAYOUT,
  previewWidthAtom,
  svgClockRef,
  useArticleViewerStore,
} from '@apps/ArticleViewer/store/useArticleViewerStore'
import { DEFAULT_LOCAL_GROUP_ID, useLocalDraftGroups } from './store/localGroupStore'
import {
  WECHAT_LOCAL_DRAFT_LAYOUT,
  useWechatLocalDraftStore,
} from './store/useLocalDraftStore'
import { LocalDraftNavbarActions } from './NavbarActions'
import LocalDraftSideList from './components/LocalDraftSideList'
import LocalDraftMonacoEditor from './components/LocalDraftMonacoEditor'
import LocalDraftPreview from './components/LocalDraftPreview'
import LocalDraftActionPanel from './components/LocalDraftActionPanel'

const UNI_MARGIN = 15
const CONTAINER_MAX_WIDTH = { 1: '800px', 2: '1200px', 3: '1440px' } as const
/** 中栏稳态上限：兼顾 Monaco 编辑宽敞感与预览居中，切「草稿/预览」时左右侧栏零抖动 */
const MAIN_COLUMN_MAX_WIDTH = 770

type T_Breakpoint = 'narrow' | 'medium' | 'wide'

function createDrawerCloseHandler(setIsOpen: (isOpen: boolean) => void) {
  return (isOpen: boolean) => {
    if (!isOpen) {
      const active = document.activeElement
      if (active instanceof HTMLElement && active.closest('[data-slot="sheet-content"]')) active.blur()
    }
    setIsOpen(isOpen)
  }
}

export default function WechatLocalDraft() {
  const navigationHeight = useExPubSettings().values.navbar.height
  const { groupId: groupIdParam, draftId: draftIdParam } = useParams()
  const navigate = useNavigate()
  const { width } = useWindowSize()
  const mainContainerRef = useRef<HTMLDivElement>(null)

  const { groups } = useLocalDraftGroups()
  const {
    items,
    isShowList,
    isShowInspector,
    panelTab,
    sectionCollapsed,
    isEditorWordWrap,
    editorFontSize,
    editorTheme,
    isMobileShowList,
    isMobileShowInspector,
    setIsShowList,
    setIsShowInspector,
    setPanelTab,
    toggleDraftSection,
    setIsEditorWordWrap,
    setEditorFontSize,
    setEditorTheme,
    setMobileList,
    setMobileInspector,
    createDraft,
    updateDraft,
    removeDraft,
  } = useWechatLocalDraftStore()

  const {
    setPreviewMaxAvailableWidth,
    setPreviewWidth,
    isSvgMouseBridge,
    previewContentRef,
  } = useArticleViewerStore()

  const currentGroup = defaultTo(
    isNotNil(groupIdParam) ? groups.find((g) => g.id === groupIdParam) : void 0,
    defaultTo(
      groups.find((g) => g.id === DEFAULT_LOCAL_GROUP_ID),
      groups[0],
    ),
  )

  const groupItems = items.filter((item) => item.groupId === currentGroup.id)
  const activeItem = isNotNil(draftIdParam)
    ? groupItems.find((item) => item.id === draftIdParam)
    : [...groupItems].sort((a, b) => b.updatedAt - a.updatedAt)[0]

  // 断点跨越自动调三栏开关（同 ArticleViewer）
  const lastBreakpointRef = useRef<T_Breakpoint | null>(null)
  useEffect(() => {
    if (!isFinite(width)) return
    const breakpoint: T_Breakpoint =
      width >= WECHAT_LOCAL_DRAFT_LAYOUT.LEFT_DRAWER_BREAKPOINT
        ? 'wide'
        : width >= WECHAT_LOCAL_DRAFT_LAYOUT.RIGHT_DRAWER_BREAKPOINT
          ? 'medium'
          : 'narrow'
    if (lastBreakpointRef.current === breakpoint) return
    lastBreakpointRef.current = breakpoint
    setIsShowList(breakpoint === 'wide')
    setIsShowInspector(breakpoint !== 'narrow')
  }, [width, setIsShowList, setIsShowInspector])

  // 动态同步预览区最大可用宽度（钳制在 PREVIEW_MAX_WIDTH = 650 内）
  useEffect(() => {
    const syncAvailableWidth = () => {
      if (isNil(mainContainerRef.current) || mainContainerRef.current.offsetWidth <= 0) return
      const availableWidth = mainContainerRef.current.offsetWidth
      const maxAllowed = Math.min(ARTICLE_VIEWER_LAYOUT.PREVIEW_MAX_WIDTH, availableWidth)
      setPreviewMaxAvailableWidth(maxAllowed)
      const currentWidth = getDefaultStore().get(previewWidthAtom)
      if (currentWidth > maxAllowed || currentWidth < ARTICLE_VIEWER_LAYOUT.PREVIEW_MIN_WIDTH) {
        setPreviewWidth(maxAllowed)
      }
    }
    syncAvailableWidth()
    window.addEventListener('resize', syncAvailableWidth)
    const observer = new ResizeObserver(syncAvailableWidth)
    if (isNotNil(mainContainerRef.current)) observer.observe(mainContainerRef.current)
    return () => {
      window.removeEventListener('resize', syncAvailableWidth)
      observer.disconnect()
    }
  }, [setPreviewMaxAvailableWidth, setPreviewWidth])

  // 页面级 SVG 时钟引擎 + 桌面鼠标→触摸桥（预览态下使用）
  const bridgePressRef = useRef<{ target: Element; x: number; y: number } | null>(null)
  const svgClock = useExPubSvgClock({ getRoot: () => previewContentRef.current })
  svgClockRef.current = svgClock

  useEffect(() => {
    if (!isSvgMouseBridge || panelTab !== 'preview') return
    const makeTouch = (type: 'touchstart' | 'touchend', target: Element, x: number, y: number) => {
      let ev: Event
      try {
        const touch = new Touch({ identifier: 1, target: target as EventTarget, clientX: x, clientY: y })
        ev = new TouchEvent(type, { bubbles: true, cancelable: true, composed: true, touches: [touch], targetTouches: [touch], changedTouches: [touch] })
      } catch {
        try {
          ev = new TouchEvent(type, { bubbles: true, cancelable: true, composed: true })
        } catch {
          ev = new Event(type, { bubbles: true, cancelable: true, composed: true })
        }
      }
      target.dispatchEvent(ev)
    }
    const onDown = (e: MouseEvent) => {
      if (e.button !== 0) return
      bridgePressRef.current = null
      if ((e as MouseEvent & { sourceCapabilities?: { firesTouchEvents?: boolean } }).sourceCapabilities?.firesTouchEvents) return
      const target = e.target as Element | null
      if (isNil(target) || !previewContentRef.current?.contains(target)) return
      bridgePressRef.current = { target, x: e.clientX, y: e.clientY }
      makeTouch('touchstart', target, e.clientX, e.clientY)
    }
    const onUp = (e: MouseEvent) => {
      if (e.button !== 0) return
      const press = bridgePressRef.current
      bridgePressRef.current = null
      if (isNil(press)) return
      makeTouch('touchend', press.target, press.x, press.y)
    }
    document.addEventListener('mousedown', onDown)
    document.addEventListener('mouseup', onUp)
    return () => {
      document.removeEventListener('mousedown', onDown)
      document.removeEventListener('mouseup', onUp)
    }
  }, [isSvgMouseBridge, panelTab, previewContentRef])

  // 切换条目或切换至预览时回到顶
  const lastActiveIdRef = useRef<string | null>(null)
  useEffect(() => {
    const nextId = isNotNil(activeItem) ? activeItem.id : ''
    if (lastActiveIdRef.current === nextId) return
    const isFirstMount = isNil(lastActiveIdRef.current)
    lastActiveIdRef.current = nextId
    if (!isFirstMount) window.scrollTo({ top: 0 })
  }, [activeItem])

  const selectGroup = (targetGroupId: string) => {
    const latestInGroup = items
      .filter((item) => item.groupId === targetGroupId)
      .sort((a, b) => b.updatedAt - a.updatedAt)[0]
    if (isNotNil(latestInGroup)) {
      navigate(`/${routerPaths.wechatLocalDraft}/${targetGroupId}/${latestInGroup.id}`)
    } else {
      navigate(`/${routerPaths.wechatLocalDraft}/${targetGroupId}`)
    }
  }

  const selectDraft = (targetDraftId: string) => {
    navigate(`/${routerPaths.wechatLocalDraft}/${currentGroup.id}/${targetDraftId}`)
    setMobileList(false)
  }

  const handleCreateBlank = () => {
    const created = createDraft({ groupId: currentGroup.id })
    navigate(`/${routerPaths.wechatLocalDraft}/${currentGroup.id}/${created.id}`)
    setPanelTab('draft')
    setMobileList(false)
    toast.success('已新建空白本地草稿')
  }

  const handleCreateSample = () => {
    const created = createDraft({ groupId: currentGroup.id, isStarterSample: true })
    navigate(`/${routerPaths.wechatLocalDraft}/${currentGroup.id}/${created.id}`)
    setPanelTab('draft')
    setMobileList(false)
    toast.success('已新建 HTML 示例草稿')
  }

  const handleImportHtmlFile = ({ fileName, html }: { fileName: string; html: string }) => {
    const stem = fileName.replace(/\.(html|htm)$/i, '').trim()
    const created = createDraft({
      groupId: currentGroup.id,
      title: stem !== '' ? stem : '导入的静态 HTML',
      html,
    })
    navigate(`/${routerPaths.wechatLocalDraft}/${currentGroup.id}/${created.id}`)
    setMobileList(false)
    toast.success(`已导入「${created.title}」`)
  }

  const handleRemoveDraft = (id: string) => {
    const remaining = groupItems.filter((item) => item.id !== id).sort((a, b) => b.updatedAt - a.updatedAt)
    removeDraft(id)
    if (remaining.length > 0) {
      navigate(`/${routerPaths.wechatLocalDraft}/${currentGroup.id}/${remaining[0].id}`, { replace: true })
    } else {
      navigate(`/${routerPaths.wechatLocalDraft}/${currentGroup.id}`, { replace: true })
    }
    toast.success('已删除本地草稿')
  }

  const isShouldUseLeftDrawer = width < WECHAT_LOCAL_DRAFT_LAYOUT.LEFT_DRAWER_BREAKPOINT
  const isShouldUseRightDrawer = width < WECHAT_LOCAL_DRAFT_LAYOUT.RIGHT_DRAWER_BREAKPOINT
  const isShowLeftColumn = isShowList && !isShouldUseLeftDrawer
  const isShowRightColumn = isShowInspector && !isShouldUseRightDrawer
  const visibleColumns = [isShowLeftColumn, true, isShowRightColumn].filter(Boolean).length
  const handleLeftDrawer = createDrawerCloseHandler(setMobileList)
  const handleRightDrawer = createDrawerCloseHandler(setMobileInspector)

  const sideListProps = {
    groups,
    currentGroup,
    allItems: items,
    groupItems,
    activeItem,
    onSelectGroup: selectGroup,
    onSelectDraft: selectDraft,
    onCreateBlank: handleCreateBlank,
    onCreateSample: handleCreateSample,
    onImportHtmlFile: handleImportHtmlFile,
  }

  const actionPanelProps = {
    item: activeItem,
    groups,
    panelTab,
    sectionCollapsed,
    isEditorWordWrap,
    editorFontSize,
    editorTheme,
    onChangeTab: setPanelTab,
    onToggleDraftSection: toggleDraftSection,
    onChangeEditorWordWrap: setIsEditorWordWrap,
    onChangeEditorFontSize: setEditorFontSize,
    onChangeEditorTheme: setEditorTheme,
    onUpdateDraft: (
      id: string,
      patch: Parameters<typeof updateDraft>[1],
    ) => {
      updateDraft(id, patch)
      if (isNotNil(patch.groupId) && patch.groupId !== currentGroup.id) {
        navigate(`/${routerPaths.wechatLocalDraft}/${patch.groupId}/${id}`, { replace: true })
      }
    },
    onImportHtmlFile: handleImportHtmlFile,
    onRemoveDraft: handleRemoveDraft,
  }

  return (
    <div
      className="relative flex w-full justify-center"
      style={{ minHeight: `calc(100vh - ${navigationHeight}px)` }}
    >
      <ExPubNavbarSlot>
        <LocalDraftNavbarActions />
      </ExPubNavbarSlot>

      {/* 页面级图片弹出模拟（预览态生效） */}
      {panelTab === 'preview' && <ImgPopSim />}

      {/* 左侧抽屉 */}
      <Sheet open={isMobileShowList} onOpenChange={handleLeftDrawer}>
        <SheetContent
          side="left"
          className="p-0"
          hideClose={true}
          style={{ width: `${WECHAT_LOCAL_DRAFT_LAYOUT.LIST_WIDTH}px` }}
        >
          <SheetTitle className="sr-only">本地草稿列表</SheetTitle>
          <SheetDescription className="sr-only">切换本地分组与本地静态 HTML 草稿条目</SheetDescription>
          <LocalDraftSideList
            {...sideListProps}
            onCloseDrawer={() => setMobileList(false)}
            isInDrawer
          />
        </SheetContent>
      </Sheet>

      {/* 右侧抽屉 */}
      <Sheet open={isMobileShowInspector} onOpenChange={handleRightDrawer}>
        <SheetContent
          side="right"
          className="p-0"
          hideClose={true}
          style={{ width: `${WECHAT_LOCAL_DRAFT_LAYOUT.INSPECTOR_WIDTH}px` }}
        >
          <SheetTitle className="sr-only">草稿与预览设置</SheetTitle>
          <SheetDescription className="sr-only">切换草稿编辑器与 HTML 预览画布</SheetDescription>
          <LocalDraftActionPanel
            {...actionPanelProps}
            onCloseDrawer={() => setMobileInspector(false)}
            isInDrawer
          />
        </SheetContent>
      </Sheet>

      {/* 三栏主容器：与原 ArticleViewer 完全一致的间距与对齐；窄屏草稿编辑态铺满整宽 */}
      <div
        className="relative flex w-full"
        style={{
          maxWidth:
            isShouldUseRightDrawer && panelTab === 'draft'
              ? '100%'
              : CONTAINER_MAX_WIDTH[visibleColumns as 1 | 2 | 3],
          justifyContent: 'center',
          gap: UNI_MARGIN,
        }}
      >
        {isShowLeftColumn && (
          <aside
            className="flex-shrink-0 sticky"
            style={{
              width: `${WECHAT_LOCAL_DRAFT_LAYOUT.LIST_WIDTH}px`,
              height: `calc(100vh - ${navigationHeight}px)`,
              top: `${navigationHeight}px`,
              zIndex: 40,
              paddingLeft: UNI_MARGIN,
              paddingTop: UNI_MARGIN,
              paddingBottom: UNI_MARGIN,
            }}
          >
            <LocalDraftSideList {...sideListProps} />
          </aside>
        )}

        <main
          ref={mainContainerRef}
          className="flex-1"
          style={{
            maxWidth:
              isShouldUseRightDrawer && panelTab === 'draft'
                ? '100%'
                : `${MAIN_COLUMN_MAX_WIDTH}px`,
            minWidth: 0,
          }}
        >
          {panelTab === 'draft' ? (
            <LocalDraftMonacoEditor
              item={activeItem}
              navigationHeight={navigationHeight}
              isWordWrap={isEditorWordWrap}
              fontSize={editorFontSize}
              editorTheme={editorTheme}
              onChangeHtml={(nextHtml) => {
                if (isNotNil(activeItem)) updateDraft(activeItem.id, { html: nextHtml })
              }}
              onAutoCreateWithHtml={({ id, html, title }) => {
                const created = createDraft({
                  id,
                  groupId: currentGroup.id,
                  title,
                  html,
                })
                navigate(`/${routerPaths.wechatLocalDraft}/${currentGroup.id}/${created.id}`, { replace: true })
              }}
            />
          ) : (
            <LocalDraftPreview
              item={activeItem}
              onCreateBlank={handleCreateBlank}
              onCreateSample={handleCreateSample}
              onSwitchToDraft={() => setPanelTab('draft')}
            />
          )}
        </main>

        {isShowRightColumn && (
          <aside
            className="flex-shrink-0 sticky flex flex-col"
            style={{
              width: `${WECHAT_LOCAL_DRAFT_LAYOUT.INSPECTOR_WIDTH}px`,
              height: `calc(100vh - ${navigationHeight}px)`,
              top: `${navigationHeight}px`,
              zIndex: 40,
              paddingTop: UNI_MARGIN,
              paddingBottom: UNI_MARGIN,
              paddingRight: UNI_MARGIN,
            }}
          >
            <LocalDraftActionPanel {...actionPanelProps} />
          </aside>
        )}
      </div>
    </div>
  )
}
