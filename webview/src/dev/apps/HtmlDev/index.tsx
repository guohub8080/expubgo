/** @jsxImportSource react */
/**
 * 微信高级开发主页面（/html-dev/:serverId?/:entryId?）。
 *
 * - 三栏布局、顶栏按钮（ViewNavbarActions）、右栏操作面板（ActionPanel，含封面裁剪、XRay 透视模式、
 *   SVG 冻结时钟与触摸桥、ExPubPlugin 发送——桌面端置灰）100% 复用原 ArticleViewer；
 * - 左栏对齐原 SideList 的头部、BookCard 书架切换弹窗与双封面缩略文章卡片；
 * - 中栏零 iframe 直挂原生 `<article>` 画布，远端 TSX 活组件与宿主共享同一 React 与 `xrayStore`。
 */
import { useEffect, useMemo, useRef, useState } from 'react'
import { useNavigate, useParams, useSearchParams } from 'react-router'
import { getDefaultStore } from 'jotai'
import toast from 'react-hot-toast'
import { defaultTo } from 'es-toolkit/compat'
import { isNil, isNotNil } from 'es-toolkit/predicate'
import { useExPubSettings } from '@guohub8080/expub-suitekit'
import { ExPubNavbarSlot } from '@guohub8080/expub-suitekit/layout'
import { normalizeDevServerBaseUrl } from '@guohub8080/expub-tool/protocol'
import { useExPubSvgClock } from '@guohub8080/expub-tool/protocol-hook'
import { Sheet, SheetContent, SheetDescription, SheetTitle } from '@shadcn/components/ui/sheet.tsx'
import routerPaths from '@dev/router/paths'
import ActionPanel, { type I_ActionPanelArticleOverride } from '@apps/ArticleViewer/components/ActionPanel'
import { ImgPopSim } from '@apps/ArticleViewer/components/ImgPopSim'
import { ViewNavbarActions } from '@apps/ArticleViewer/NavbarActions'
import {
  ARTICLE_VIEWER_LAYOUT,
  previewWidthAtom,
  svgClockRef,
  useArticleViewerStore,
} from '@apps/ArticleViewer/store/useArticleViewerStore'
import {
  fetchDevServerEntries,
  fetchDevServerInfo,
  requestDevServerTicket,
  subscribeDevServerEvents,
} from './services/htmlDevClient'
import {
  useHtmlDevStore,
  type I_HtmlDevEndpoint,
} from './store/useHtmlDevStore'
import EndpointDialog from './components/EndpointDialog'
import HtmlDevSideList from './components/HtmlDevSideList'
import HtmlDevCanvasPreview from './components/HtmlDevCanvasPreview'

const VIEWER_UNI_MARGIN = 15
const CONTAINER_MAX_WIDTH = { 1: '800px', 2: '1200px', 3: '1440px' } as const
const MAIN_COLUMN_MAX_WIDTH = 770
const RECONNECT_DELAYS_MS = [1000, 2000, 5000] as const

export default function HtmlDev() {
  const navigationHeight = useExPubSettings().values.navbar.height
  const { serverId: serverIdParam, entryId: entryIdParam } = useParams()
  const [searchParams, setSearchParams] = useSearchParams()
  const navigate = useNavigate()
  const mainContainerRef = useRef<HTMLDivElement>(null)
  const bridgePressRef = useRef<{ target: Element; x: number; y: number } | null>(null)

  const [isShouldUseLeftDrawer, setIsShouldUseLeftDrawer] = useState(false)
  const [isShouldUseRightDrawer, setIsShouldUseRightDrawer] = useState(false)

  const {
    isShowSideList,
    isShowActionPanel,
    setSideList,
    setActionPanel,
    isMobileShowSideList,
    isMobileShowActionPanel,
    setMobileSideList,
    setMobileActionPanel,
    isSvgMouseBridge,
    previewContentRef,
    setPreviewMaxAvailableWidth,
    setPreviewWidth,
  } = useArticleViewerStore()

  const svgClock = useExPubSvgClock({ getRoot: () => previewContentRef.current })
  svgClockRef.current = svgClock

  const {
    endpoints,
    activeEndpointId,
    connectionStatus,
    connectionError,
    serverInfo,
    groups,
    entries,
    ticket,
    buildState,
    liveMeta,
    hotUpdateNonce,
    reconnectNonce,
    setActiveEndpointId,
    setConnectionStatus,
    setConnectionError,
    setServerInfo,
    setGroups,
    setEntries,
    setTicket,
    setBuildState,
    setLiveMeta,
    triggerHotUpdate,
    triggerReconnect,
    upsertEndpoint,
    removeEndpoint,
    resetSessionState,
  } = useHtmlDevStore()

  const [isEndpointDialogOpen, setIsEndpointDialogOpen] = useState(false)
  const [editingEndpoint, setEditingEndpoint] = useState<I_HtmlDevEndpoint | null>(null)

  // 支持 URL 查询参数 ?server=http://127.0.0.1:4321 快捷连入
  const serverQueryHandledRef = useRef<string | null>(null)
  useEffect(() => {
    const rawServer = searchParams.get('server')
    if (isNil(rawServer) || rawServer.trim() === '') return
    const normalized = normalizeDevServerBaseUrl(rawServer)
    if (normalized === '' || serverQueryHandledRef.current === normalized) return
    serverQueryHandledRef.current = normalized
    const rawToken = searchParams.get('token')
    const saved = upsertEndpoint({
      name: normalized.replace(/^https?:\/\//, ''),
      baseUrl: normalized,
      token: isNotNil(rawToken) && rawToken.trim() !== '' ? rawToken.trim() : void 0,
    })
    setActiveEndpointId(saved.id)
    setSearchParams({}, { replace: true })
    navigate(`/${routerPaths.htmlDev}/${saved.id}`, { replace: true })
  }, [searchParams, setSearchParams, upsertEndpoint, setActiveEndpointId, navigate])

  const activeEndpoint = useMemo<I_HtmlDevEndpoint | null>(() => {
    if (isNotNil(serverIdParam)) {
      const byRoute = endpoints.find((item) => item.id === serverIdParam)
      if (isNotNil(byRoute)) return byRoute
    }
    if (isNotNil(activeEndpointId)) {
      const byStore = endpoints.find((item) => item.id === activeEndpointId)
      if (isNotNil(byStore)) return byStore
    }
    return defaultTo(endpoints[0], null)
  }, [endpoints, serverIdParam, activeEndpointId])

  const activeEntry = useMemo(() => {
    if (entries.length === 0) return null
    if (isNotNil(entryIdParam)) {
      const matched = entries.find((item) => item.id === entryIdParam)
      if (isNotNil(matched)) return matched
    }
    return entries[0]
  }, [entries, entryIdParam])

  const activeEntryKey = isNotNil(activeEntry) ? `${defaultTo(activeEndpoint?.id, '')}::${activeEntry.id}` : ''
  useEffect(() => {
    setLiveMeta(null)
  }, [activeEntryKey, setLiveMeta])

  // 组装传给原版 ActionPanel 的当前文章元数据与封面（带 activeEntryKey 隔离不同开发服的同名条目）
  const actionArticle = useMemo<I_ActionPanelArticleOverride | null>(() => {
    if (isNil(activeEntry)) return null
    return {
      id: activeEntry.id,
      scopeKey: activeEntryKey,
      title: defaultTo(liveMeta?.title, activeEntry.title),
      subtitle: defaultTo(liveMeta?.subtitle, activeEntry.subtitle),
      cover: defaultTo(liveMeta?.cover, activeEntry.cover),
    }
  }, [activeEntry, activeEntryKey, liveMeta])

  // 页面级鼠标→手机触摸合成桥（与原版 ArticleViewer 完全一致，含桌面 WKWebView 无 TouchEvent 兜底）
  useEffect(() => {
    if (!isSvgMouseBridge) return
    const dispatchSyntheticTouch = (props: {
      type: 'touchstart' | 'touchend'
      target: Element
      x: number
      y: number
    }) => {
      let ev: Event
      try {
        const touch = new Touch({
          identifier: 1,
          target: props.target as EventTarget,
          clientX: props.x,
          clientY: props.y,
        })
        ev = new TouchEvent(props.type, {
          bubbles: true,
          cancelable: true,
          composed: true,
          touches: [touch],
          targetTouches: [touch],
          changedTouches: [touch],
        })
      } catch {
        try {
          ev = new TouchEvent(props.type, { bubbles: true, cancelable: true, composed: true })
        } catch {
          ev = new Event(props.type, { bubbles: true, cancelable: true, composed: true })
        }
      }
      props.target.dispatchEvent(ev)
    }

    const onDown = (e: MouseEvent) => {
      if (e.button !== 0) return
      bridgePressRef.current = null
      if ((e as MouseEvent & { sourceCapabilities?: { firesTouchEvents?: boolean } }).sourceCapabilities?.firesTouchEvents) {
        return
      }
      const target = e.target instanceof Element ? e.target : null
      if (isNil(target) || previewContentRef.current?.contains(target) !== true) return
      bridgePressRef.current = { target, x: e.clientX, y: e.clientY }
      dispatchSyntheticTouch({ type: 'touchstart', target, x: e.clientX, y: e.clientY })
    }

    const onUp = (e: MouseEvent) => {
      if (e.button !== 0) return
      const press = bridgePressRef.current
      bridgePressRef.current = null
      if (isNil(press)) return
      dispatchSyntheticTouch({ type: 'touchend', target: press.target, x: press.x, y: press.y })
    }

    document.addEventListener('mousedown', onDown)
    document.addEventListener('mouseup', onUp)
    return () => {
      document.removeEventListener('mousedown', onDown)
      document.removeEventListener('mouseup', onUp)
    }
  }, [isSvgMouseBridge, previewContentRef])

  // 核心连接状态机：握手 info → 兑换 ticket → 拉 entries → 订阅 SSE
  useEffect(() => {
    if (isNil(activeEndpoint)) {
      resetSessionState()
      return
    }

    let isDisposed = false
    let closeSse: (() => void) | null = null
    let retryTimer: ReturnType<typeof setTimeout> | null = null
    let retryAttempt = 0
    const { baseUrl, token } = activeEndpoint

    const clearRuntime = () => {
      if (isNotNil(closeSse)) {
        closeSse()
        closeSse = null
      }
      if (isNotNil(retryTimer)) {
        clearTimeout(retryTimer)
        retryTimer = null
      }
    }

    const connect = async (isRetry: boolean) => {
      clearRuntime()
      if (isDisposed) return
      setConnectionStatus(isRetry ? 'reconnecting' : 'connecting')
      setConnectionError(null)

      const infoRes = await fetchDevServerInfo({ baseUrl })
      if (isDisposed) return
      if (!infoRes.isOk || isNil(infoRes.value)) {
        setConnectionStatus('error')
        setConnectionError(defaultTo(infoRes.error, null))
        return
      }
      setServerInfo(infoRes.value)

      let nextTicket: string | undefined
      if (infoRes.value.capabilities.authRequired || isNotNil(token)) {
        const ticketRes = await requestDevServerTicket({ baseUrl, token })
        if (isDisposed) return
        if (!ticketRes.isOk || isNil(ticketRes.value)) {
          setConnectionStatus('error')
          setConnectionError(defaultTo(ticketRes.error, null))
          return
        }
        nextTicket = ticketRes.value.ticket
        setTicket(nextTicket)
      } else {
        setTicket(null)
      }

      const loadEntries = async () => {
        const entriesRes = await fetchDevServerEntries({ baseUrl, token, ticket: nextTicket })
        if (isDisposed) return false
        if (!entriesRes.isOk || isNil(entriesRes.value)) {
          setConnectionStatus('error')
          setConnectionError(defaultTo(entriesRes.error, null))
          return false
        }
        setGroups(entriesRes.value.groups)
        setEntries(entriesRes.value.entries)
        return true
      }

      const isEntriesOk = await loadEntries()
      if (!isEntriesOk || isDisposed) return

      retryAttempt = 0
      setConnectionStatus('connected')
      setBuildState({ status: 'idle' })

      if (infoRes.value.capabilities.sse === false) return

      let isSseEverOpened = false
      closeSse = subscribeDevServerEvents({
        baseUrl,
        ticket: nextTicket,
        onOpen: () => {
          if (isDisposed) return
          isSseEverOpened = true
          retryAttempt = 0
          setConnectionStatus('connected')
        },
        onEvent: (event) => {
          if (isDisposed) return
          if (event.event === 'entries-changed') {
            void loadEntries()
            triggerHotUpdate()
          } else if (event.event === 'build-status') {
            setBuildState({
              status: event.data.status,
              entryId: event.data.entryId,
              error: event.data.error,
            })
          }
        },
        onError: () => {
          if (isDisposed) return
          clearRuntime()
          if (!isSseEverOpened) return
          setConnectionStatus('reconnecting')
          const delay = RECONNECT_DELAYS_MS[Math.min(retryAttempt, RECONNECT_DELAYS_MS.length - 1)]
          retryAttempt += 1
          retryTimer = setTimeout(() => {
            void connect(true)
          }, delay)
        },
      })
    }

    void connect(false)
    return () => {
      isDisposed = true
      clearRuntime()
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps -- 端点或重连计数变化时重建会话
  }, [activeEndpoint?.id, activeEndpoint?.baseUrl, activeEndpoint?.token, reconnectNonce])

  // 与原版 ArticleViewer 完全一致的窗口自适应断点与预览区最大可用宽度测量
  useEffect(() => {
    let lastBreakpoint: 'narrow' | 'medium' | 'wide' | null = null

    const handleResize = () => {
      const width = window.innerWidth
      setIsShouldUseLeftDrawer(width < ARTICLE_VIEWER_LAYOUT.LEFT_DRAWER_BREAKPOINT)
      setIsShouldUseRightDrawer(width < ARTICLE_VIEWER_LAYOUT.RIGHT_DRAWER_BREAKPOINT)

      const currentBreakpoint: 'narrow' | 'medium' | 'wide' =
        width >= ARTICLE_VIEWER_LAYOUT.LEFT_DRAWER_BREAKPOINT
          ? 'wide'
          : width >= ARTICLE_VIEWER_LAYOUT.RIGHT_DRAWER_BREAKPOINT
            ? 'medium'
            : 'narrow'

      if (lastBreakpoint !== currentBreakpoint) {
        if (currentBreakpoint === 'wide') {
          setSideList(true)
          setActionPanel(true)
        } else if (currentBreakpoint === 'medium') {
          setSideList(false)
          setActionPanel(true)
        } else {
          setSideList(false)
          setActionPanel(false)
        }
        lastBreakpoint = currentBreakpoint
      }

      if (isNotNil(mainContainerRef.current) && mainContainerRef.current.offsetWidth > 0) {
        const availableWidth = mainContainerRef.current.offsetWidth
        const maxAllowedWidth = Math.min(ARTICLE_VIEWER_LAYOUT.PREVIEW_MAX_WIDTH, availableWidth)
        setPreviewMaxAvailableWidth(maxAllowedWidth)

        const currentWidth = getDefaultStore().get(previewWidthAtom)
        if (currentWidth > maxAllowedWidth || currentWidth < ARTICLE_VIEWER_LAYOUT.PREVIEW_MIN_WIDTH) {
          setPreviewWidth(maxAllowedWidth)
        }
      }
    }

    handleResize()
    window.addEventListener('resize', handleResize)
    const resizeObserver = new ResizeObserver(() => handleResize())
    if (isNotNil(mainContainerRef.current)) {
      resizeObserver.observe(mainContainerRef.current)
    }

    return () => {
      window.removeEventListener('resize', handleResize)
      resizeObserver.disconnect()
    }
  }, [setSideList, setActionPanel, setPreviewMaxAvailableWidth, setPreviewWidth])

  const handleSelectEndpoint = (endpointId: string) => {
    setActiveEndpointId(endpointId)
    navigate(`/${routerPaths.htmlDev}/${endpointId}`)
  }

  const handleSelectEntry = (entryId: string) => {
    if (isNil(activeEndpoint)) return
    navigate(`/${routerPaths.htmlDev}/${activeEndpoint.id}/${encodeURIComponent(entryId)}`)
    setMobileSideList(false)
  }

  const handleSaveEndpoint = (input: { id?: string; name: string; baseUrl: string; token?: string }) => {
    const saved = upsertEndpoint(input)
    setActiveEndpointId(saved.id)
    navigate(`/${routerPaths.htmlDev}/${saved.id}`, { replace: true })
    triggerReconnect()
    toast.success(`已保存服务器「${saved.name}」`)
  }

  const handleDeleteEndpoint = (id: string) => {
    removeEndpoint(id)
    navigate(`/${routerPaths.htmlDev}`, { replace: true })
    toast.success('已删除开发服务器端点')
  }

  const isShowLeftColumn = isShowSideList && !isShouldUseLeftDrawer
  const isShowRightColumn = isShowActionPanel && !isShouldUseRightDrawer
  const visibleColumns = [isShowLeftColumn, true, isShowRightColumn].filter(Boolean).length

  const sideListProps = {
    endpoints,
    activeEndpoint,
    connectionStatus,
    connectionError,
    serverInfo,
    groups,
    entries,
    activeEntryId: isNotNil(activeEntry) ? activeEntry.id : null,
    onSelectEndpoint: handleSelectEndpoint,
    onSelectEntry: handleSelectEntry,
    onOpenAddEndpoint: () => {
      setEditingEndpoint(null)
      setIsEndpointDialogOpen(true)
    },
    onOpenEditEndpoint: (ep: I_HtmlDevEndpoint) => {
      setEditingEndpoint(ep)
      setIsEndpointDialogOpen(true)
    },
    onReconnect: triggerReconnect,
  }

  return (
    <div
      className="relative flex w-full justify-center"
      style={{ minHeight: `calc(100vh - ${navigationHeight}px)` }}
    >
      <ExPubNavbarSlot>
        <ViewNavbarActions />
      </ExPubNavbarSlot>

      <ImgPopSim />

      <EndpointDialog
        isOpen={isEndpointDialogOpen}
        editingEndpoint={editingEndpoint}
        onOpenChange={setIsEndpointDialogOpen}
        onSave={handleSaveEndpoint}
        onDelete={handleDeleteEndpoint}
      />

      {/* 左侧抽屉 */}
      <Sheet
        open={isMobileShowSideList}
        onOpenChange={(isOpen) => {
          if (!isOpen) {
            const active = document.activeElement
            if (active instanceof HTMLElement && active.closest('[data-slot="sheet-content"]')) active.blur()
          }
          setMobileSideList(isOpen)
        }}
      >
        <SheetContent
          side="left"
          className="p-0"
          hideClose={true}
          style={{ width: `${ARTICLE_VIEWER_LAYOUT.SIDE_LIST_WIDTH}px` }}
        >
          <SheetTitle className="sr-only">文章列表</SheetTitle>
          <SheetDescription className="sr-only">选择要预览的开发服务器文章</SheetDescription>
          <HtmlDevSideList {...sideListProps} onCloseDrawer={() => setMobileSideList(false)} isInDrawer />
        </SheetContent>
      </Sheet>

      {/* 右侧抽屉（直接复用原版 ActionPanel） */}
      <Sheet
        open={isMobileShowActionPanel}
        onOpenChange={(isOpen) => {
          if (!isOpen) {
            const active = document.activeElement
            if (active instanceof HTMLElement && active.closest('[data-slot="sheet-content"]')) active.blur()
          }
          setMobileActionPanel(isOpen)
        }}
      >
        <SheetContent
          side="right"
          className="p-0"
          hideClose={true}
          style={{ width: `${ARTICLE_VIEWER_LAYOUT.ACTION_PANEL_WIDTH}px` }}
        >
          <SheetTitle className="sr-only">操作面板</SheetTitle>
          <SheetDescription className="sr-only">文章预览配置和导出功能</SheetDescription>
          <ActionPanel
            isExternalArticle
            articleOverride={actionArticle}
            isShowDisabledPluginOnDesktop
          />
        </SheetContent>
      </Sheet>

      {/* 三栏主容器（与原版 ArticleViewer 1:1 对齐） */}
      <div
        className="relative flex w-full"
        style={{
          maxWidth: CONTAINER_MAX_WIDTH[visibleColumns as 1 | 2 | 3],
          justifyContent: 'center',
          gap: VIEWER_UNI_MARGIN,
        }}
      >
        {isShowLeftColumn && (
          <aside
            className="sticky flex-shrink-0"
            style={{
              width: `${ARTICLE_VIEWER_LAYOUT.SIDE_LIST_WIDTH}px`,
              height: `calc(100vh - ${navigationHeight}px)`,
              top: `${navigationHeight}px`,
              zIndex: 40,
              paddingLeft: VIEWER_UNI_MARGIN,
              paddingTop: VIEWER_UNI_MARGIN,
              paddingBottom: VIEWER_UNI_MARGIN,
            }}
          >
            <HtmlDevSideList {...sideListProps} />
          </aside>
        )}

        <main
          ref={mainContainerRef}
          className="flex-1"
          style={{
            maxWidth: `${MAIN_COLUMN_MAX_WIDTH}px`,
            minWidth: 0,
          }}
        >
          <HtmlDevCanvasPreview
            endpoint={activeEndpoint}
            entry={activeEntry}
            ticket={ticket}
            connectionStatus={connectionStatus}
            connectionError={connectionError}
            buildState={buildState}
            hotUpdateNonce={hotUpdateNonce}
            onMetaChange={setLiveMeta}
            onOpenConnectDialog={() => {
              setEditingEndpoint(null)
              setIsEndpointDialogOpen(true)
            }}
            onReconnect={triggerReconnect}
          />
        </main>

        {isShowRightColumn && (
          <aside
            className="sticky flex flex-shrink-0 flex-col"
            style={{
              width: `${ARTICLE_VIEWER_LAYOUT.ACTION_PANEL_WIDTH}px`,
              maxHeight: `calc(100vh - ${navigationHeight}px)`,
              top: `${navigationHeight}px`,
              zIndex: 40,
              paddingTop: VIEWER_UNI_MARGIN,
              paddingBottom: VIEWER_UNI_MARGIN,
              paddingRight: VIEWER_UNI_MARGIN,
            }}
          >
            <ActionPanel
              isExternalArticle
              articleOverride={actionArticle}
              isShowDisabledPluginOnDesktop
            />
          </aside>
        )}
      </div>
    </div>
  )
}
