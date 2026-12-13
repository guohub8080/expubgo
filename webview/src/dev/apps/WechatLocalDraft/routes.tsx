/**
 * 本地草稿箱路由（自包含）：
 * - /wechat-local-draft                         默认进入默认分组最新一条
 * - /wechat-local-draft/<groupId>               进入指定本地分组
 * - /wechat-local-draft/<groupId>/<draftId>     直达指定本地静态 HTML 条目
 */
import type { RouteObject } from 'react-router'
import { Lazy, resilientLazy } from '@dev/router/routeComponents'

const WechatLocalDraft = resilientLazy(() => import('./index'))

export const wechatLocalDraftRoutes: RouteObject = {
  path: 'wechat-local-draft/:groupId?/:draftId?',
  element: (
    <Lazy>
      <WechatLocalDraft />
    </Lazy>
  ),
}
