/** @jsxImportSource react */
/**
 * 导航中区胶囊（套件 navbar 的 center 槽内容）：页面标题按钮，
 * 宽屏点开居中 modal、窄屏点开侧边 sheet——两阶段时序（先退场再开面板、
 * 关面板后延迟恢复）由套件框架编排，这里只给内容和开关调用。
 * 是否渲染胶囊归路由声明（meta isNavCapsule），标题内容查导航配置。
 */
import { useLocation } from "react-router";
import type { ExPubNavbarCenterState } from "@guohub8080/expub-suitekit/layout";
import {
  setExPubNavbarPanelOpen,
  useExPubNavbarPanel,
  useExPubRouteMeta,
} from "@guohub8080/expub-suitekit/layout";
import { ExPubIconBox } from "@guohub8080/expub-suitekit/iconbox";
import { cn } from "@shadcn/lib/utils.ts";
import { findExPubNavItemByPath } from "@dev/navigation/expubNavConfig.tsx";

export function NavbarCapsule(state: ExPubNavbarCenterState) {
  const location = useLocation();
  const { isNavCapsule } = useExPubRouteMeta();
  const { open: isNavigationPanelOpen } = useExPubNavbarPanel();

  // 页面标题/图标来自 navbar 自己的 expubNavConfig
  const currentNavItem = findExPubNavItemByPath(location.pathname);
  const pageTitle = (() => {
    if (currentNavItem?.title) return currentNavItem.title;

    // 未配置的路径：从最后一段推断一个标题
    const pathParts = location.pathname.split('/').filter(Boolean);
    if (pathParts.length === 0) return '';

    const lastPart = pathParts[pathParts.length - 1];
    return lastPart
      .split('-')
      .map((word) => word.charAt(0).toUpperCase() + word.slice(1))
      .join(' ');
  })();

  if (!isNavCapsule || !pageTitle) return null;

  const openOrToggle = () => {
    // 已打开 → 直接关（store 打穿框架）；未打开 → 走框架两阶段开面板
    if (isNavigationPanelOpen) setExPubNavbarPanelOpen(false);
    else state.openPanel?.();
  };

  return (
    <div
      role="button"
      tabIndex={0}
      aria-expanded={isNavigationPanelOpen}
      className={cn(
        "text-sm font-medium text-foreground hover:text-foreground transition-all duration-200",
        "px-4 py-2 rounded-full hover:bg-accent",
        "cursor-pointer outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2",
        // min-w-0：窄屏并入行内后空间不够时整体收缩，标题截断，不压到右侧动作
        "flex min-w-0 items-center justify-center gap-2 pointer-events-auto",
        "hover:shadow-[inset_0_0_0_1.5px_rgb(148_163_184/0.3)]",
        isNavigationPanelOpen && "bg-accent text-foreground shadow-[inset_0_0_0_1.5px_rgb(148_163_184/0.3)]"
      )}
      onClick={openOrToggle}
      onKeyDown={(e) => {
        if (e.key === 'Enter' || e.key === ' ') {
          e.preventDefault();
          openOrToggle();
        }
      }}
    >
      {currentNavItem?.icon ? (
        <ExPubIconBox size={16} color={currentNavItem.color}>
          {currentNavItem.icon}
        </ExPubIconBox>
      ) : null}
      <div className="h-5 min-w-0 truncate">{pageTitle}</div>
    </div>
  )
}
