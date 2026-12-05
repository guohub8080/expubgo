/**
 * JSX 文章源 → 文章对象（开发期转换，浏览器侧）。
 *
 * 转换必须在真实浏览器里做：JSX 要真的渲染、等效果提交、等图片加载才拍得准。
 * scripts/build-articles.mjs 把本模块连同全部文章源打成一个小产物，用无头浏览器加载后调用。
 * 壳子运行时不加载本模块——/view 只认转换好的 index.json。
 *
 * 发现规则与 articlesLoader 一致：各 publisher 配置的 articleDir 下、以 index.tsx 结尾的文件；
 * 内置示例在 ./examples/ 下。源文件的默认导出应是 defineWechatArticle({...}) 的返回值。
 *
 * 本模块纪律：不读 DOM 以外的环境，结果只含可序列化数据（要跨进程传回 node）。
 */

import { isNil, isPlainObject } from 'es-toolkit/predicate'
import { defaultTo, has } from 'es-toolkit/compat'
import { toWechatArticle, type I_WechatArticleSource } from '@guohub8080/expub-tool/html'
import type { I_WechatArticle } from '@guohub8080/expub-tool/protocol'
import { publisherSourceConfigModules, publisherArticleSourceModules } from './articleSources.generated'

/** 一篇的转换结果：path 是相对仓库根的路径（以 / 开头） */
export interface I_ConvertedArticle {
  path: string
  ok: boolean
  article?: I_WechatArticle
  error?: string
}

export interface I_ConvertOptions {
  /** 只转换路径含该片段的文章；缺省 = 全部 */
  filter?: string
}

type T_LoadModule = () => Promise<unknown>

/** 全部文章源：路径 → 取模块的函数（扫描规则同 articlesLoader） */
function collectSources(): Record<string, T_LoadModule> {
  // 内置示例：相对 glob 的 key 形如 ./examples/<slug>/index.tsx，统一成相对仓库根的路径
  const sources: Record<string, T_LoadModule> = {}
  const exampleSources = import.meta.glob('./examples/**/index.tsx') as Record<string, T_LoadModule>
  for (const [key, load] of Object.entries(exampleSources)) {
    sources[`/src/dev/articles/${key.slice(2)}`] = load
  }

  for (const [configPath, config] of Object.entries(publisherSourceConfigModules)) {
    const articleDir = config.default.articleDir
    if (isNil(articleDir)) continue
    const publisherDir = configPath.replace('/publisher.config.ts', '')
    const prefix = `${publisherDir}/${articleDir.replace(/^\.\//, '')}/`
    for (const [filePath, load] of Object.entries(publisherArticleSourceModules)) {
      if (filePath.startsWith(prefix) && filePath.endsWith('/index.tsx')) sources[filePath] = load
    }
  }
  return sources
}

async function convertOne(path: string, load: T_LoadModule): Promise<I_ConvertedArticle> {
  try {
    const mod: unknown = await load()
    const source: unknown = (mod as { default?: unknown }).default
    if (!isPlainObject(source) || !has(source, 'jsx')) {
      return { path, ok: false, error: '默认导出不是文章声明（应是 defineWechatArticle({...})）' }
    }
    return { path, ok: true, article: await toWechatArticle(source as I_WechatArticleSource) }
  } catch (error) {
    return { path, ok: false, error: error instanceof Error ? error.message : String(error) }
  }
}

/** 逐篇转换：一篇拍完再拍下一篇，结果按发现顺序返回，单篇失败不中断其余 */
export async function convertArticleSources(options: I_ConvertOptions = {}): Promise<I_ConvertedArticle[]> {
  const filter = defaultTo(options.filter, '')
  const results: I_ConvertedArticle[] = []
  for (const [path, load] of Object.entries(collectSources())) {
    if (filter !== '' && !path.includes(filter)) continue
    results.push(await convertOne(path, load))
  }
  return results
}
