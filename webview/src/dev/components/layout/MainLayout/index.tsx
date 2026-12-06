/** @jsxImportSource react */
/**
 * 站点壳配置：壳机制全在套件 ExPubShell——meta 决定背景/导航渲不渲染、
 * 背景类型与 navbar 高度/收起从套件设置自取、路由 navbarSlots 自动合槽、
 * 两阶段面板时序/断点 modal↔sheet/收起动画全部框架内置。
 * 这里只声明站点内容：品牌、胶囊、常驻动作、面板内容，以及主区域的
 * 站点事实（错误边界 + Outlet）与 lastVisitedUrl 记录。
 */
import { useEffect } from "react";
import { Outlet, useLocation } from "react-router";
import {
  ExPubNavPanel,
  ExPubShell,
  setExPubNavbarPanelOpen,
} from "@guohub8080/expub-suitekit/layout";
import PreviewErrorBoundary from "../../ErrorBoundary";
import useGlobalSettings from "../../../store/useGlobalSettings";
import { IS_DESKTOP } from "@dev/desktop";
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
  const { setLastVisitedUrl } = useGlobalSettings();

  // 记录访问路径（排除 settings 页面）
  useEffect(() => {
    const currentPath = location.pathname + location.search + location.hash;
    if (!location.pathname.includes('/settings')) {
      setLastVisitedUrl(currentPath);
    }
  }, [location, setLastVisitedUrl]);

  return (
    <ExPubShell
      navbar={{
        brand: NavbarBrand,
        center: NavbarCapsule,
        actions: <NavbarActions />,
        // 内容行两档宽度：≤1647px 视口收 1400，超宽屏放到 1536（原 max-w-[1400px] min-[1800px]:max-w-[1536px] 的平滑等价）。
        // 桌面构建不限宽：窗口控制条（runtime.ts）作为普通流内元素塞进行末，限宽会在窄窗口把它挤下去
        contentMaxWidth: IS_DESKTOP ? 'none' : 'min(1536px, max(1400px, 85vw))',
        centerInlineBreakpoint: NAVBAR_COMPACT_BREAKPOINT,
        panel: (state) => (
          <ExPubNavPanel
            open={state.open}
            mode={state.mode}
            onOpenChange={state.onOpenChange}
            title="导航"
            sheetSide="left"
            style={state.mode === 'sheet' ? { width: 'min(300px, 85vw)' } : undefined}
          >
            <NavigationPanel onNavigate={() => setExPubNavbarPanelOpen(false)} />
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
