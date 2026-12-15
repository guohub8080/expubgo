/** @jsxImportSource react */
/**
 * 微信高级开发 / 订阅源主页面（/html-dev/:serverId?/:entryId?）。
 *
 * 严格对接纯 HTTP/HTTPS `__expub__` 静态兼容协议（零长连接、零自定义请求头）：
 * 1. 连入/刷新时 GET `/__expub__/info.json` → 拉第 1 页 `/__expub__/wechat/pages/1.json`；
 * 2. 左栏滚到底或首屏未铺满时按需翻页（`pages/2.json`…），按 `article.id` 自动去重；
 * 3. 点开搜索框时按需懒加载一次极瘦 `/__expub__/wechat/search.json` 全量秒搜；
 * 4. 选中文章或直链进入时 O(1) 直取 `/__expub__/wechat/articles/<articleId>.json` 零 iframe 直挂 `<article>`；
 * 5. 三栏布局、顶栏按钮与右栏操作面板 100% 复用原版 ArticleViewer。
 */
import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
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
  fetchDevServerInfo,
  fetchDevServerWechatPage,
  fetchDevServerWechatSearch,
} from './services/htmlDevClient'
import {
  mergeUniqueArticles,
  useHtmlDevStore,
  type I_HtmlDevEndpoint,
} from './store/useHtmlDevStore'
import EndpointDialog from './components/EndpointDialog'
import HtmlDevSideList from './components/HtmlDevSideList'
import HtmlDevCanvasPreview from './components/HtmlDevCanvasPreview'

const VIEWER_UNI_MARGIN = 15
const CONTAINER_MAX_WIDTH = { 1: '800px', 2: '1200px', 3: '1440px' } as const
const MAIN_COLUMN_MAX_WIDTH = 770

export default function HtmlDev() {
  const navigationHeight = useExPubSettings().values.navbar.height
  const { serverId: serverIdParam, entryId: articleIdParam } = useParams()
  const [searchParams, setSearchParams] = useSearchParams()
  const navigate = useNavigate()
  const mainContainerRef = useRef<HTMLDivElement>(null)
  const bridgePressRef = useRef<{ target: Element; x: number; y: number } | null>(null)
  const sessionTokenRef = useRef(0)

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
    articles,
    loadedPageCount,
    isLoadingMorePages,
    searchIndex,
    isLoadingSearchIndex,
    isSearchIndexUnavailable,
    liveMeta,
    reconnectNonce,
    setActiveEndpointId,
    setConnectionStatus,
    setConnectionError,
    setServerInfo,
    setArticles,
    setLoadedPageCount,
    setIsLoadingMorePages,
    setSearchIndex,
    setIsLoadingSearchIndex,
    setIsSearchIndexUnavailable,
    setLiveMeta,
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
    const saved = upsertEndpoint({
      name: normalized,
      baseUrl: normalized,
    })
    setActiveEndpointId(saved.id)
    const nextParams = new URLSearchParams(searchParams)
    nextParams.delete('server')
    setSearchParams(nextParams, { replace: true })
    navigate(`/${routerPaths.htmlDev}/${saved.id}`, { replace: true })
    // eslint-disable-next-line react-hooks/exhaustive-deps -- 仅响应 URL 查询参数 ?server 快捷连入
  }, [searchParams])

  const activeEndpoint = useMemo(() => {
    if (endpoints.length === 0) return null
    if (isNotNil(serverIdParam)) {
      const byParam = endpoints.find((ep) => ep.id === serverIdParam)
      if (isNotNil(byParam)) return byParam
    }
    if (isNotNil(activeEndpointId)) {
      const byActive = endpoints.find((ep) => ep.id === activeEndpointId)
      if (isNotNil(byActive)) return byActive
    }
    return endpoints[0]
  }, [endpoints, serverIdParam, activeEndpointId])

  // 当前文章 ID：优先认 URL 参数（支持 O(1) 直链未翻到的远端分页），否则默认第 1 页首篇
  const activeArticleId = useMemo(() => {
    if (isNotNil(articleIdParam) && articleIdParam.trim() !== '') return articleIdParam
    if (articles.length > 0) return articles[0].id
    return null
  }, [articleIdParam, articles])

  const activeArticleMeta = useMemo(() => {
    if (isNil(activeArticleId)) return null
    const fromPages = articles.find((item) => item.id === activeArticleId)
    if (isNotNil(fromPages)) return fromPages
    const fromSearch = searchIndex?.find((item) => item.id === activeArticleId)
    return isNotNil(fromSearch) ? fromSearch : null
  }, [activeArticleId, articles, searchIndex])

  const activeArticleKey = isNotNil(activeArticleId) ? `${defaultTo(activeEndpoint?.id, '')}::${activeArticleId}` : ''
  useEffect(() => {
    setLiveMeta(null)
  }, [activeArticleKey, setLiveMeta])

  // 组装传给原版 ActionPanel 的当前文章元数据与封面（带 scopeKey 隔离跨源同名文章）
  const actionArticle = useMemo<I_ActionPanelArticleOverride | null>(() => {
    if (isNil(activeArticleId)) return null
    const metaCover =
      isNotNil(activeArticleMeta) && 'cover' in activeArticleMeta ? activeArticleMeta.cover : void 0
    return {
      id: activeArticleId,
      scopeKey: activeArticleKey,
      title: defaultTo(liveMeta?.title, defaultTo(activeArticleMeta?.title, activeArticleId)),
      subtitle: defaultTo(liveMeta?.subtitle, activeArticleMeta?.subtitle),
      cover: defaultTo(liveMeta?.cover, metaCover),
    }
  }, [activeArticleId, activeArticleKey, activeArticleMeta, liveMeta])

  // 页面级鼠标→手机触摸合成桥（与原版 ArticleViewer 完全一致，含桌面 WKWebView 兜底）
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

  // 纯 HTTP/HTTPS 连接流程：GET info.json → 若有页则 GET wechat/pages/1.json
  useEffect(() => {
    if (isNil(activeEndpoint)) {
      resetSessionState()
      return
    }

    sessionTokenRef.current += 1
    const mySession = sessionTokenRef.current
    const { baseUrl } = activeEndpoint

    const loadInitial = async () => {
      setConnectionStatus('connecting')
      setConnectionError(null)
      setSearchIndex(null)
      setIsLoadingSearchIndex(false)
      setIsSearchIndexUnavailable(false)
      setIsLoadingMorePages(false)

      const infoRes = await fetchDevServerInfo({ baseUrl })
      if (sessionTokenRef.current !== mySession) return
      if (!infoRes.isOk || isNil(infoRes.value)) {
        setConnectionStatus('error')
        setConnectionError(defaultTo(infoRes.error, '连接失败'))
        setServerInfo(null)
        setArticles([])
        setLoadedPageCount(0)
        return
      }

      const info = infoRes.value
      setServerInfo(info)

      if (info.wechat.totalPages === 0) {
        setArticles([])
        setLoadedPageCount(0)
        setConnectionStatus('connected')
        return
      }

      const page1Res = await fetchDevServerWechatPage({ baseUrl, page: 1 })
      if (sessionTokenRef.current !== mySession) return
      if (!page1Res.isOk || isNil(page1Res.value)) {
        setConnectionStatus('error')
        setConnectionError(defaultTo(page1Res.error, '拉取第 1 页文章列表失败'))
        setArticles([])
        setLoadedPageCount(0)
        return
      }

      setArticles(page1Res.value.articles)
      setLoadedPageCount(1)
      setConnectionStatus('connected')
    }

    void loadInitial()
    // eslint-disable-next-line react-hooks/exhaustive-deps -- 切换源或点击刷新时重新拉取 info.json 与第 1 页
  }, [activeEndpoint?.id, activeEndpoint?.baseUrl, reconnectNonce])

  // 翻取下一页（按 article.id 自动去重，兼容翻页期间远端新增文章引起的页边界位移）
  const handleLoadNextPage = useCallback(() => {
    if (isNil(activeEndpoint) || isNil(serverInfo) || isLoadingMorePages) return
    const nextPage = loadedPageCount + 1
    if (nextPage > serverInfo.wechat.totalPages) return

    const mySession = sessionTokenRef.current
    setIsLoadingMorePages(true)
    void fetchDevServerWechatPage({ baseUrl: activeEndpoint.baseUrl, page: nextPage }).then((res) => {
      if (sessionTokenRef.current !== mySession) return
      setIsLoadingMorePages(false)
      if (!res.isOk || isNil(res.value)) {
        toast.error(defaultTo(res.error, `加载第 ${nextPage} 页失败`))
        return
      }
      const incoming = res.value.articles
      setArticles((prev) => mergeUniqueArticles({ existing: prev, incoming }))
      setLoadedPageCount(nextPage)
    })
  }, [
    activeEndpoint,
    serverInfo,
    isLoadingMorePages,
    loadedPageCount,
    setIsLoadingMorePages,
    setArticles,
    setLoadedPageCount,
  ])

  // 点开搜索框时按需懒加载一次全量极瘦 search.json
  const handleRequestSearchIndex = useCallback(() => {
    if (isNil(activeEndpoint) || isNil(serverInfo?.wechat.searchIndex)) return
    if (isNotNil(searchIndex) || isLoadingSearchIndex || isSearchIndexUnavailable) return

    const mySession = sessionTokenRef.current
    setIsLoadingSearchIndex(true)
    void fetchDevServerWechatSearch({
      baseUrl: activeEndpoint.baseUrl,
      searchIndexPath: serverInfo.wechat.searchIndex,
    }).then((res) => {
      if (sessionTokenRef.current !== mySession) return
      setIsLoadingSearchIndex(false)
      if (!res.isOk || isNil(res.value)) {
        setIsSearchIndexUnavailable(true)
        return
      }
      setSearchIndex(res.value.articles)
    })
  }, [
    activeEndpoint,
    serverInfo?.wechat.searchIndex,
    searchIndex,
    isLoadingSearchIndex,
    isSearchIndexUnavailable,
    setIsLoadingSearchIndex,
    setIsSearchIndexUnavailable,
    setSearchIndex,
  ])

  // 窗口自适应断点与预览区最大可用宽度测量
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
    }

    handleResize()
    window.addEventListener('resize', handleResize)
    return () => window.removeEventListener('resize', handleResize)
  }, [setSideList, setActionPanel])

  useEffect(() => {
    const updateMaxWidth = () => {
      if (isNil(mainContainerRef.current)) return
      const containerWidth = mainContainerRef.current.clientWidth
      const available = Math.min(
        Math.max(containerWidth - VIEWER_UNI_MARGIN * 2, ARTICLE_VIEWER_LAYOUT.PREVIEW_MIN_WIDTH),
        ARTICLE_VIEWER_LAYOUT.PREVIEW_MAX_WIDTH,
      )
      setPreviewMaxAvailableWidth(available)
      const currentPreviewWidth = getDefaultStore().get(previewWidthAtom)
      if (currentPreviewWidth > available) {
        setPreviewWidth(available)
      }
    }
    updateMaxWidth()
    const observer = new ResizeObserver(updateMaxWidth)
    if (isNotNil(mainContainerRef.current)) observer.observe(mainContainerRef.current)
    return () => observer.disconnect()
  }, [isShowSideList, isShowActionPanel, isShouldUseLeftDrawer, isShouldUseRightDrawer, setPreviewMaxAvailableWidth, setPreviewWidth])

  const handleSelectEndpoint = (endpointId: string) => {
    setActiveEndpointId(endpointId)
    navigate(`/${routerPaths.htmlDev}/${endpointId}`, { replace: true })
  }

  const handleSelectArticle = (articleId: string) => {
    if (isNil(activeEndpoint)) return
    navigate(`/${routerPaths.htmlDev}/${activeEndpoint.id}/${encodeURIComponent(articleId)}`)
    setMobileSideList(false)
  }

  const handleSaveEndpoint = (input: { id?: string; name: string; baseUrl: string }) => {
    const saved = upsertEndpoint(input)
    setActiveEndpointId(saved.id)
    navigate(`/${routerPaths.htmlDev}/${saved.id}`, { replace: true })
    triggerReconnect()
    toast.success(`已保存来源「${saved.name}」`)
  }

  const handleDeleteEndpoint = (id: string) => {
    removeEndpoint(id)
    navigate(`/${routerPaths.htmlDev}`, { replace: true })
    toast.success('已删除来源端点')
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
    articles,
    loadedPageCount,
    isLoadingMorePages,
    searchIndex,
    isLoadingSearchIndex,
    isSearchIndexUnavailable,
    activeArticleId,
    onSelectEndpoint: handleSelectEndpoint,
    onSelectArticle: handleSelectArticle,
    onLoadNextPage: handleLoadNextPage,
    onRequestSearchIndex: handleRequestSearchIndex,
    onOpenAddEndpoint: () => {
      setEditingEndpoint(null)
      setIsEndpointDialogOpen(true)
    },
    onOpenEditEndpoint: (ep: I_HtmlDevEndpoint) => {
      setEditingEndpoint(ep)
      setIsEndpointDialogOpen(true)
    },
    onRefreshSource: triggerReconnect,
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
          showCloseButton={false}
          className="w-[300px] p-0 sm:w-[320px]"
          style={{
            top: `${navigationHeight}px`,
            height: `calc(100dvh - ${navigationHeight}px)`,
          }}
        >
          <SheetTitle className="sr-only">文章列表</SheetTitle>
          <SheetDescription className="sr-only">当前开发服或订阅源的文章分页目录</SheetDescription>
          <HtmlDevSideList
            {...sideListProps}
            isInDrawer
            onCloseDrawer={() => setMobileSideList(false)}
          />
        </SheetContent>
      </Sheet>

      {/* 右侧抽屉 */}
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
          showCloseButton={false}
          className="w-[320px] p-0 sm:w-[340px]"
          style={{
            top: `${navigationHeight}px`,
            height: `calc(100dvh - ${navigationHeight}px)`,
          }}
        >
          <SheetTitle className="sr-only">操作面板</SheetTitle>
          <SheetDescription className="sr-only">画布预览配置、封面、SVG、XRay 与插件发送</SheetDescription>
          <div className="h-full overflow-y-auto">
            <ActionPanel
              isExternalArticle
              articleOverride={actionArticle}
              isShowDisabledPluginOnDesktop
            />
          </div>
        </SheetContent>
      </Sheet>

      {/* 三栏主容器 */}
      <div
        className="flex w-full items-start justify-center"
        style={{
          maxWidth: CONTAINER_MAX_WIDTH[visibleColumns as 1 | 2 | 3],
          transition: 'max-width 0.3s ease',
        }}
      >
        {isShowLeftColumn && (
          <aside
            className="flex-shrink-0"
            style={{
              width: `${ARTICLE_VIEWER_LAYOUT.SIDE_LIST_WIDTH}px`,
              marginLeft: `${VIEWER_UNI_MARGIN}px`,
            }}
          >
            <div
              className="fixed overflow-hidden"
              style={{
                width: `${ARTICLE_VIEWER_LAYOUT.SIDE_LIST_WIDTH}px`,
                top: `${navigationHeight + VIEWER_UNI_MARGIN}px`,
                height: `calc(100vh - ${navigationHeight + VIEWER_UNI_MARGIN * 2}px)`,
              }}
            >
              <HtmlDevSideList {...sideListProps} />
            </div>
          </aside>
        )}

        <main
          ref={mainContainerRef}
          className="min-w-0 flex-1 overflow-x-clip px-2 md:px-4"
          style={{
            maxWidth: `${MAIN_COLUMN_MAX_WIDTH}px`,
            minHeight: `calc(100vh - ${navigationHeight}px)`,
          }}
        >
          <HtmlDevCanvasPreview
            endpoint={activeEndpoint}
            articleId={activeArticleId}
            articleTitle={defaultTo(activeArticleMeta?.title, defaultTo(activeArticleId, ''))}
            connectionStatus={connectionStatus}
            connectionError={connectionError}
            reconnectNonce={reconnectNonce}
            onMetaChange={setLiveMeta}
            onOpenConnectDialog={() => {
              setEditingEndpoint(null)
              setIsEndpointDialogOpen(true)
            }}
            onRefreshSource={triggerReconnect}
          />
        </main>

        {isShowRightColumn && (
          <aside
            className="flex-shrink-0"
            style={{
              width: `${ARTICLE_VIEWER_LAYOUT.ACTION_PANEL_WIDTH}px`,
              marginRight: `${VIEWER_UNI_MARGIN}px`,
            }}
          >
            <div
              className="fixed flex flex-col"
              style={{
                width: `${ARTICLE_VIEWER_LAYOUT.ACTION_PANEL_WIDTH}px`,
                top: `${navigationHeight + VIEWER_UNI_MARGIN}px`,
                maxHeight: `calc(100vh - ${navigationHeight + VIEWER_UNI_MARGIN * 2}px)`,
              }}
            >
              <ActionPanel
                isExternalArticle
                articleOverride={actionArticle}
                isShowDisabledPluginOnDesktop
              />
            </div>
          </aside>
        )}
      </div>
    </div>
  )
}
