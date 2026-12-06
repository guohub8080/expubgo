/**
 * 草稿箱的 navbar 动作按钮（路由 handle navbarSlots 声明用）：列表与信息栏的显示开关。
 * 按钮与其状态（草稿箱 store + 抽屉断点）全部自包含；窄于断点时走抽屉。
 */
import { PanelLeftClose, PanelLeftOpen, PanelRightClose, PanelRightOpen } from 'lucide-react'
import { useWindowSize } from 'react-use'
import { WECHAT_DRAFT_LAYOUT, useWechatDraftStore } from './store/useWechatDraftStore'

export function DraftNavbarActions() {
  const { isShowDraftList, isShowInfoPanel, toggleDraftList, toggleInfoPanel, setMobileDraftList, setMobileInfoPanel } = useWechatDraftStore()
  const { width } = useWindowSize()

  // 与页面布局同源的抽屉断点
  const isShouldUseLeftDrawer = width < WECHAT_DRAFT_LAYOUT.LEFT_DRAWER_BREAKPOINT
  const isShouldUseRightDrawer = width < WECHAT_DRAFT_LAYOUT.RIGHT_DRAWER_BREAKPOINT
  const buttonClass = 'size-6 flex items-center justify-center hover:opacity-80 hover:scale-110 transition-all duration-300'

  return (
    <>
      <button
        onClick={() => {
          if (isShouldUseLeftDrawer) setMobileDraftList(true)
          else toggleDraftList()
        }}
        className={buttonClass}
        title={isShowDraftList && !isShouldUseLeftDrawer ? '隐藏草稿列表' : '显示草稿列表'}
      >
        {isShowDraftList && !isShouldUseLeftDrawer ? <PanelLeftClose className="size-5" /> : <PanelLeftOpen className="size-5" />}
        <span className="sr-only">{isShowDraftList && !isShouldUseLeftDrawer ? '隐藏草稿列表' : '显示草稿列表'}</span>
      </button>
      <button
        onClick={() => {
          if (isShouldUseRightDrawer) setMobileInfoPanel(true)
          else toggleInfoPanel()
        }}
        className={buttonClass}
        title={isShowInfoPanel && !isShouldUseRightDrawer ? '隐藏草稿信息' : '显示草稿信息'}
      >
        {isShowInfoPanel && !isShouldUseRightDrawer ? <PanelRightClose className="size-5" /> : <PanelRightOpen className="size-5" />}
        <span className="sr-only">{isShowInfoPanel && !isShouldUseRightDrawer ? '隐藏草稿信息' : '显示草稿信息'}</span>
      </button>
    </>
  )
}
