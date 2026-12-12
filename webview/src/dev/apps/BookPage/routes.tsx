/**
 * 本地书页路由表与预渲染路径枚举。
 *
 * 每本书按其 manifest.slug 挂载到顶层路径（保留 /user_doc、/svg-tool-functions、
 * /svg_components_doc 的既定地址，不向外部暴露额外前缀），并把具体文章叶子路径
 * 暴露给 scripts/prerender.mjs 进行构建期预渲染。
 */
import type { RouteObject } from 'react-router'
import { isNotNil } from 'es-toolkit/predicate'
import { localExPubBooks } from 'virtual:expub-book-local'
import BookPage from './index'

export const bookRoutes: RouteObject[] = localExPubBooks.map((source) => ({
  path: source.id,
  children: [
    {
      index: true,
      element: <BookPage bookId={source.id} />,
    },
    {
      path: ':chapterSlug/:articleSlug?',
      element: <BookPage bookId={source.id} />,
    },
  ],
}))

export function listBookPrerenderPaths(): string[] {
  const paths: string[] = []
  for (const source of localExPubBooks) {
    const manifest = source.manifest
    if (!isNotNil(manifest)) continue
    paths.push(`/${manifest.slug}`)
    for (const chapter of manifest.chapters) {
      for (const article of chapter.articles) {
        paths.push(`/${manifest.slug}/${chapter.slug}/${article.slug}`)
      }
    }
  }
  return paths
}
