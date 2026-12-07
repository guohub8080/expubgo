/**
 * 草稿箱域路由（自包含：页面 + navbar 按钮声明）。
 * 选中的草稿与篇是地址里的可选段：/wechat-draft 进来默认选最新一条，/wechat-draft/<mediaId> 直达某一条，
 * 末尾再带 /<篇序号>（第一篇为 0，省略即第一篇）直达多图文里的某一篇。
 * 中心路由表只引用这里。
 */
import type { RouteObject } from 'react-router'
import { Lazy, resilientLazy } from '@dev/router/routeComponents'
import { EXPUB_ROUTE_HANDLE_KEY } from '@guohub8080/expub-suitekit/layout'
import { DraftNavbarActions } from './NavbarActions'

const WechatDraft = resilientLazy(() => import('./index'))

export const wechatDraftRoutes: RouteObject = {
  path: 'wechat-draft/:mediaId?/:articleIndex?',
  // 壳协议：本页 navbar 右区注入列表/信息栏两按钮（匹配即挂载）
  handle: { [EXPUB_ROUTE_HANDLE_KEY]: { navbarSlots: { actions: <DraftNavbarActions /> } } },
  element: <Lazy><WechatDraft /></Lazy>,
}
