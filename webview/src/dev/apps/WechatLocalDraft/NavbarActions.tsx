/**
 * 本地草稿箱顶栏动作按钮（通过 <ExPubNavbarSlot> 注入导航栏右区，与 ArticleViewer / WechatDraft 同款）。
 */
import { PanelLeftClose, PanelLeftOpen, PanelRightClose, PanelRightOpen } from 'lucide-react'
import { useWindowSize } from 'react-use'
import { ExPubNavbarButton } from '@guohub8080/expub-suitekit/layout'
import { WECHAT_LOCAL_DRAFT_LAYOUT, useWechatLocalDraftStore } from './store/useLocalDraftStore'

export function LocalDraftNavbarActions() {
  const {
    isShowList,
    isShowInspector,
    toggleList,
    toggleInspector,
    setMobileList,
    setMobileInspector,
  } = useWechatLocalDraftStore()
  const { LEFT_DRAWER_BREAKPOINT, RIGHT_DRAWER_BREAKPOINT } = WECHAT_LOCAL_DRAFT_LAYOUT
  const { width } = useWindowSize()

  const isShouldUseLeftDrawer = width < LEFT_DRAWER_BREAKPOINT
  const isShouldUseRightDrawer = width < RIGHT_DRAWER_BREAKPOINT
  const isLeftVisible = isShowList && !isShouldUseLeftDrawer
  const isRightVisible = isShowInspector && !isShouldUseRightDrawer

  return (
    <>
      <ExPubNavbarButton
        label={isLeftVisible ? '隐藏本地草稿与大纲' : '显示本地草稿与大纲'}
        isActive={isLeftVisible}
        onClick={() => {
          if (isShouldUseLeftDrawer) setMobileList(true)
          else toggleList()
        }}
      >
        {isLeftVisible ? <PanelLeftClose className="size-5" /> : <PanelLeftOpen className="size-5" />}
      </ExPubNavbarButton>
      <ExPubNavbarButton
        label={isRightVisible ? '隐藏属性与操作面板' : '显示属性与操作面板'}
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
