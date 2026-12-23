/** @jsxImportSource react */
/**
 * 站点壳配置：壳机制全在套件 ExPubShell——背景类型与 navbar 高度/收起从 <ExPubProvider>
 * 自取、页面级动作通过 <ExPubNavbarSlot> 声明式注入、两阶段面板时序/断点 modal↔sheet/
 * 收起动画全部框架内置。路由级的显隐声明由站点本地 useRouteChromeMeta() 读出并透传。
 */
import { useEffect } from "react";
import { Outlet, useLocation } from "react-router";
import {
  ExPubNavPanel,
  ExPubShell,
} from "@guohub8080/expub-suitekit/layout";
import PreviewErrorBoundary from "../../ErrorBoundary";
import useGlobalSettings from "../../../store/useGlobalSettings";
import { useRouteChromeMeta } from "@dev/router/routeMeta";
import {
  IS_DESKTOP,
  closeWindowDesktop,
  isDesktopRuntime,
  minimizeWindowDesktop,
  toggleMaximizeWindowDesktop,
} from "@dev/desktop";
import { NavbarActions } from "./navbar/NavbarActions.tsx";
import { NavbarBrand } from "./navbar/NavbarBrand.tsx";
import { NavbarCapsule } from "./navbar/NavbarCapsule.tsx";
import NavigationPanel from "./navbar/NavigationPanel.tsx";

/**
 * 导航栏进入窄屏紧凑形态的视口分界：字标收起只剩图标，中区胶囊并入行内、
 * 紧跟图标左对齐（不再悬在正中）。两件事由套件按这一个值同一次渲染切换。
 * 整个应用最窄按 400 设计。
 */
const NAVBAR_COMPACT_BREAKPOINT = 550;

const MainLayout = () => {
  const location = useLocation();
  const chrome = useRouteChromeMeta();
  const { setLastVisitedUrl } = useGlobalSettings();
  const isInDesktopShell = IS_DESKTOP && isDesktopRuntime();

  // 记录访问路径（排除 settings 页面）
  useEffect(() => {
    const currentPath = location.pathname + location.search + location.hash;
    if (!location.pathname.includes('/settings')) {
      setLastVisitedUrl(currentPath);
    }
  }, [location, setLastVisitedUrl]);

  return (
    <ExPubShell
      isBackgroundVisible={chrome.isBackground}
      isNavbarVisible={chrome.isNavbar}
      navbar={{
        mode: chrome.isNavCapsule ? 'full' : 'minimal',
        headerProps: isInDesktopShell ? { 'data-tauri-drag-region': 'deep' } : void 0,
        brand: (state) => <NavbarBrand {...state} />,
        center: (state) => <NavbarCapsule {...state} />,
        actions: <NavbarActions />,
        windowControls: isInDesktopShell
          ? {
              onMinimize: minimizeWindowDesktop,
              onToggleMaximize: toggleMaximizeWindowDesktop,
              onClose: closeWindowDesktop,
            }
          : false,
        // 内容行两档宽度：≤1647px 视口收 1400，超宽屏放到 1536（原 max-w-[1400px] min-[1800px]:max-w-[1536px] 的平滑等价）。
        // 桌面壳内不限宽：让内容区动作与右侧贴边窗口控制条自然衔接
        contentMaxWidth: isInDesktopShell ? 'none' : 'min(1536px, max(1400px, 85vw))',
        centerInlineBreakpoint: NAVBAR_COMPACT_BREAKPOINT,
        panel: (state) => (
          <ExPubNavPanel
            isOpen={state.isOpen}
            mode={state.mode}
            onOpenChange={state.onOpenChange}
            title="导航"
            sheetSide="left"
            style={state.mode === 'sheet' ? { width: 'min(300px, 85vw)' } : void 0}
          >
            <NavigationPanel onNavigate={() => state.onOpenChange(false)} />
          </ExPubNavPanel>
        ),
      }}
    >
      <PreviewErrorBoundary errorTitle="内容渲染出错">
        <Outlet />
      </PreviewErrorBoundary>
    </ExPubShell>
  )
}

export default MainLayout;
