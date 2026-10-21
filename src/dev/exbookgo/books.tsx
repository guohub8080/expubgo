/**
 * 统一 ExBookGo 书目录。
 *
 * book 目录由 books 的 key 决定；每个 key 用自己书根内的 glob 自动搜集
 * 章节 info 与文章，不再为每本书手写 loader。
 */
import {
  createExBookGo,
  type ExBookGoModule,
} from '@guohub8080/guohub-suitekit/exbookgo'
import { MDXProviderWrapper } from '@dev/components/mdx/index.ts'

export const exBookGoLoaders = createExBookGo({
  books: {
    '/src/books/UserDocument': import.meta.glob<ExBookGoModule>(
      '/src/books/UserDocument/**/*.{tsx,md,mdx}',
      { eager: true },
    ),
    '/src/books/SvgToolFunctions': import.meta.glob<ExBookGoModule>(
      '/src/books/SvgToolFunctions/**/*.{tsx,md,mdx}',
      { eager: true },
    ),
  },
  renderArticle: ({ fileType, renderDefault }) =>
    fileType === 'tsx' ? (
      renderDefault()
    ) : (
      <MDXProviderWrapper>{renderDefault()}</MDXProviderWrapper>
    ),
})
