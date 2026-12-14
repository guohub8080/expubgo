/** @jsxImportSource react */
/**
 * html-dev 高级开发主页面（/html-dev/:serverId?/:entryId?）。
 *
 * 严格遵循 HTML_DEV_SPEC（零 iframe 原生 DOM 直挂架构）：
 * - 与微信不绑定，服务于通用静态 HTML / SVG 活组件开发（微信推文、邮件 EDM、独立页面均适用）；
 * - 单向寻址：由 ExPubGo 记录对方服务器地址（baseUrl）并主动发起握手、拉取条目与载荷、订阅 SSE；
 * - 零 iframe、零 postMessage：远端 HTML 或工厂式 TSX 模块直接挂进宿主自身的 `<article>` 画布，
 *   共享同一 React 与 `xrayStore` 实例，图片弹窗、SVG 时钟、触摸桥、XRay 画布框选与复制出货全部原生直连 DOM。
 */
import { useEffect, useMemo, useRef, useState } from 'react'
import { useNavigate, useParams, useSearchParams } from 'react-router'
import { useWindowSize } from 'react-use'
import { getDefaultStore } from 'jotai'
import toast from 'react-hot-toast'
import { defaultTo, isFinite } from 'es-toolkit/compat'
import { isNil, isNotNil } from 'es-toolkit/predicate'
import { useExPubSettings } from '@guohub8080/expub-suitekit'
import { ExPubNavbarSlot } from '@guohub8080/expub-suitekit/layout'
import { normalizeDevServerBaseUrl } from '@guohub8080/expub-tool/protocol'
import { useExPubSvgClock } from '@guohub8080/expub-tool/protocol-hook'
import { useXrayEntries } from '@guohub8080/expub-tool/xray'
import { Sheet, SheetContent, SheetDescription, SheetTitle } from '@shadcn/components/ui/sheet.tsx'
import routerPaths from '@dev/router/paths'
import { ImgPopSim } from '@apps/ArticleViewer/components/ImgPopSim'
import {
  ARTICLE_VIEWER_LAYOUT,
  previewWidthAtom,
  svgClockRef,
  useArticleViewerStore,
} from '@apps/ArticleViewer/store/useArticleViewerStore'
import { DEFAULT_LOCAL_GROUP_ID } from '@apps/WechatLocalDraft/store/localGroupStore'
import { useWechatLocalDraftStore } from '@apps/WechatLocalDraft/store/useLocalDraftStore'
import {
  fetchDevServerEntries,
  fetchDevServerInfo,
  requestDevServerTicket,
  subscribeDevServerEvents,
} from './services/htmlDevClient'
import {
  HTML_DEV_LAYOUT,
  useHtmlDevStore,
  type I_HtmlDevEndpoint,
} from './store/useHtmlDevStore'
import { HtmlDevNavbarActions } from './NavbarActions'
import EndpointDialog from './components/EndpointDialog'
import HtmlDevSideList from './components/HtmlDevSideList'
import HtmlDevCanvasPreview from './components/HtmlDevCanvasPreview'
import HtmlDevActionPanel from './components/HtmlDevActionPanel'

const UNI_MARGIN = 15
const CONTAINER_MAX_WIDTH = { 1: '800px', 2: '1200px', 3: '1440px' } as const
const MAIN_COLUMN_MAX_WIDTH = 770
const RECONNECT_DELAYS_MS = [1000, 2000, 5000] as const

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

export default function HtmlDev() {
  const navigationHeight = useExPubSettings().values.navbar.height
  const { serverId: serverIdParam, entryId: entryIdParam } = useParams()
  const [searchParams, setSearchParams] = useSearchParams()
  const navigate = useNavigate()
  const { width } = useWindowSize()
  const mainContainerRef = useRef<HTMLDivElement>(null)
  const bridgePressRef = useRef<{ target: Element; x: number; y: number } | null>(null)

  const { createDraft } = useWechatLocalDraftStore()
  const {
    isSvgMouseBridge,
    previewContentRef,
    setPreviewMaxAvailableWidth,
    setPreviewWidth,
  } = useArticleViewerStore()
  const xrayEntries = useXrayEntries()
  const svgClock = useExPubSvgClock({ getRoot: () => previewContentRef.current })
  svgClockRef.current = svgClock

  const {
    endpoints,
    activeEndpointId,
    isShowList,
    isShowInspector,
    panelTab,
    sectionCollapsed,
    connectionStatus,
    connectionError,
    serverInfo,
    groups,
    entries,
    ticket,
    buildState,
    liveMeta,
    refreshNonce,
    hotUpdateNonce,
    reconnectNonce,
    isMobileShowList,
    isMobileShowInspector,
    setActiveEndpointId,
    setIsShowList,
    setIsShowInspector,
    setPanelTab,
    toggleSection,
    setConnectionStatus,
    setConnectionError,
    setServerInfo,
    setGroups,
    setEntries,
    setTicket,
    setBuildState,
    setLiveMeta,
    triggerRefresh,
    triggerHotUpdate,
    triggerReconnect,
    setMobileList,
    setMobileInspector,
    upsertEndpoint,
    removeEndpoint,
    resetSessionState,
  } = useHtmlDevStore()

  const [isEndpointDialogOpen, setIsEndpointDialogOpen] = useState(false)
  const [editingEndpoint, setEditingEndpoint] = useState<I_HtmlDevEndpoint | null>(null)

  // 支持 URL 查询参数 ?server=http://127.0.0.1:5173 快捷连入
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

  // 解析当前活动端点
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

  // 解析当前活动条目
  const activeEntry = useMemo(() => {
    if (entries.length === 0) return null
    if (isNotNil(entryIdParam)) {
      const matched = entries.find((item) => item.id === entryIdParam)
      if (isNotNil(matched)) return matched
    }
    return entries[0]
  }, [entries, entryIdParam])

  // 切换条目时清理上条目的临时元数据，避免串数据
  const activeEntryKey = isNotNil(activeEntry) ? `${defaultTo(activeEndpoint?.id, '')}::${activeEntry.id}` : ''
  useEffect(() => {
    setLiveMeta(null)
  }, [activeEntryKey, setLiveMeta])

  // 页面级鼠标→手机触摸合成桥（直连原生 previewContentRef DOM，含桌面 WKWebView 无 TouchEvent 兜底）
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

  // 核心连接状态机：握手 info → 兑换 ticket → 拉 entries → 订阅 SSE（断线指数退避重连）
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
      if (!infoRes.isOk) {
        setConnectionStatus('error')
        setConnectionError(infoRes.error)
        return
      }
      setServerInfo(infoRes.value)

      let nextTicket: string | undefined
      if (infoRes.value.capabilities.authRequired || isNotNil(token)) {
        const ticketRes = await requestDevServerTicket({ baseUrl, token })
        if (isDisposed) return
        if (!ticketRes.isOk) {
          setConnectionStatus('error')
          setConnectionError(ticketRes.error)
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
        if (!entriesRes.isOk) {
          setConnectionStatus('error')
          setConnectionError(entriesRes.error)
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

      // SSE 为可选增强：服务端声明 sse: false 时直接跳过；若自建最小服务未实现 /__expub__/events，
      // 首次建连失败则静默停用 SSE、保持 connected（仅在曾经连上后断线时才触发指数退避重连）。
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
    // eslint-disable-next-line react-hooks/exhaustive-deps -- 端点地址/Token 或手动重连计数变化时重建会话
  }, [activeEndpoint?.id, activeEndpoint?.baseUrl, activeEndpoint?.token, reconnectNonce])

  // 断点自适应三栏开关
  const lastBreakpointRef = useRef<T_Breakpoint | null>(null)
  useEffect(() => {
    if (!isFinite(width)) return
    const breakpoint: T_Breakpoint =
      width >= HTML_DEV_LAYOUT.LEFT_DRAWER_BREAKPOINT
        ? 'wide'
        : width >= HTML_DEV_LAYOUT.RIGHT_DRAWER_BREAKPOINT
          ? 'medium'
          : 'narrow'
    if (lastBreakpointRef.current === breakpoint) return
    lastBreakpointRef.current = breakpoint
    setIsShowList(breakpoint === 'wide')
    setIsShowInspector(breakpoint !== 'narrow')
  }, [width, setIsShowList, setIsShowInspector])

  // 动态同步预览区最大可用宽度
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

  const handleSelectEndpoint = (endpointId: string) => {
    setActiveEndpointId(endpointId)
    navigate(`/${routerPaths.htmlDev}/${endpointId}`)
  }

  const handleSelectEntry = (entryId: string) => {
    if (isNil(activeEndpoint)) return
    navigate(`/${routerPaths.htmlDev}/${activeEndpoint.id}/${encodeURIComponent(entryId)}`)
    setMobileList(false)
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

  const handleSaveToLocalDraft = ({
    title,
    subtitle,
    html,
  }: {
    title: string
    subtitle?: string
    html: string
  }) => {
    const created = createDraft({
      groupId: DEFAULT_LOCAL_GROUP_ID,
      title,
      subtitle,
      html,
    })
    toast.success(`已转存「${created.title}」到本地草稿箱`)
  }

  const isShouldUseLeftDrawer = width < HTML_DEV_LAYOUT.LEFT_DRAWER_BREAKPOINT
  const isShouldUseRightDrawer = width < HTML_DEV_LAYOUT.RIGHT_DRAWER_BREAKPOINT
  const isShowLeftColumn = isShowList && !isShouldUseLeftDrawer
  const isShowRightColumn = isShowInspector && !isShouldUseRightDrawer
  const visibleColumns = [isShowLeftColumn, true, isShowRightColumn].filter(Boolean).length
  const handleLeftDrawer = createDrawerCloseHandler(setMobileList)
  const handleRightDrawer = createDrawerCloseHandler(setMobileInspector)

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

  const actionPanelProps = {
    endpoint: activeEndpoint,
    serverInfo,
    ticket,
    entry: activeEntry,
    liveMeta,
    xrayEntries,
    panelTab,
    sectionCollapsed,
    onChangeTab: setPanelTab,
    onToggleSection: toggleSection,
    onRefreshPreview: triggerRefresh,
    onSaveToLocalDraft: handleSaveToLocalDraft,
  }

  return (
    <div
      className="relative flex w-full justify-center"
      style={{ minHeight: `calc(100vh - ${navigationHeight}px)` }}
    >
      <ExPubNavbarSlot>
        <HtmlDevNavbarActions />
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
      <Sheet open={isMobileShowList} onOpenChange={handleLeftDrawer}>
        <SheetContent
          side="left"
          className="p-0"
          hideClose={true}
          style={{ width: `${HTML_DEV_LAYOUT.LIST_WIDTH}px` }}
        >
          <SheetTitle className="sr-only">开发服务器与条目列表</SheetTitle>
          <SheetDescription className="sr-only">管理目标开发服务器端点与切换开发条目</SheetDescription>
          <HtmlDevSideList {...sideListProps} onCloseDrawer={() => setMobileList(false)} isInDrawer />
        </SheetContent>
      </Sheet>

      {/* 右侧抽屉 */}
      <Sheet open={isMobileShowInspector} onOpenChange={handleRightDrawer}>
        <SheetContent
          side="right"
          className="p-0"
          hideClose={true}
          style={{ width: `${HTML_DEV_LAYOUT.INSPECTOR_WIDTH}px` }}
        >
          <SheetTitle className="sr-only">预览设置与 XRay 面板</SheetTitle>
          <SheetDescription className="sr-only">调节画布、交互仿真、XRay 数据通道与出货操作</SheetDescription>
          <HtmlDevActionPanel {...actionPanelProps} onCloseDrawer={() => setMobileInspector(false)} isInDrawer />
        </SheetContent>
      </Sheet>

      {/* 三栏主容器 */}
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
            className="sticky flex-shrink-0"
            style={{
              width: `${HTML_DEV_LAYOUT.LIST_WIDTH}px`,
              height: `calc(100vh - ${navigationHeight}px)`,
              top: `${navigationHeight}px`,
              zIndex: 40,
              paddingLeft: UNI_MARGIN,
              paddingTop: UNI_MARGIN,
              paddingBottom: UNI_MARGIN,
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
            panelTab={panelTab}
            refreshNonce={refreshNonce}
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
              width: `${HTML_DEV_LAYOUT.INSPECTOR_WIDTH}px`,
              maxHeight: `calc(100vh - ${navigationHeight}px)`,
              top: `${navigationHeight}px`,
              zIndex: 40,
              paddingTop: UNI_MARGIN,
              paddingBottom: UNI_MARGIN,
              paddingRight: UNI_MARGIN,
            }}
          >
            <HtmlDevActionPanel {...actionPanelProps} />
          </aside>
        )}
      </div>
    </div>
  )
}
