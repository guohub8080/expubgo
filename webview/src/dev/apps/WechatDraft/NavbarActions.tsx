/**
 * 草稿箱的 navbar 动作按钮（通过 <ExPubNavbarSlot> 声明式注入到顶栏右区）：
 * 列表与信息栏的显示开关。按钮与其状态全部自包含；窄于断点时走抽屉。
 */
import { PanelLeftClose, PanelLeftOpen, PanelRightClose, PanelRightOpen } from 'lucide-react'
import { useWindowSize } from 'react-use'
import { ExPubNavbarButton } from '@guohub8080/expub-suitekit/layout'
import { WECHAT_DRAFT_LAYOUT, useWechatDraftStore } from './store/useWechatDraftStore'

export function DraftNavbarActions() {
  const { isShowDraftList, isShowInfoPanel, toggleDraftList, toggleInfoPanel, setMobileDraftList, setMobileInfoPanel } = useWechatDraftStore()
  const { width } = useWindowSize()

  // 与页面布局同源的抽屉断点
  const isShouldUseLeftDrawer = width < WECHAT_DRAFT_LAYOUT.LEFT_DRAWER_BREAKPOINT
  const isShouldUseRightDrawer = width < WECHAT_DRAFT_LAYOUT.RIGHT_DRAWER_BREAKPOINT
  const isLeftVisible = isShowDraftList && !isShouldUseLeftDrawer
  const isRightVisible = isShowInfoPanel && !isShouldUseRightDrawer

  return (
    <>
      <ExPubNavbarButton
        label={isLeftVisible ? '隐藏草稿列表' : '显示草稿列表'}
        isActive={isLeftVisible}
        onClick={() => {
          if (isShouldUseLeftDrawer) setMobileDraftList(true)
          else toggleDraftList()
        }}
      >
        {isLeftVisible ? <PanelLeftClose className="size-5" /> : <PanelLeftOpen className="size-5" />}
      </ExPubNavbarButton>
      <ExPubNavbarButton
        label={isRightVisible ? '隐藏草稿信息' : '显示草稿信息'}
        isActive={isRightVisible}
        onClick={() => {
          if (isShouldUseRightDrawer) setMobileInfoPanel(true)
          else toggleInfoPanel()
        }}
      >
        {isRightVisible ? <PanelRightClose className="size-5" /> : <PanelRightOpen className="size-5" />}
      </ExPubNavbarButton>
    </>
  )
}
