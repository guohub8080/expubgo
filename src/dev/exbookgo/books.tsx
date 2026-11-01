/**
 * 统一 ExBookGo 书目录。
 *
 * 启动时只同步读取：
 * - 书根 info.tsx（很小）
 * - 章节 info.tsx（很小）
 * - 文章 loader 的 key（Vite 非 eager glob，不加载正文）
 *
 * 进入 book 路由后，由 loadExBookGoBook 再真正 import 文章模块。
 * 因此 Home / Settings / view 的主 bundle 不含 book 正文。
 */
import {
  createExBookGoManifest,
  type ExBookGoArticleRenderer,
  type ExBookGoManifestBook,
  type ExBookGoModule,
} from '@guohub8080/expub-suitekit/exbookgo'
import { ExPubMdxRenderer } from '@guohub8080/expub-suitekit/mdx'
import { isNotNil } from 'es-toolkit/predicate'
import type { ComponentType, ElementType } from 'react'
import { MDXComponents } from '@dev/components/mdx/index.ts'

const USER_DOCUMENT_ROOT = '/src/books/UserDocument'
const SVG_TOOL_FUNCTIONS_ROOT = '/src/books/SvgToolFunctions'
const SVG_COMPONENTS_DOC_ROOT = '/src/books/SvgComponentsDoc'

// 每本书两个 glob：info eager（路由骨架）+ 文章 lazy（正文不进主包）。
// 层级区分不需要做——suite 在遍历里按深度分流（书/章 info、文件/文件夹文章），
// info.tsx 混进文章表也会被自然忽略。
const userDocumentInfoModules = import.meta.glob<ExBookGoModule>(
  '/src/books/UserDocument/**/info.tsx',
  { eager: true },
)
const userDocumentArticleModules = import.meta.glob<ExBookGoModule>(
  '/src/books/UserDocument/**/*.{tsx,jsx,md,mdx}',
)

const svgToolFunctionsInfoModules = import.meta.glob<ExBookGoModule>(
  '/src/books/SvgToolFunctions/**/info.tsx',
  { eager: true },
)
const svgToolFunctionsArticleModules = import.meta.glob<ExBookGoModule>(
  '/src/books/SvgToolFunctions/**/*.{tsx,jsx,md,mdx}',
)

const svgComponentsDocInfoModules = import.meta.glob<ExBookGoModule>(
  '/src/books/SvgComponentsDoc/**/info.tsx',
  { eager: true },
)
const svgComponentsDocArticleModules = import.meta.glob<ExBookGoModule>(
  '/src/books/SvgComponentsDoc/**/*.{tsx,jsx,md,mdx}',
)

/**
 * 文章渲染适配：
 * - HAST 半成品（expubMdx 附加导出，运行时子集内的文章）走套件渲染器，
 *   皮肤 = 站点 MDXComponents + 文章自身的 JSX 绑定表，可运行时切换/自动编号。
 * - TSX 直接走 suite 默认渲染。
 * - 无 hast 的交互型 MDX（表达式过重，插件置 null）走编译组件，
 *   皮肤用组件的 components prop（产物原生支持，不需要 MDXProvider）。
 */
export const renderExBookGoArticle: ExBookGoArticleRenderer = ({
  module,
  fileType,
  title,
  renderDefault,
}) => {
  if (fileType === 'tsx' || fileType === 'jsx') return <>{renderDefault()}</>

  if (isNotNil(module.hast)) {
    return (
      <ExPubMdxRenderer
        hast={module.hast}
        components={{ ...MDXComponents, ...module.mdxComponents }}
        scope={{ title }}
        className="max-w-none"
      />
    )
  }

  const CompiledArticle = module.default as ComponentType<{
    components?: Record<string, ElementType>
  }>
  return (
    <div className="max-w-none">
      <CompiledArticle components={MDXComponents} />
    </div>
  )
}

/** 启动时的书路由骨架；文章正文仍为 lazy loader。 */
export const exBookGoManifest: ExBookGoManifestBook[] =
  createExBookGoManifest({
    books: [
      {
        root: USER_DOCUMENT_ROOT,
        infoModules: userDocumentInfoModules,
        articleModules: userDocumentArticleModules,
      },
      {
        root: SVG_TOOL_FUNCTIONS_ROOT,
        infoModules: svgToolFunctionsInfoModules,
        articleModules: svgToolFunctionsArticleModules,
      },
      {
        root: SVG_COMPONENTS_DOC_ROOT,
        infoModules: svgComponentsDocInfoModules,
        articleModules: svgComponentsDocArticleModules,
      },
    ],
  })
