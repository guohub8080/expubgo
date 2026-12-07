/**
 * JSX 文章源 → 文章对象（开发期转换，浏览器侧）。
 *
 * 转换必须在真实浏览器里做：JSX 要真的渲染、等效果提交、等图片加载才拍得准。
 * scripts/build-articles.mjs 把本模块连同全部文章源打成一个小产物，用无头浏览器加载后调用。
 * 壳子运行时不加载本模块——/view 只认转换好的 index.json（透视模式的源码活渲染另走 liveArticleSource）。
 *
 * 发现规则与 articlesLoader 一致（清单归一见 articleSourceMap）：
 * 内置示例在 ./examples/ 下，各 publisher 配置的 articleDir 下以 index.tsx 结尾的文件。
 * 源文件的默认导出应是 defineStaticArticle({...}) 的返回值。
 * 转换本身不拦内容（DOM 里是什么，树里就是什么）；能不能进壳子由加载器的校验说了算。
 *
 * 本模块纪律：不读 DOM 以外的环境，结果只含可序列化数据（要跨进程传回 node）。
 */

import { defaultTo } from 'es-toolkit/compat'
import { isNil } from 'es-toolkit/predicate'
import { toStaticArticle } from '@guohub8080/expub-tool/html'
import type { I_WechatArticle } from '@guohub8080/expub-tool/protocol'
import * as sourceMaps from './articleSources.generated'
import { articleSourceRepoPathOf, collectArticleSourceLoaders, readArticleSource } from './articleSourceMap'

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

async function convertOne(path: string, load: () => Promise<unknown>): Promise<I_ConvertedArticle> {
  try {
    const source = readArticleSource(await load())
    if (isNil(source)) {
      return { path, ok: false, error: '默认导出不是文章声明（应是 defineStaticArticle({...})）' }
    }
    return { path, ok: true, article: await toStaticArticle({ source }) }
  } catch (error) {
    return { path, ok: false, error: error instanceof Error ? error.message : String(error) }
  }
}

/** 逐篇转换：一篇拍完再拍下一篇，结果按发现顺序返回，单篇失败不中断其余 */
export async function convertArticleSources(options: I_ConvertOptions = {}): Promise<I_ConvertedArticle[]> {
  const filter = defaultTo(options.filter, '')
  const results: I_ConvertedArticle[] = []
  for (const [sourcePath, load] of Object.entries(collectArticleSourceLoaders(sourceMaps))) {
    const path = articleSourceRepoPathOf(sourcePath)
    if (filter !== '' && !path.includes(filter)) continue
    results.push(await convertOne(path, load))
  }
  return results
}
