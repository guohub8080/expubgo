import {
  createContext,
  useContext,
  useMemo,
} from 'react'
import { useLoaderData } from 'react-router'
import type {
  ExBookGoLoader,
} from '@guohub8080/guohub-suitekit/exbookgo'
import ArticleContent from '@comps/layout/BookLayout/ArticleContent.tsx'
import { BookLayoutConfigProvider } from '@comps/layout/BookLayout/internal/BookLayoutContext.tsx'
import type {
  BookCategory,
  BookLoader,
} from '@comps/layout/BookLayout/types/BookLoader.ts'
import { HeadingNumberProvider } from '@dev/components/mdx/contexts/HeadingNumberContext.tsx'
import { ExBookGoPage } from './ExBookGoPage.tsx'

/**
 * ArticleContent 仍按旧 BookLoader 消费；先用薄适配层包住。
 * 完整 loader 在 book 路由 loader 里异步生成，子路由从这里取。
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

interface BookRouteData {
  loader: ExBookGoLoader
  legacyLoader: BookLoader
}

const BookRouteContext = createContext<BookRouteData | null>(null)

/** 书页父路由：消费异步 loader 结果，向子路由提供同一份 loader。 */
export function ExBookGoRoute({ basePrefix }: { basePrefix: string }) {
  const data = useLoaderData() as { loader: ExBookGoLoader }
  const legacyLoader = useMemo(
    () => toLegacyBookLoader(data.loader),
    [data.loader],
  )

  return (
    <BookLayoutConfigProvider basePrefix={basePrefix}>
      <HeadingNumberProvider>
        <BookRouteContext.Provider
          value={{ loader: data.loader, legacyLoader }}
        >
          <ExBookGoPage loader={data.loader} />
        </BookRouteContext.Provider>
      </HeadingNumberProvider>
    </BookLayoutConfigProvider>
  )
}

/** 文章子路由：从父级异步 loader 里取当前文章内容。 */
export function ExBookGoArticle({ routePath }: { routePath: string }) {
  const data = useContext(BookRouteContext)
  if (!data) return null

  const article = data.loader.getCurrentArticle(routePath)
  if (!article) return null

  return (
    <ArticleContent loader={data.legacyLoader}>
      {article.content}
    </ArticleContent>
  )
}
