/**
 * viewer 的 navbar 动作按钮（路由 handle navbarSlots 声明用）。
 * 按钮与其状态（viewer store + 抽屉断点）全部自包含。
 */
import { useEffect, useState } from 'react';
import { PanelLeftClose, PanelLeftOpen, PanelRightClose, PanelRightOpen } from 'lucide-react';
import { useWindowSize } from 'react-use';
import { ARTICLE_VIEWER_LAYOUT, useArticleViewerStore } from './store/useArticleViewerStore';

export function ViewNavbarActions() {
  const { isShowSideList, isShowActionPanel, toggleSideList, toggleActionPanel, setMobileSideList, setMobileActionPanel } = useArticleViewerStore();
  const { LEFT_DRAWER_BREAKPOINT, RIGHT_DRAWER_BREAKPOINT } = ARTICLE_VIEWER_LAYOUT;
  const { width } = useWindowSize();

  // 与主布局同源的抽屉断点（勿写裸数字）
  const isShouldUseLeftDrawer = width < LEFT_DRAWER_BREAKPOINT;
  const isShouldUseRightDrawer = width < RIGHT_DRAWER_BREAKPOINT;

  return (
    <>
      <button
        onClick={() => {
          if (isShouldUseLeftDrawer) setMobileSideList(true);
          else toggleSideList();
        }}
        className="size-6 flex items-center justify-center hover:opacity-80 hover:scale-110 transition-all duration-300"
        title={isShowSideList && !isShouldUseLeftDrawer ? "隐藏文章列表" : "显示文章列表"}
      >
        {isShowSideList && !isShouldUseLeftDrawer ? (
          <PanelLeftClose className="size-5" />
        ) : (
          <PanelLeftOpen className="size-5" />
        )}
        <span className="sr-only">{isShowSideList && !isShouldUseLeftDrawer ? "隐藏文章列表" : "显示文章列表"}</span>
      </button>
      <button
        onClick={() => {
          if (isShouldUseRightDrawer) setMobileActionPanel(true);
          else toggleActionPanel();
        }}
        className="size-6 flex items-center justify-center hover:opacity-80 hover:scale-110 transition-all duration-300"
        title={isShowActionPanel && !isShouldUseRightDrawer ? "隐藏操作面板" : "显示操作面板"}
      >
        {isShowActionPanel && !isShouldUseRightDrawer ? (
          <PanelRightClose className="size-5" />
        ) : (
          <PanelRightOpen className="size-5" />
        )}
        <span className="sr-only">{isShowActionPanel && !isShouldUseRightDrawer ? "隐藏操作面板" : "显示操作面板"}</span>
      </button>
    </>
  );
}
