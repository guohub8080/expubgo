/**
 * 本地草稿箱域路由（自包含：页面 + 路由）。
 * /local-draft 默认展示最新一条，/local-draft/<draftId> 直达对应静态 HTML 条目。
 */
import type { RouteObject } from 'react-router'
import { Lazy, resilientLazy } from '@dev/router/routeComponents'

const LocalDraft = resilientLazy(() => import('./index'))

export const localDraftRoutes: RouteObject = {
  path: 'local-draft/:draftId?',
  element: (
    <Lazy>
      <LocalDraft />
    </Lazy>
  ),
}
