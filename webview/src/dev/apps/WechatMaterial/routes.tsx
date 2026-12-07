/**
 * 素材库域路由（自包含：页面）。中心路由表只引用这里。
 * 素材列表不带选中项（详情是弹窗），所以地址只有一段：/wechat-material
 */
import type { RouteObject } from 'react-router'
import { Lazy, resilientLazy } from '@dev/router/routeComponents'

const WechatMaterial = resilientLazy(() => import('./index'))

export const wechatMaterialRoutes: RouteObject = {
    path: 'wechat-material',
    element: <Lazy><WechatMaterial /></Lazy>,
}
