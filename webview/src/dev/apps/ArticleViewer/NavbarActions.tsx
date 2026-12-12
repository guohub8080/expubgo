/**
 * viewer 的 navbar 动作按钮（通过 <ExPubNavbarSlot> 声明式注入到顶栏右区）。
 * 按钮与其状态（viewer store + 抽屉断点）全部自包含。
 */
import { PanelLeftClose, PanelLeftOpen, PanelRightClose, PanelRightOpen } from 'lucide-react';
import { useWindowSize } from 'react-use';
import { ExPubNavbarButton } from '@guohub8080/expub-suitekit/layout';
import { ARTICLE_VIEWER_LAYOUT, useArticleViewerStore } from './store/useArticleViewerStore';

export function ViewNavbarActions() {
  const { isShowSideList, isShowActionPanel, toggleSideList, toggleActionPanel, setMobileSideList, setMobileActionPanel } = useArticleViewerStore();
  const { LEFT_DRAWER_BREAKPOINT, RIGHT_DRAWER_BREAKPOINT } = ARTICLE_VIEWER_LAYOUT;
  const { width } = useWindowSize();

  // 与主布局同源的抽屉断点（勿写裸数字）
  const isShouldUseLeftDrawer = width < LEFT_DRAWER_BREAKPOINT;
  const isShouldUseRightDrawer = width < RIGHT_DRAWER_BREAKPOINT;
  const isLeftVisible = isShowSideList && !isShouldUseLeftDrawer;
  const isRightVisible = isShowActionPanel && !isShouldUseRightDrawer;

  return (
    <>
      <ExPubNavbarButton
        label={isLeftVisible ? "隐藏文章列表" : "显示文章列表"}
        isActive={isLeftVisible}
        onClick={() => {
          if (isShouldUseLeftDrawer) setMobileSideList(true);
          else toggleSideList();
        }}
      >
        {isLeftVisible ? (
          <PanelLeftClose className="size-5" />
        ) : (
          <PanelLeftOpen className="size-5" />
        )}
      </ExPubNavbarButton>
      <ExPubNavbarButton
        label={isRightVisible ? "隐藏操作面板" : "显示操作面板"}
        isActive={isRightVisible}
        onClick={() => {
          if (isShouldUseRightDrawer) setMobileActionPanel(true);
          else toggleActionPanel();
        }}
      >
        {isRightVisible ? (
          <PanelRightClose className="size-5" />
        ) : (
          <PanelRightOpen className="size-5" />
        )}
      </ExPubNavbarButton>
    </>
  );
}
