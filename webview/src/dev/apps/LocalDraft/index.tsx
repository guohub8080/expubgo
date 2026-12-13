/**
 * 本地草稿箱 —— 纯本地按条目管理的静态 HTML 草稿工作台。
 *
 * 与「微信云端草稿箱」的区别：不绑公众号远程接口、不区分单图文/多图文推送，
 * 每一条就是一个独立的静态 HTML，实时落盘本机，离线与浏览器环境均可直接使用。
 * 布局沿用文章预览页与微信云端草稿箱的三栏响应式框架：左条目列表 + 中静态预览 + 右源码编辑栏。
 */
import { useEffect, useRef } from 'react'
import { useNavigate, useParams } from 'react-router'
import { useWindowSize } from 'react-use'
import toast from 'react-hot-toast'
import { isFinite } from 'es-toolkit/compat'
import { isNil, isNotNil } from 'es-toolkit/predicate'
import { useExPubSettings } from '@guohub8080/expub-suitekit'
import { ExPubNavbarSlot } from '@guohub8080/expub-suitekit/layout'
import { Sheet, SheetContent, SheetDescription, SheetTitle } from '@shadcn/components/ui/sheet.tsx'
import routerPaths from '@dev/router/paths'
import { LOCAL_DRAFT_LAYOUT, useLocalDraftStore } from './store/useLocalDraftStore'
import { LocalDraftNavbarActions } from './NavbarActions'
import LocalDraftList from './components/LocalDraftList'
import LocalDraftPreview from './components/LocalDraftPreview'
import LocalDraftInspector from './components/LocalDraftInspector'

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

export default function LocalDraft() {
  const navigationHeight = useExPubSettings().values.navbar.height
  const { draftId } = useParams()
  const navigate = useNavigate()
  const { width } = useWindowSize()
  const {
    items,
    isShowList,
    isShowInspector,
    isMobileShowList,
    isMobileShowInspector,
    setIsShowList,
    setIsShowInspector,
    setMobileList,
    setMobileInspector,
    createDraft,
    updateDraft,
    removeDraft,
  } = useLocalDraftStore()

  // 当前选中的条目：优先匹配地址里的 draftId，缺省回落最新一条
  const activeItem = isNotNil(draftId)
    ? items.find((item) => item.id === draftId)
    : [...items].sort((a, b) => b.updatedAt - a.updatedAt)[0]

  // 断点跨越时自动调整三栏开关，平时不覆盖用户手动切换
  const lastBreakpointRef = useRef<T_Breakpoint | null>(null)
  useEffect(() => {
    if (!isFinite(width)) return
    const breakpoint: T_Breakpoint =
      width >= LOCAL_DRAFT_LAYOUT.LEFT_DRAWER_BREAKPOINT
        ? 'wide'
        : width >= LOCAL_DRAFT_LAYOUT.RIGHT_DRAWER_BREAKPOINT
          ? 'medium'
          : 'narrow'
    if (lastBreakpointRef.current === breakpoint) return
    lastBreakpointRef.current = breakpoint
    setIsShowList(breakpoint === 'wide')
    setIsShowInspector(breakpoint !== 'narrow')
  }, [width, setIsShowList, setIsShowInspector])

  // 切换条目时回到顶部
  const lastActiveIdRef = useRef<string | null>(null)
  useEffect(() => {
    const nextId = isNotNil(activeItem) ? activeItem.id : ''
    if (lastActiveIdRef.current === nextId) return
    const isFirstMount = isNil(lastActiveIdRef.current)
    lastActiveIdRef.current = nextId
    if (!isFirstMount) window.scrollTo({ top: 0 })
  }, [activeItem])

  const selectItem = (id: string) => {
    navigate(`/${routerPaths.localDraft}/${id}`)
    setMobileList(false)
  }

  const handleCreate = () => {
    const created = createDraft()
    navigate(`/${routerPaths.localDraft}/${created.id}`)
    setMobileList(false)
    toast.success('已新建本地草稿')
  }

  const handleImportHtmlFile = ({ fileName, html }: { fileName: string; html: string }) => {
    const stem = fileName.replace(/\.(html|htm)$/i, '').trim()
    const created = createDraft({ title: stem !== '' ? stem : '导入的静态 HTML', html })
    navigate(`/${routerPaths.localDraft}/${created.id}`)
    setMobileList(false)
    toast.success(`已导入「${created.title}」`)
  }

  const handleRemove = (id: string) => {
    const remaining = items.filter((item) => item.id !== id).sort((a, b) => b.updatedAt - a.updatedAt)
    removeDraft(id)
    if (remaining.length > 0) {
      navigate(`/${routerPaths.localDraft}/${remaining[0].id}`, { replace: true })
    } else {
      navigate(`/${routerPaths.localDraft}`, { replace: true })
    }
    toast.success('已删除本地草稿')
  }

  const isShouldUseLeftDrawer = width < LOCAL_DRAFT_LAYOUT.LEFT_DRAWER_BREAKPOINT
  const isShouldUseRightDrawer = width < LOCAL_DRAFT_LAYOUT.RIGHT_DRAWER_BREAKPOINT
  const isShowLeftColumn = isShowList && !isShouldUseLeftDrawer
  const isShowRightColumn = isShowInspector && !isShouldUseRightDrawer
  const visibleColumns = [isShowLeftColumn, true, isShowRightColumn].filter(Boolean).length
  const handleLeftDrawer = createDrawerCloseHandler(setMobileList)
  const handleRightDrawer = createDrawerCloseHandler(setMobileInspector)

  return (
    <div className="w-full relative flex justify-center" style={{ minHeight: `calc(100vh - ${navigationHeight}px)` }}>
      <ExPubNavbarSlot>
        <LocalDraftNavbarActions />
      </ExPubNavbarSlot>

      <Sheet open={isMobileShowList} onOpenChange={handleLeftDrawer}>
        <SheetContent side="left" className="p-0" hideClose={true} style={{ width: `${LOCAL_DRAFT_LAYOUT.LIST_WIDTH}px` }}>
          <SheetTitle className="sr-only">本地草稿列表</SheetTitle>
          <SheetDescription className="sr-only">按条目管理的本地静态 HTML 草稿</SheetDescription>
          <LocalDraftList
            items={items}
            activeId={activeItem?.id}
            onSelect={selectItem}
            onCreate={handleCreate}
            onImportHtmlFile={handleImportHtmlFile}
            isInDrawer
          />
        </SheetContent>
      </Sheet>

      <Sheet open={isMobileShowInspector} onOpenChange={handleRightDrawer}>
        <SheetContent side="right" className="p-0" hideClose={true} style={{ width: `${LOCAL_DRAFT_LAYOUT.INSPECTOR_WIDTH}px` }}>
          <SheetTitle className="sr-only">本地草稿编辑</SheetTitle>
          <SheetDescription className="sr-only">编辑当前静态 HTML 条目的标题、备注与源码</SheetDescription>
          <LocalDraftInspector
            item={activeItem}
            onUpdate={updateDraft}
            onRemove={handleRemove}
            isInDrawer
          />
        </SheetContent>
      </Sheet>

      <div
        className="flex w-full relative px-[15px]"
        style={{ maxWidth: CONTAINER_MAX_WIDTH[visibleColumns as 1 | 2 | 3], justifyContent: 'center', gap: UNI_MARGIN }}
      >
        {isShowLeftColumn && (
          <aside
            className="flex-shrink-0 sticky"
            style={{
              width: `${LOCAL_DRAFT_LAYOUT.LIST_WIDTH}px`,
              top: `${navigationHeight + UNI_MARGIN}px`,
              height: `calc(100vh - ${navigationHeight + UNI_MARGIN * 2}px)`,
            }}
          >
            <LocalDraftList
              items={items}
              activeId={activeItem?.id}
              onSelect={selectItem}
              onCreate={handleCreate}
              onImportHtmlFile={handleImportHtmlFile}
            />
          </aside>
        )}

        <main
          className="flex-1 min-w-0"
          style={{
            minWidth: `${LOCAL_DRAFT_LAYOUT.PREVIEW_MIN_WIDTH}px`,
            maxWidth: `${LOCAL_DRAFT_LAYOUT.PREVIEW_MAX_WIDTH}px`,
          }}
        >
          <LocalDraftPreview
            item={activeItem}
            isHasAnyItems={items.length > 0}
            onCreate={handleCreate}
          />
        </main>

        {isShowRightColumn && (
          <aside
            className="flex-shrink-0 sticky"
            style={{
              width: `${LOCAL_DRAFT_LAYOUT.INSPECTOR_WIDTH}px`,
              top: `${navigationHeight + UNI_MARGIN}px`,
              height: `calc(100vh - ${navigationHeight + UNI_MARGIN * 2}px)`,
            }}
          >
            <LocalDraftInspector
              item={activeItem}
              onUpdate={updateDraft}
              onRemove={handleRemove}
            />
          </aside>
        )}
      </div>
    </div>
  )
}
