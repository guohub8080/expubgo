import { Navigate, type RouteObject } from 'react-router'
import type { ExBookGoLoader } from '@guohub8080/guohub-suitekit/exbookgo'
import ArticleContent from '@comps/layout/BookLayout/ArticleContent.tsx'
import { BookLayoutConfigProvider } from '@comps/layout/BookLayout/internal/BookLayoutContext.tsx'
import type {
  BookCategory,
  BookLoader,
} from '@comps/layout/BookLayout/types/BookLoader.ts'
import { HeadingNumberProvider } from '@dev/components/mdx/contexts/HeadingNumberContext.tsx'
import { LoadingFallback } from '../router/routeComponents.tsx'
import { ExBookGoPage } from './ExBookGoPage.tsx'

/**
 * ArticleContent 仍按旧 BookLoader 消费；先用薄适配层包住，
 * 这样第一次迁移只替换 book 布局/加载，不动文章正文 UI。
 */
function toLegacyBookLoader(loader: ExBookGoLoader): BookLoader {
  const categories: BookCategory[] = loader.categories.map((category) => ({
    categoryName: category.title,
    categoryPath: category.slug,
    categoryOrder: category.order,
    icon: category.icon as BookCategory['icon'],
    articles: category.articles,
  }))
  const allArticles = loader.getAllArticles()

  return {
    config: {
      title: loader.config.title,
      slug: loader.config.slug,
      description: loader.config.description,
      icon: () => loader.config.icon ?? null,
    },
    categories,
    getAllArticles: () => allArticles,
    getCurrentArticle: (path) => loader.getCurrentArticle(path),
    getNavigationData: () => ({ categories, allArticles }),
    initializeBookState() {},
  }
}

export function generateExBookGoRoutes(
  loader: ExBookGoLoader,
): RouteObject[] {
  const legacyLoader = toLegacyBookLoader(loader)
  const basePrefix = `/${loader.config.slug}`
  const articles = loader.getAllArticles()
  const firstArticle = articles[0]

  return [
    {
      path: loader.config.slug,
      // 仅在 book 路由加载套件样式；Home/Settings/view 不加载 exbookgo.css。
      // suitekit.css 内部仍用低优先级 layer 隔离，避免覆盖站点 utilities。
      loader: async () => {
        await import('../styles/suitekit.css')
        return null
      },
      // loader 让该路由参与数据路由 hydration；补 fallback 避免
      // “No HydrateFallback element provided” 警告。
      HydrateFallback: LoadingFallback,
      element: (
        <BookLayoutConfigProvider basePrefix={basePrefix}>
          <HeadingNumberProvider>
            <ExBookGoPage loader={loader} />
          </HeadingNumberProvider>
        </BookLayoutConfigProvider>
      ),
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
        ...loader.categories.flatMap((category) =>
          category.articles.map((article) => ({
            path: article.routePath,
            element: (
              <ArticleContent loader={legacyLoader}>
                {article.content}
              </ArticleContent>
            ),
          })),
        ),
      ],
    },
  ]
}
