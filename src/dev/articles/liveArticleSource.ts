/**
 * XRay 透视模式的源码活渲染：按文章对象路径取同目录的 JSX 源（仅开发环境）。
 *
 * /view 平时画的是转换好的 index.json——静态快照里没有「字段 → 属性」的映射，调不了参。
 * 开启透视模式时中栏临时改挂 JSX 源（React 活值）：useXRay 播种、面板编辑回流才跑得起来。
 * 调完在面板复制调整信息、贴回源码，再跑转换命令生成新的 index.json。
 *
 * 生产构建不进包：非开发环境在读源码清单之前就返回，清单经动态引入（所在分支随构建裁掉）。
 */

import { isNil, isNotNil } from 'es-toolkit/predicate'
import type { I_WechatArticleSource } from '@guohub8080/expub-tool/html'
import { articleSourcePathOf, collectArticleSourceLoaders, readArticleSource, type T_ArticleSourceLoader } from './articleSourceMap'

export interface I_ArticleSourceLoadResult {
  /** JSX 源（defineWechatArticle 的返回值）；取不到 = null */
  source: I_WechatArticleSource | null
  /** 取不到的原因：空串 = 这篇文章没有源码；非空 = 有源码但加载或读出失败 */
  error: string
}

const NO_LOADERS: Record<string, T_ArticleSourceLoader> = {}
let loadersPromise: Promise<Record<string, T_ArticleSourceLoader>> | null = null

/** 源码清单（模块级缓存；加载失败不缓存，下次调用重试） */
function loadSourceLoaders(): Promise<Record<string, T_ArticleSourceLoader>> {
  if (!import.meta.env.DEV) return Promise.resolve(NO_LOADERS)
  if (isNil(loadersPromise)) {
    loadersPromise = import('./articleSources.generated')
      .then((maps) => collectArticleSourceLoaders(maps))
      .catch((error: unknown) => {
        loadersPromise = null
        throw error
      })
  }
  return loadersPromise
}

/** 取文章的 JSX 源：articleJsonPath 是文章对象路径（…/index.json），永不抛错 */
export async function loadArticleSource(articleJsonPath: string): Promise<I_ArticleSourceLoadResult> {
  const load = (await loadSourceLoaders())[articleSourcePathOf(articleJsonPath)]
  if (isNil(load)) return { source: null, error: '' }
  try {
    const source = readArticleSource(await load())
    return isNotNil(source) ? { source, error: '' } : { source: null, error: '默认导出不是文章声明' }
  } catch (error) {
    return { source: null, error: error instanceof Error ? error.message : String(error) }
  }
}
