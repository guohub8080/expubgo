import { ExBookGoSidebar } from '@guohub8080/expub-suitekit/navigator'
import {
  useCallback,
  useEffect,
  useLayoutEffect,
  useRef,
} from 'react'
import { Outlet, useLocation, useNavigate } from 'react-router'
import { useWindowSize } from 'react-use'
import {
  ExBookGoLayout,
  ExBookGoWideTocFrame,
} from '@guohub8080/expub-suitekit/exbookgo'
import type { ExBookGoLoader } from '@guohub8080/expub-suitekit/exbookgo'
import { resolveExPubLayout } from '@guohub8080/expub-suitekit/layout'
import { ExBookGoMobileTocPanel } from '@guohub8080/expub-suitekit/navigator'
import useGlobalSettings, {
  globalSettingsStore,
} from '@dev/store/useGlobalSettings'
import { EXPUBGO_LAYOUT_PRESET } from './layout.ts'

function joinBookPath(basePrefix: string, routePath: string): string {
  return `${basePrefix.replace(/\/+$/, '')}/${routePath.replace(/^\/+/, '')}`
}

function ExBookGoMobileSide(props: {
  loader: ExBookGoLoader
  activeRoutePath: string
}) {
  const { loader, activeRoutePath } = props
  const { isBookTocShow, setIsBookTocShow, bookSideWidth } =
    useGlobalSettings()
  const location = useLocation()
  const navigate = useNavigate()
  const basePrefix = `/${loader.config.slug}`

  // 点击菜单项后收起抽屉；只依赖 pathname，避免 setState 引用变化导致
  // 每次渲染都把刚打开的抽屉关回去。
  useEffect(() => {
    setIsBookTocShow(false)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [location.pathname])

  const handleNavigate = (routePath: string) => {
    setIsBookTocShow(false)
    navigate(joinBookPath(basePrefix, routePath))
  }

  return (
    <ExBookGoMobileTocPanel
      open={isBookTocShow}
      onOpenChange={setIsBookTocShow}
      width={bookSideWidth}
     
    >
      <ExBookGoSidebar
        loader={loader}
        activeRoutePath={activeRoutePath}
        onNavigate={handleNavigate}
        variant="sidebar"
        paddingBlock={0}
      />
    </ExBookGoMobileTocPanel>
  )
}

export function ExBookGoPage(props: { loader: ExBookGoLoader }) {
  const { loader } = props
  const location = useLocation()
  const navigate = useNavigate()
  const {
    isBookTocShow,
    setIsBookTocShow,
    bookSideWidth,
    bookContentWidth,
    bookContentPadding,
    bookUniMargin,
    navigationHeight,
  } = useGlobalSettings()
  const layout = resolveExPubLayout({
    navigationHeight,
    exbookgo: {
      contentWidth: bookContentWidth,
      focusContentWidth: EXPUBGO_LAYOUT_PRESET.exbookgo.focusContentWidth,
      sideWidth: bookSideWidth,
      margin: bookUniMargin,
      padding: bookContentPadding,
      mobileBreakpoint: EXPUBGO_LAYOUT_PRESET.exbookgo.mobileBreakpoint,
    },
  })
  const { width: windowWidth } = useWindowSize()
  const isMobile = windowWidth < layout.exbookgo.mobileBreakpoint

  // navbar 仍靠这个全局标记决定是否显示目录按钮；suite 布局本身不碰站点状态。
  useLayoutEffect(() => {
    globalSettingsStore.getState().setIsBookPage(true)
    window.scrollTo(0, 0)
    return () => globalSettingsStore.getState().setIsBookPage(false)
  }, [loader])

  // 与旧 BookLayout 一致：只在真正跨断点时自动开关，初始挂载保留用户偏好。
  const previousMobileRef = useRef(isMobile)
  useEffect(() => {
    if (previousMobileRef.current === isMobile) return

    previousMobileRef.current = isMobile
    setIsBookTocShow(!isMobile)
  }, [isMobile, setIsBookTocShow])

  const basePrefix = `/${loader.config.slug}`
  const activeRoutePath = location.pathname.startsWith(`${basePrefix}/`)
    ? location.pathname.slice(basePrefix.length + 1).replace(/\/+$/, '')
    : ''

  const handleNavigate = useCallback(
    (routePath: string) => {
      navigate(joinBookPath(basePrefix, routePath))
    },
    [basePrefix, navigate],
  )

  return (
    <ExBookGoLayout
      tocVisible={isBookTocShow}
      contentWidth={layout.exbookgo.contentWidth}
      focusContentWidth={layout.exbookgo.focusContentWidth}
      sideWidth={layout.exbookgo.sideWidth}
      margin={layout.exbookgo.margin}
      mobileBreakpoint={layout.exbookgo.mobileBreakpoint}
      wideToc={
        <ExBookGoWideTocFrame navigationHeight={layout.navigationHeight}>
          <ExBookGoSidebar
            loader={loader}
            activeRoutePath={activeRoutePath}
            onNavigate={handleNavigate}
            paddingBlock={layout.exbookgo.margin}
          />
        </ExBookGoWideTocFrame>
      }
      mobileToc={
        <ExBookGoMobileSide
          loader={loader}
          activeRoutePath={activeRoutePath}
        />
      }
    >
      <Outlet />
    </ExBookGoLayout>
  )
}
