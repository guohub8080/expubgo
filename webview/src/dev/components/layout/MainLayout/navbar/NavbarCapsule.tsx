/** @jsxImportSource react */
/**
 * 导航中区胶囊（套件 navbar 的 center 槽内容）：使用套件标准件 ExPubNavbarCapsule，
 * 标题与图标查站点 expubNavConfig，点击交互与两阶段开合动效交给套件内置处理。
 */
import { useLocation } from "react-router";
import {
  ExPubNavbarCapsule,
  type ExPubNavbarCenterState,
} from "@guohub8080/expub-suitekit/layout";
import { findExPubNavItemByPath } from "@dev/navigation/expubNavConfig.tsx";

export function NavbarCapsule(state: ExPubNavbarCenterState) {
  const location = useLocation();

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

  if (!pageTitle) return null;

  return (
    <ExPubNavbarCapsule
      title={pageTitle}
      icon={currentNavItem?.icon}
      iconColor={currentNavItem?.color}
      isCompact={state.isCompact}
      isPanelOpen={state.isPanelOpen}
      openPanel={state.openPanel}
    />
  )
}
