import { Navigate, type RouteObject } from 'react-router'
import {
  loadExBookGoBook,
  type ExBookGoManifestBook,
} from '@guohub8080/expub-suitekit/exbookgo'
import { LoadingFallback } from '../router/routeComponents.tsx'
import { renderExBookGoArticle } from './books.tsx'
import { ExBookGoArticle, ExBookGoRoute } from './ExBookGoRoute.tsx'

export function generateExBookGoRoutes(
  book: ExBookGoManifestBook,
): RouteObject[] {
  const basePrefix = `/${book.config.slug}`
  const firstArticle = book.chapters.flatMap((chapter) => chapter.articles)[0]

  return [
    {
      path: book.config.slug,
      // 进入 book 才加载套件 CSS + 文章正文模块；Home/Settings/view 不触发。
      loader: async () => {
        await import('../styles/expub-suitekit.css')
        const loader = await loadExBookGoBook(book, renderExBookGoArticle)
        return { loader }
      },
      // loader 让该路由参与数据路由 hydration；补 fallback 避免警告。
      HydrateFallback: LoadingFallback,
      element: <ExBookGoRoute basePrefix={basePrefix} />,
      children: [
        {
          index: true,
          element: firstArticle ? (
            <Navigate to={firstArticle.routePath} replace />
          ) : (
            <div className="p-6 text-center text-muted-foreground">
              暂无文章
            </div>
          ),
        },
        ...book.chapters.flatMap((chapter) =>
          chapter.articles.map((article) => ({
            path: article.routePath,
            element: <ExBookGoArticle routePath={article.routePath} />,
          })),
        ),
      ],
    },
  ]
}
