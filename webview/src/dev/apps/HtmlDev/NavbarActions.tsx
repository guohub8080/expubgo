/**
 * html-dev 高级开发顶栏动作按钮（通过 <ExPubNavbarSlot> 注入导航栏右区）。
 */
import { PanelLeftClose, PanelLeftOpen, PanelRightClose, PanelRightOpen } from 'lucide-react'
import { useWindowSize } from 'react-use'
import { ExPubNavbarButton } from '@guohub8080/expub-suitekit/layout'
import { HTML_DEV_LAYOUT, useHtmlDevStore } from './store/useHtmlDevStore'

export function HtmlDevNavbarActions() {
  const {
    isShowList,
    isShowInspector,
    toggleList,
    toggleInspector,
    setMobileList,
    setMobileInspector,
  } = useHtmlDevStore()
  const { LEFT_DRAWER_BREAKPOINT, RIGHT_DRAWER_BREAKPOINT } = HTML_DEV_LAYOUT
  const { width } = useWindowSize()

  const isShouldUseLeftDrawer = width < LEFT_DRAWER_BREAKPOINT
  const isShouldUseRightDrawer = width < RIGHT_DRAWER_BREAKPOINT
  const isLeftVisible = isShowList && !isShouldUseLeftDrawer
  const isRightVisible = isShowInspector && !isShouldUseRightDrawer

  return (
    <>
      <ExPubNavbarButton
        label={isLeftVisible ? '隐藏开发条目列表' : '显示开发条目列表'}
        isActive={isLeftVisible}
        onClick={() => {
          if (isShouldUseLeftDrawer) setMobileList(true)
          else toggleList()
        }}
      >
        {isLeftVisible ? <PanelLeftClose className="size-5" /> : <PanelLeftOpen className="size-5" />}
      </ExPubNavbarButton>
      <ExPubNavbarButton
        label={isRightVisible ? '隐藏预览与 XRay 面板' : '显示预览与 XRay 面板'}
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
