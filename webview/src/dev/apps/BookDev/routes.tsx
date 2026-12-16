/**
 * 图书开发（book-dev）路由：
 * - /book-dev                                    书源管理与接入工作台
 * - /book-dev/:sourceId/:chapterSlug?/:articleSlug?  远端 ExPubBook 零 iframe 实时预览
 */
import type { RouteObject } from 'react-router'
import { Lazy, resilientLazy } from '@dev/router/routeComponents'

const BookDev = resilientLazy(() => import('./index'))

export const bookDevRoutes: RouteObject[] = [
  {
    path: 'book-dev',
    element: (
      <Lazy>
        <BookDev />
      </Lazy>
    ),
  },
  {
    path: 'book-dev/:sourceId/:chapterSlug?/:articleSlug?',
    element: (
      <Lazy>
        <BookDev />
      </Lazy>
    ),
  },
]
