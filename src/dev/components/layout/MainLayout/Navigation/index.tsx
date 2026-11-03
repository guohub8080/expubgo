import { setExPubNavbarPanelOpen, useExPubNavbarPanel } from '@guohub8080/expub-suitekit/layout'
import { useExPubSuiteKitConfig } from '@guohub8080/expub-suitekit'
import { useExPubRouteMeta } from '@guohub8080/expub-suitekit/layout'
import { useState, useEffect, useRef } from "react"
import { useNavigate, useLocation } from "react-router"
import { useWindowScroll } from "@uidotdev/usehooks"
import { useWindowSize } from "react-use"
import { IoLogoGithub } from "react-icons/io5"
import { ExPubIconBox } from "@guohub8080/expub-suitekit/iconbox"
import { ExPubNavPanel } from "@guohub8080/expub-suitekit/layout"
import logoUrl from "@assets/svgs/logoSvg/favicon.svg"
import PureText from "@assets/svgs/logoSvg/PureText.tsx"
import NavigationPanel from "./NavigationPanel.tsx"
import { cn } from "@shadcn/lib/utils.ts"
import { findExPubNavItemByPath } from "@dev/navigation/expubNavConfig.tsx"

export default function Navigation() {
  const navigate = useNavigate()
  const location = useLocation()

  const { values: { navbar: navbarSettings } } = useExPubSuiteKitConfig()
  const { isNavCapsule, navbarSlots } = useExPubRouteMeta()
  const navigationHeight = navbarSettings.height
  // 收起：保持挂载、高度收到 0（transition-all 做动画），与路由 meta 的不渲染是两回事
  const isNavbarHidden = navbarSettings.isHidden
  const { open: isNavigationPanelOpen, toggle: toggleNavigationPanel } = useExPubNavbarPanel()
  const setIsNavigationPanelOpen = setExPubNavbarPanelOpen

  const [{ y: scrollY }] = useWindowScroll()

  // 宽度检测：≥640 走居中 modal（宽屏浮层），<640 走 Sheet（侧边抽屉）
  const { width: winWidth } = useWindowSize()
  const isWideScreen = winWidth >= 640

  // 断点切换时强制关闭面板，避免 modal/Sheet 争夺同一个 open 状态
  useEffect(() => {
    setIsNavigationPanelOpen(false)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [isWideScreen])

  // 计算icon大小（导航栏高度的45%）
  const iconSize = navigationHeight * 0.45

  // 根据滚动位置判断是否显示模糊效果
  const isScrolled = scrollY > 0

  // 判断是否是 home 页面
  const isHomePage = location.pathname === '/home' || location.pathname === '/home/' || location.pathname === '/'

  // 判断是否是 view 页面

  // 页面标题/图标来自 navbar 自己的 expubNavConfig，不再读取 Home cards。
  const currentNavItem = findExPubNavItemByPath(location.pathname)
  const pageTitle = (() => {
    if (isHomePage) return ''

    if (currentNavItem?.title) return currentNavItem.title

    // 未配置的路径：从最后一段推断一个标题
    const pathParts = location.pathname.split('/').filter(Boolean)
    if (pathParts.length === 0) return ''

    const lastPart = pathParts[pathParts.length - 1]
    return lastPart
      .split('-')
      .map((word) => word.charAt(0).toUpperCase() + word.slice(1))
      .join(' ')
  })()

  // —— 胶囊/ modal 两阶段时序编排 ——
  // 打开：胶囊先极速淡出（75ms），90ms 时 modal 才弹出；关闭：modal 完全淡完（300ms），330ms 时胶囊才回来
  // 两者任何时刻不并存，滚动条消失引起的基准跳变完全发生在胶囊不可见期间
  const [pillHidden, setPillHidden] = useState(false)
  const openTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null)

  // 宽屏打开序列：先藏胶囊，再开 modal（由胶囊 onClick 调用）
  const openNavModal = () => {
    if (isNavigationPanelOpen) return
    setPillHidden(true)
    if (openTimerRef.current) clearTimeout(openTimerRef.current)
    openTimerRef.current = setTimeout(() => {
      openTimerRef.current = null
      setIsNavigationPanelOpen(true)
    }, 90)
  }

  // modal 关闭后（任何路径：ESC/遮罩/导航/断点），330ms 时胶囊复原
  useEffect(() => {
    if (isNavigationPanelOpen) return
    const t = setTimeout(() => setPillHidden(false), 330)
    return () => clearTimeout(t)
  }, [isNavigationPanelOpen])

  // 卸载清理 pending 打开
  useEffect(() => () => {
    if (openTimerRef.current) clearTimeout(openTimerRef.current)
  }, [])

  // 收起导航栏时关掉导航面板：别让 modal 悬在收没的导航上
  useEffect(() => {
    if (isNavbarHidden) setIsNavigationPanelOpen(false)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [isNavbarHidden])

  // 宽屏：打开等待期内按 ESC 取消打开并复原胶囊。
  // 面板已打开后的 ESC/遮罩/body 锁滚动由 ExPubNavPanel 统一处理。
  useEffect(() => {
    if (!isWideScreen) return
    const onKey = (e: KeyboardEvent) => {
      if (e.key !== 'Escape' || !openTimerRef.current) return
      clearTimeout(openTimerRef.current)
      openTimerRef.current = null
      setPillHidden(false)
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [isWideScreen])

  return (
    <header
      className={`sticky top-0 z-50 flex w-full flex-shrink-0 items-center justify-center transition-all duration-300 relative ${isScrolled
          ? 'border-b border-border/30 backdrop-blur-[8px] bg-background/60 shadow-sm'
          : 'border-b border-transparent backdrop-blur-none bg-transparent shadow-none'
        }`}
      style={{
        height: isNavbarHidden ? 0 : `${navigationHeight}px`,
        // 收起期间内容随高度裁切；边线归零避免高度 0 时残留 1px；面板走 portal 不受裁切
        overflow: 'hidden',
        ...(isNavbarHidden ? { borderBottomWidth: 0, pointerEvents: 'none' as const } : {}),
      }}
      inert={isNavbarHidden || undefined}
    >
      <div className="mx-auto flex h-full w-full max-w-[1400px] items-center min-[1800px]:max-w-[1536px]">
        <div className="flex w-full items-center px-4 max-lg:gap-4 sm:px-6 lg:px-8">
          {/* 左侧品牌区（路由可覆盖 navbarSlots.brand，未声明用站点默认） */}
          {navbarSlots.brand ?? (
          <div className="flex-shrink-0">
            <a href={import.meta.env.BASE_URL} onClick={(e) => { e.preventDefault(); navigate('/home/'); }}>
              <div className={cn(
                "flex items-center gap-4 hover:scale-105 transition-all duration-300 cursor-pointer",
                isHomePage && !isScrolled && "opacity-0 pointer-events-none hover:scale-100 cursor-default"
              )}>
                <img
                  src={logoUrl}
                  alt="Logo"
                  className="drop-shadow-[0_0_8px_rgba(59,130,246,0.3)] hover:drop-shadow-[0_0_12px_rgba(59,130,246,0.5)] transition-all duration-300"
                  style={{
                    width: `${iconSize}px`,
                    height: `${iconSize}px`
                  }}
                />
                <div className="h-[22px] w-auto -ml-2.5 transition-all duration-300 max-[550px]:hidden flex items-start pt-[5px]">
                  <PureText />
                </div>
              </div>
            </a>
          </div>
          )}

          {/* 中间区域 - 页面标题或空白 */}
          <div className="flex-1"></div>

          {/* 中间居中的页面标题按钮 - absolute 于 sticky header（跟随文档流内容区居中，配合锁滚动的 padding 补偿实现零跳变） */}
          {isNavCapsule && pageTitle && (
            <div
              className="absolute left-1/2 -translate-x-1/2 top-0 flex items-center justify-center pointer-events-none"
              style={{ zIndex: 50, height: `${navigationHeight}px` }}
            >
              {/* 标题按钮（宽屏触发居中 modal，窄屏触发 Sheet）+ 对应面板 */}
              {isWideScreen ? (
                <>
                  <div
                    role="button"
                    tabIndex={0}
                    aria-expanded={isNavigationPanelOpen}
                    className={cn(
                      "text-sm font-medium text-foreground hover:text-foreground transition-all duration-200",
                      "px-4 py-2 rounded-full hover:bg-accent",
                      "cursor-pointer outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2",
                      "relative z-[50] flex items-center justify-center gap-2 pointer-events-auto",
                      "hover:shadow-[inset_0_0_0_1.5px_rgb(148_163_184/0.3)]",
                      // 两阶段时序：modal 打开期间胶囊保持隐藏（pillHidden 由编排控制，先于 modal 隐藏、后于 modal 复原）
                      pillHidden && "opacity-0 scale-95 pointer-events-none duration-75"
                    )}
                    onClick={openNavModal}
                    onKeyDown={(e) => {
                      if (e.key === 'Enter' || e.key === ' ') {
                        e.preventDefault();
                        openNavModal();
                      }
                    }}
                  >
                    {currentNavItem?.icon ? (
                      <ExPubIconBox size={16} color={currentNavItem.color}>
                        {currentNavItem.icon}
                      </ExPubIconBox>
                    ) : null}
                    <div className="h-5 flex items-center justify-center">{pageTitle}</div>
                  </div>
                </>
              ) : (
                <>
                  {/* 窄屏标题按钮（触发 Sheet）*/}
                  <div
                    role="button"
                    tabIndex={0}
                    className={cn(
                      "text-sm font-medium text-foreground hover:text-foreground transition-all duration-200",
                      "px-4 py-2 rounded-full hover:bg-accent",
                      "cursor-pointer outline-none",
                      "relative z-[50] flex items-center justify-center gap-2 pointer-events-auto",
                      "hover:shadow-[inset_0_0_0_1.5px_rgb(148_163_184/0.3)]",
                      isNavigationPanelOpen && "bg-accent text-foreground shadow-[inset_0_0_0_1.5px_rgb(148_163_184/0.3)]"
                    )}
                    onClick={() => setIsNavigationPanelOpen(!isNavigationPanelOpen)}
                    onKeyDown={(e) => {
                      if (e.key === 'Enter' || e.key === ' ') {
                        e.preventDefault()
                        setIsNavigationPanelOpen(!isNavigationPanelOpen)
                      }
                    }}
                  >
                    {currentNavItem?.icon ? (
                      <ExPubIconBox size={16} color={currentNavItem.color}>
                        {currentNavItem.icon}
                      </ExPubIconBox>
                    ) : null}
                    <div className="h-5 flex items-center justify-center">{pageTitle}</div>
                  </div>
                </>
              )}
            </div>
          )}

          {/* 右侧操作区 */}
          <div className="flex items-center gap-2 lg:gap-4">
            {/* Pub 页面侧边栏控制按钮 */}
            {/* 路由声明的 navbar 注入（viewer 列表/面板钮、书页目录钮） */}
            {navbarSlots.actions}

            {/* 设置按钮 */}
            <a
              href="/settings"
              onClick={(e) => { e.preventDefault(); navigate('/settings'); }}
              className="size-6 flex items-center justify-center hover:opacity-80 hover:scale-110 transition-all duration-300"
            >
              <svg fill="none" stroke="currentColor" viewBox="0 0 24 24" className="size-5" strokeWidth={2.5}>
                <path strokeLinecap="round" strokeLinejoin="round" d="M10.325 4.317c.426-1.756 2.924-1.756 3.35 0a1.724 1.724 0 002.573 1.066c1.543-.94 3.31.826 2.37 2.37a1.724 1.724 0 001.065 2.572c1.756.426 1.756 2.924 0 3.35a1.724 1.724 0 00-1.066 2.573c.94 1.543-.826 3.31-2.37 2.37a1.724 1.724 0 00-2.572 1.065c-.426 1.756-2.924 1.756-3.35 0a1.724 1.724 0 00-2.573-1.066c-1.543.94-3.31-.826-2.37-2.37a1.724 1.724 0 00-1.065-2.572c-1.756-.426-1.756-2.924 0-3.35a1.724 1.724 0 001.066-2.573c-.94-1.543.826-3.31 2.37-2.37.996.608 2.296.07 2.572-1.065z" />
                <path strokeLinecap="round" strokeLinejoin="round" d="M15 12a3 3 0 11-6 0 3 3 0 016 0z" />
              </svg>
              <span className="sr-only">Settings</span>
            </a>

            {/* GitHub 按钮 */}
            <a
              href="https://github.com/guohub8080"
              target="_blank"
              rel="noopener noreferrer"
              className="size-6 flex items-center justify-center hover:opacity-80 hover:scale-110 transition-all duration-300 max-lg:hidden"
            >
              <IoLogoGithub className="w-5 h-5 text-foreground" />
              <span className="sr-only">Github</span>
            </a>

            {/* TOC 切换按钮 - 仅在 book 页面显示 */}
          </div>
        </div>
      </div>

      <ExPubNavPanel
        open={isNavigationPanelOpen}
        mode={isWideScreen ? 'modal' : 'sheet'}
        onOpenChange={setIsNavigationPanelOpen}
        title="导航"
        sheetSide="left"
        style={
          isWideScreen
            ? undefined
            : { width: 'min(300px, 85vw)' }
        }
      >
        <NavigationPanel
          onNavigate={() => setIsNavigationPanelOpen(false)}
        />
      </ExPubNavPanel>
    </header>
  )
}
