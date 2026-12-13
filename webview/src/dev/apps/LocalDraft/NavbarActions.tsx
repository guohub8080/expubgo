/**
 * 本地草稿箱的顶栏动作按钮（经 <ExPubNavbarSlot> 声明式注入顶栏右区）：
 * 左栏条目列表与右栏源码/属性面板的显示开关。
 */
import { PanelLeftClose, PanelLeftOpen, PanelRightClose, PanelRightOpen } from 'lucide-react'
import { useWindowSize } from 'react-use'
import { ExPubNavbarButton } from '@guohub8080/expub-suitekit/layout'
import { LOCAL_DRAFT_LAYOUT, useLocalDraftStore } from './store/useLocalDraftStore'

export function LocalDraftNavbarActions() {
  const {
    isShowList,
    isShowInspector,
    toggleList,
    toggleInspector,
    setMobileList,
    setMobileInspector,
  } = useLocalDraftStore()
  const { width } = useWindowSize()

  const isShouldUseLeftDrawer = width < LOCAL_DRAFT_LAYOUT.LEFT_DRAWER_BREAKPOINT
  const isShouldUseRightDrawer = width < LOCAL_DRAFT_LAYOUT.RIGHT_DRAWER_BREAKPOINT
  const isLeftVisible = isShowList && !isShouldUseLeftDrawer
  const isRightVisible = isShowInspector && !isShouldUseRightDrawer

  return (
    <>
      <ExPubNavbarButton
        label={isLeftVisible ? '隐藏草稿条目' : '显示草稿条目'}
        isActive={isLeftVisible}
        onClick={() => {
          if (isShouldUseLeftDrawer) setMobileList(true)
          else toggleList()
        }}
      >
        {isLeftVisible ? <PanelLeftClose className="size-5" /> : <PanelLeftOpen className="size-5" />}
      </ExPubNavbarButton>
      <ExPubNavbarButton
        label={isRightVisible ? '隐藏条目编辑栏' : '显示条目编辑栏'}
        isActive={isRightVisible}
        onClick={() => {
          if (isShouldUseRightDrawer) setMobileInspector(true)
          else toggleInspector()
        }}
      >
        {isRightVisible ? <PanelRightClose className="size-5" /> : <PanelRightOpen className="size-5" />}
      </ExPubNavbarButton>
    </>
  )
}
