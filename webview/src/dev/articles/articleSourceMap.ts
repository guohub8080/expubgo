/**
 * JSX 文章源清单：三张 import.meta.glob 清单的归一，与「取默认导出」的公共读法。
 *
 * 发现规则与 articlesLoader 扫描 index.json 的规则一致，key 也同形态（换扩展名即得源码路径）：
 * 各内容源配置的 articleDir 下以 index.tsx 结尾的文件（key 为 /publishers/<name>/… 或 /plugins/<id>/…）、
 * 内置示例 src/dev/articles/examples/ 下（key 为 ./examples/…）。
 *
 * 清单本身在生成的 articleSources.generated.ts 里（含本地目录名），由调用方传入，本文件不引入它：
 * 转换脚本静态引入；壳子的透视模式经动态引入，生产构建不进包。
 */

import { isNil, isPlainObject } from 'es-toolkit/predicate'
import { has } from 'es-toolkit/compat'
import type { I_StaticArticleSource } from '@guohub8080/expub-tool/html'

export type T_ArticleSourceLoader = () => Promise<unknown>

/** 生成文件 articleSources.generated.ts 的导出形状（调用方把整个模块对象传进来） */
export interface I_ArticleSourceMaps {
  /** 各内容源的配置模块（key 为 /publishers/<name>/publisher.config.ts 或 /plugins/<id>/publisher.config.ts） */
  publisherSourceConfigModules: Record<string, { default: { publisherId: string; articleDir?: string } }>
  /** 各内容源的 JSX 文章源（key 为 /publishers/<name>/…/index.tsx 或 /plugins/<id>/…/index.tsx） */
  publisherArticleSourceModules: Record<string, T_ArticleSourceLoader>
  /** 内置示例的 JSX 文章源（key 为相对 src/dev/articles 的路径，如 ./examples/<slug>/index.tsx） */
  exampleArticleSourceModules: Record<string, T_ArticleSourceLoader>
}

/** 全部文章源：路径 → 取模块的函数（路径与文章对象的 _filePath 同形态，只差扩展名） */
export function collectArticleSourceLoaders(maps: I_ArticleSourceMaps): Record<string, T_ArticleSourceLoader> {
  const loaders: Record<string, T_ArticleSourceLoader> = { ...maps.exampleArticleSourceModules }
  for (const [configPath, config] of Object.entries(maps.publisherSourceConfigModules)) {
    const articleDir = config.default.articleDir
    if (isNil(articleDir)) continue
    const publisherDir = configPath.replace('/publisher.config.ts', '')
    const prefix = `${publisherDir}/${articleDir.replace(/^\.\//, '')}/`
    for (const [filePath, load] of Object.entries(maps.publisherArticleSourceModules)) {
      if (filePath.startsWith(prefix) && filePath.endsWith('/index.tsx')) loaders[filePath] = load
    }
  }
  return loaders
}

/** 文章对象路径 → 同目录的 JSX 源路径（只换扩展名） */
export function articleSourcePathOf(articleJsonPath: string): string {
  return articleJsonPath.replace(/index\.json$/, 'index.tsx')
}

/** 源码路径 → 相对仓库根的路径（内置示例的相对 key 换算到 src/dev/articles 下，其余原样） */
export function articleSourceRepoPathOf(sourcePath: string): string {
  return sourcePath.startsWith('./') ? `/src/dev/articles/${sourcePath.slice(2)}` : sourcePath
}

/** 文章源模块的默认导出 → 文章声明；不是 defineStaticArticle({...}) 的返回值（对象且带 jsx）→ null */
export function readArticleSource(mod: unknown): I_StaticArticleSource | null {
  const source: unknown = (mod as { default?: unknown }).default
  if (!isPlainObject(source) || !has(source, 'jsx')) return null
  // 只做了浅检查（对象且带 jsx），不保证是完整的文章声明；补全的把关在转换与加载两侧
  return source as unknown as I_StaticArticleSource
}
