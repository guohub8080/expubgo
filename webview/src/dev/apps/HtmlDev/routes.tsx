/**
 * html-dev 高级开发路由（平台无关，与微信不绑定）：
 * - /html-dev                        进入当前选中端点
 * - /html-dev/<serverId>             进入指定服务器端点
 * - /html-dev/<serverId>/<entryId>   直达指定开发条目
 */
import type { RouteObject } from 'react-router'
import { Lazy, resilientLazy } from '@dev/router/routeComponents'

const HtmlDev = resilientLazy(() => import('./index'))

export const htmlDevRoutes: RouteObject = {
  path: 'html-dev/:serverId?/:entryId?',
  element: (
    <Lazy>
      <HtmlDev />
    </Lazy>
  ),
}
