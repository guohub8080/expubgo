/** @jsxImportSource react */
/**
 * 本地草稿箱（/wechat-local-draft）—— 纯本地静态 JSON 节点树拖拽排版与预览工作台。
 *
 * 100% 沿用原 ArticleViewer 的三栏布局与交互体系：
 * - 左栏：本地分组（档案文件夹 FolderCard，彻底取消旧 publisher 概念）+ 草稿列表 / 拖拽式 JSON 节点大纲；
 * - 中栏：顶齐柔和阴影画布、虚线边框、画布点选节点、图片弹出模拟（ImgPopSim）与页面级 SVG 触摸/冻结；
 * - 右栏：异形文件夹三 Tab（PanelTabBar + PanelCard）+ 可视化 CSS/Flex/!important 检查器 + 封面双比例裁剪 + 贴底 ButtonTable。
 * 零服务器、零本地 dev 依赖，数据纯 JSON 持久化于本机。
 */
import { useEffect, useRef } from 'react'
import { useNavigate, useParams } from 'react-router'
import { useWindowSize } from 'react-use'
import { getDefaultStore } from 'jotai'
import toast from 'react-hot-toast'
import { defaultTo, isFinite } from 'es-toolkit/compat'
import { isNil, isNotNil, isPlainObject, isString } from 'es-toolkit/predicate'
import { useExPubSettings } from '@guohub8080/expub-suitekit'
import { ExPubNavbarSlot } from '@guohub8080/expub-suitekit/layout'
import { useExPubSvgClock } from '@guohub8080/expub-tool/protocol-hook'
import type { T_StaticHtmlBody } from '@guohub8080/expub-tool/static-html'
import { Sheet, SheetContent, SheetDescription, SheetTitle } from '@shadcn/components/ui/sheet.tsx'
import routerPaths from '@dev/router/paths'
import { ImgPopSim } from '@apps/ArticleViewer/components/ImgPopSim'
import {
  ARTICLE_VIEWER_LAYOUT,
  previewWidthAtom,
  svgClockRef,
  useArticleViewerStore,
} from '@apps/ArticleViewer/store/useArticleViewerStore'
import {
  appendChildNode,
  createPresetNode,
  duplicateNodeById,
  removeNodeById,
  staticHtmlBodyToDraftNodes,
  updateNodeById,
  type T_DraftTreeNode,
} from './model/nodeTree'
import { DEFAULT_LOCAL_GROUP_ID, useLocalDraftGroups } from './store/localGroupStore'
import {
  WECHAT_LOCAL_DRAFT_LAYOUT,
  useWechatLocalDraftStore,
} from './store/useLocalDraftStore'
import { LocalDraftNavbarActions } from './NavbarActions'
import LocalDraftSideList from './components/LocalDraftSideList'
import LocalDraftPreview from './components/LocalDraftPreview'
import LocalDraftActionPanel from './components/LocalDraftActionPanel'

const UNI_MARGIN = 15
const CONTAINER_MAX_WIDTH = { 1: '800px', 2: '1200px', 3: '1440px' } as const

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
    leftMode,
    panelTab,
    isVisualSelect,
    sectionCollapsed,
    selectedNodeId,
    isMobileShowList,
    isMobileShowInspector,
    setIsShowList,
    setIsShowInspector,
    setLeftMode,
    setPanelTab,
    setIsVisualSelect,
    toggleDraftSection,
    setSelectedNodeId,
    setMobileList,
    setMobileInspector,
    createDraft,
    updateDraft,
    updateDraftNodes,
    removeDraft,
  } = useWechatLocalDraftStore()

  const {
    previewMaxWidth,
    setPreviewMaxAvailableWidth,
    setPreviewWidth,
    isSvgMouseBridge,
    previewContentRef,
  } = useArticleViewerStore()

  // 当前本地分组：优先匹配路由里的 groupId，否则回落默认分组 / 首分组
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

  // 动态同步预览区最大可用宽度（与 ArticleViewer 100% 同源）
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

  // 页面级 SVG 时钟引擎 + 桌面鼠标→触摸桥（与 ArticleViewer 同源）
  const bridgePressRef = useRef<{ target: Element; x: number; y: number } | null>(null)
  const svgClock = useExPubSvgClock({ getRoot: () => previewContentRef.current })
  svgClockRef.current = svgClock

  useEffect(() => {
    if (!isSvgMouseBridge) return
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
  }, [isSvgMouseBridge, previewContentRef])

  // 切换草稿条目时清空选中节点并回顶
  const lastActiveIdRef = useRef<string | null>(null)
  useEffect(() => {
    const nextId = isNotNil(activeItem) ? activeItem.id : ''
    if (lastActiveIdRef.current === nextId) return
    const isFirstMount = isNil(lastActiveIdRef.current)
    lastActiveIdRef.current = nextId
    setSelectedNodeId(null)
    if (!isFirstMount) window.scrollTo({ top: 0 })
  }, [activeItem, setSelectedNodeId])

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

  const handleSelectNode = (nodeId: string | null) => {
    setSelectedNodeId(nodeId)
    if (isNotNil(nodeId)) setPanelTab('node')
  }

  const handleCreateBlank = () => {
    const created = createDraft({ groupId: currentGroup.id })
    navigate(`/${routerPaths.wechatLocalDraft}/${currentGroup.id}/${created.id}`)
    setLeftMode('outline')
    setPanelTab('node')
    setMobileList(false)
    toast.success('已新建空白本地草稿')
  }

  const handleCreateSample = () => {
    const created = createDraft({ groupId: currentGroup.id, isStarterSample: true })
    navigate(`/${routerPaths.wechatLocalDraft}/${currentGroup.id}/${created.id}`)
    setLeftMode('outline')
    setPanelTab('node')
    const firstNodeId = created.nodes[0]?.id
    if (isNotNil(firstNodeId)) setSelectedNodeId(firstNodeId)
    setMobileList(false)
    toast.success('已新建 Flex 排版示例，可直接在左侧拖拽节点或在右侧调样式')
  }

  const handleImportHtmlFile = ({ fileName, html }: { fileName: string; html: string }) => {
    const stem = fileName.replace(/\.(html|htm)$/i, '').trim()
    const created = createDraft({
      groupId: currentGroup.id,
      title: stem !== '' ? stem : '导入的静态 HTML',
      html,
    })
    navigate(`/${routerPaths.wechatLocalDraft}/${currentGroup.id}/${created.id}`)
    setLeftMode('outline')
    setPanelTab('node')
    setMobileList(false)
    toast.success(`已导入「${created.title}」并解析为可编辑节点树`)
  }

  const handleImportJsonFile = ({ fileName, jsonText }: { fileName: string; jsonText: string }) => {
    try {
      const parsed: unknown = JSON.parse(jsonText)
      if (!isPlainObject(parsed)) {
        toast.error('JSON 根节点必须是对象')
        return
      }
      const rawTitle = isString(parsed['title']) && parsed['title'].trim() !== ''
        ? parsed['title'].trim()
        : fileName.replace(/\.json$/i, '').trim()
      const rawSubtitle = isString(parsed['subtitle']) ? parsed['subtitle'] : void 0
      const rawAuthor = isString(parsed['author']) ? parsed['author'] : void 0
      const rawJsx = parsed['jsx']
      const nodes: T_DraftTreeNode[] = Array.isArray(rawJsx)
        ? staticHtmlBodyToDraftNodes(rawJsx as T_StaticHtmlBody)
        : []
      const created = createDraft({
        groupId: currentGroup.id,
        title: rawTitle !== '' ? rawTitle : '导入的文章 JSON',
        subtitle: rawSubtitle,
        author: rawAuthor,
        nodes,
      })
      navigate(`/${routerPaths.wechatLocalDraft}/${currentGroup.id}/${created.id}`)
      setLeftMode('outline')
      setPanelTab('node')
      setMobileList(false)
      toast.success(`已导入文章 JSON「${created.title}」`)
    } catch {
      toast.error('解析 JSON 文件失败，请检查文件格式')
    }
  }

  const handleChangeActiveNodes = (updater: (prev: T_DraftTreeNode[]) => T_DraftTreeNode[]) => {
    if (isNil(activeItem)) return
    updateDraftNodes(activeItem.id, updater)
  }

  const handleInsertQuickFlex = () => {
    if (isNil(activeItem)) return
    const created = createPresetNode('section-flex-center')
    updateDraftNodes(activeItem.id, (prev) => appendChildNode(prev, selectedNodeId, created))
    setSelectedNodeId(created.id)
    setLeftMode('outline')
    setPanelTab('node')
  }

  const handleUpdateSelectedNode = (updater: (node: T_DraftTreeNode) => T_DraftTreeNode) => {
    if (isNil(activeItem) || isNil(selectedNodeId)) return
    updateDraftNodes(activeItem.id, (prev) => updateNodeById(prev, selectedNodeId, updater))
  }

  const handleAddChildSection = () => {
    if (isNil(activeItem) || isNil(selectedNodeId)) return
    const child = createPresetNode('section')
    updateDraftNodes(activeItem.id, (prev) => appendChildNode(prev, selectedNodeId, child))
    setSelectedNodeId(child.id)
  }

  const handleDuplicateSelectedNode = () => {
    if (isNil(activeItem) || isNil(selectedNodeId)) return
    let nextId: string | undefined = void 0
    updateDraftNodes(activeItem.id, (prev) => {
      const res = duplicateNodeById(prev, selectedNodeId)
      nextId = res.clonedId
      return res.next
    })
    if (isNotNil(nextId)) setSelectedNodeId(nextId)
  }

  const handleDeleteSelectedNode = () => {
    if (isNil(activeItem) || isNil(selectedNodeId)) return
    updateDraftNodes(activeItem.id, (prev) => removeNodeById(prev, selectedNodeId).next)
    setSelectedNodeId(null)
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
    leftMode,
    selectedNodeId,
    onChangeLeftMode: setLeftMode,
    onSelectGroup: selectGroup,
    onSelectDraft: selectDraft,
    onSelectNode: handleSelectNode,
    onCreateBlank: handleCreateBlank,
    onCreateSample: handleCreateSample,
    onImportHtmlFile: handleImportHtmlFile,
    onImportJsonFile: handleImportJsonFile,
    onChangeActiveNodes: handleChangeActiveNodes,
  }

  const actionPanelProps = {
    item: activeItem,
    groups,
    panelTab,
    sectionCollapsed,
    selectedNodeId,
    isVisualSelect,
    onChangeTab: setPanelTab,
    onToggleDraftSection: toggleDraftSection,
    onChangeVisualSelect: setIsVisualSelect,
    onUpdateDraft: (
      id: string,
      patch: Parameters<typeof updateDraft>[1],
    ) => {
      updateDraft(id, patch)
      // 若用户在右侧把草稿移动到了别的本地分组，顺手切地址跟过去
      if (isNotNil(patch.groupId) && patch.groupId !== currentGroup.id) {
        navigate(`/${routerPaths.wechatLocalDraft}/${patch.groupId}/${id}`, { replace: true })
      }
    },
    onUpdateSelectedNode: handleUpdateSelectedNode,
    onAddChildSection: handleAddChildSection,
    onDuplicateSelectedNode: handleDuplicateSelectedNode,
    onDeleteSelectedNode: handleDeleteSelectedNode,
    onOpenOutline: () => setLeftMode('outline'),
    onInsertQuickFlex: handleInsertQuickFlex,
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

      {/* 页面级图片弹出模拟（与原 ArticleViewer 100% 同源） */}
      <ImgPopSim />

      {/* 左侧抽屉 */}
      <Sheet open={isMobileShowList} onOpenChange={handleLeftDrawer}>
        <SheetContent
          side="left"
          className="p-0"
          hideClose={true}
          style={{ width: `${WECHAT_LOCAL_DRAFT_LAYOUT.LIST_WIDTH}px` }}
        >
          <SheetTitle className="sr-only">本地草稿与节点大纲</SheetTitle>
          <SheetDescription className="sr-only">切换本地分组、草稿条目与拖拽节点大纲</SheetDescription>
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
          <SheetTitle className="sr-only">节点属性与草稿操作</SheetTitle>
          <SheetDescription className="sr-only">调整节点样式、草稿封面与画布预览配置</SheetDescription>
          <LocalDraftActionPanel
            {...actionPanelProps}
            onCloseDrawer={() => setMobileInspector(false)}
            isInDrawer
          />
        </SheetContent>
      </Sheet>

      {/* 三栏主容器：与原 ArticleViewer 完全一致的间距与对齐 */}
      <div
        className="relative flex w-full"
        style={{
          maxWidth: CONTAINER_MAX_WIDTH[visibleColumns as 1 | 2 | 3],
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
            maxWidth: `${previewMaxWidth}px`,
            minWidth: 0,
          }}
        >
          <LocalDraftPreview
            item={activeItem}
            selectedNodeId={selectedNodeId}
            isVisualSelect={isVisualSelect}
            onSelectNode={handleSelectNode}
            onCreateBlank={handleCreateBlank}
            onCreateSample={handleCreateSample}
            onInsertQuickSection={handleInsertQuickFlex}
          />
        </main>

        {isShowRightColumn && (
          <aside
            className="flex-shrink-0 sticky flex flex-col"
            style={{
              width: `${WECHAT_LOCAL_DRAFT_LAYOUT.INSPECTOR_WIDTH}px`,
              maxHeight: `calc(100vh - ${navigationHeight}px)`,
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
