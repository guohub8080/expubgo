/**
 * 微信高级开发 / 订阅源纯 HTTP/HTTPS 客户端（零自定义请求头、零 CORS 预检、零长连接）。
 *
 * 严格遵循 `__expub__` 四文件分层协议（动态开发服与静态 GitHub Pages 100% 同形）：
 * 1. GET <baseUrl>/__expub__/info.json                 —— 账号信息 + 总篇数 / 每页条数 / 总页数
 * 2. GET <baseUrl>/__expub__/wechat/pages/<page>.json  —— 第 page 页（从 1 开始）文章列表 Meta
 * 3. GET <baseUrl>/__expub__/wechat/search.json        —— 可选：全量极瘦搜索索引（点搜索框才按需拉取）
 * 4. GET <baseUrl>/__expub__/wechat/articles/<id>.json —— 单篇微信文章正文载荷（html 或活组件 module）
 */
import { isPlainObject, isString } from 'es-toolkit/predicate'
import {
  DEV_SERVER_PATHS,
  buildDevServerUrl,
  buildDevServerWechatArticlePath,
  buildDevServerWechatPagePath,
  resolveDevServerExPubAssetUrl,
  validateDevServerInfo,
  validateDevServerWechatArticlePayload,
  validateDevServerWechatPage,
  validateDevServerWechatSearch,
  type I_DevServerInfo,
  type I_DevServerWechatPageResponse,
  type I_DevServerWechatSearchResponse,
  type T_DevServerWechatArticlePayload,
} from '@guohub8080/expub-tool/protocol'

export interface I_ClientResult<T> {
  isOk: boolean
  value?: T
  error?: string
  status?: number
}

const DEFAULT_TIMEOUT_MS = 10_000

async function readErrorText(response: Response): Promise<string> {
  try {
    const parsed: unknown = await response.json()
    if (isPlainObject(parsed)) {
      const msg = parsed['error']
      if (isString(msg) && msg.trim() !== '') return msg
    }
  } catch {
    // 忽略非 JSON 错误体
  }
  return `HTTP ${response.status}`
}

/** 1. GET <baseUrl>/__expub__/info.json */
export async function fetchDevServerInfo({
  baseUrl,
  timeoutMs = DEFAULT_TIMEOUT_MS,
}: {
  baseUrl: string
  timeoutMs?: number
}): Promise<I_ClientResult<I_DevServerInfo>> {
  const url = buildDevServerUrl({ baseUrl, path: DEV_SERVER_PATHS.info })
  try {
    const response = await fetch(url, {
      cache: 'no-store',
      signal: AbortSignal.timeout(timeoutMs),
    })
    if (!response.ok) {
      const msg = await readErrorText(response)
      return { isOk: false, error: `拉取账号信息失败（${msg}）`, status: response.status }
    }
    const json: unknown = await response.json()
    const validated = validateDevServerInfo(json)
    if (!validated.isOk) {
      const errs = (validated as { errors: string[] }).errors
      return { isOk: false, error: `协议校验失败：${errs.join('；')}` }
    }
    return { isOk: true, value: (validated as { value: I_DevServerInfo }).value }
  } catch (error) {
    const detail = error instanceof Error ? error.message : String(error)
    return { isOk: false, error: `无法连接到目标地址（${detail}）` }
  }
}

/** 2. GET <baseUrl>/__expub__/wechat/pages/<page>.json */
export async function fetchDevServerWechatPage({
  baseUrl,
  page,
  timeoutMs = DEFAULT_TIMEOUT_MS,
}: {
  baseUrl: string
  page: number
  timeoutMs?: number
}): Promise<I_ClientResult<I_DevServerWechatPageResponse>> {
  const url = buildDevServerUrl({ baseUrl, path: buildDevServerWechatPagePath(page) })
  try {
    const response = await fetch(url, {
      cache: 'no-store',
      signal: AbortSignal.timeout(timeoutMs),
    })
    if (!response.ok) {
      const msg = await readErrorText(response)
      return { isOk: false, error: `拉取第 ${page} 页文章列表失败（${msg}）`, status: response.status }
    }
    const json: unknown = await response.json()
    const validated = validateDevServerWechatPage(json)
    if (!validated.isOk) {
      const errs = (validated as { errors: string[] }).errors
      return { isOk: false, error: `第 ${page} 页列表校验失败：${errs.join('；')}` }
    }
    return { isOk: true, value: (validated as { value: I_DevServerWechatPageResponse }).value }
  } catch (error) {
    const detail = error instanceof Error ? error.message : String(error)
    return { isOk: false, error: `拉取第 ${page} 页文章列表失败（${detail}）` }
  }
}

/** 3. GET <baseUrl>/__expub__/wechat/search.json（可选全量极瘦搜索索引） */
export async function fetchDevServerWechatSearch({
  baseUrl,
  searchIndexPath = 'wechat/search.json',
  timeoutMs = DEFAULT_TIMEOUT_MS,
}: {
  baseUrl: string
  searchIndexPath?: string
  timeoutMs?: number
}): Promise<I_ClientResult<I_DevServerWechatSearchResponse>> {
  const url = resolveDevServerExPubAssetUrl({ baseUrl, assetPath: searchIndexPath })
  try {
    const response = await fetch(url, {
      cache: 'no-store',
      signal: AbortSignal.timeout(timeoutMs),
    })
    if (!response.ok) {
      const msg = await readErrorText(response)
      return { isOk: false, error: `拉取搜索索引失败（${msg}）`, status: response.status }
    }
    const json: unknown = await response.json()
    const validated = validateDevServerWechatSearch(json)
    if (!validated.isOk) {
      const errs = (validated as { errors: string[] }).errors
      return { isOk: false, error: `搜索索引校验失败：${errs.join('；')}` }
    }
    return { isOk: true, value: (validated as { value: I_DevServerWechatSearchResponse }).value }
  } catch (error) {
    const detail = error instanceof Error ? error.message : String(error)
    return { isOk: false, error: `拉取搜索索引失败（${detail}）` }
  }
}

/** 4. GET <baseUrl>/__expub__/wechat/articles/<articleId>.json（O(1) 精确直取单篇正文） */
export async function fetchDevServerWechatArticle({
  baseUrl,
  articleId,
  timeoutMs = 20_000,
}: {
  baseUrl: string
  articleId: string
  timeoutMs?: number
}): Promise<I_ClientResult<T_DevServerWechatArticlePayload>> {
  const url = buildDevServerUrl({ baseUrl, path: buildDevServerWechatArticlePath(articleId) })
  try {
    const response = await fetch(url, {
      cache: 'no-store',
      signal: AbortSignal.timeout(timeoutMs),
    })
    if (!response.ok) {
      const msg = await readErrorText(response)
      return { isOk: false, error: `拉取文章正文失败（${msg}）`, status: response.status }
    }
    const json: unknown = await response.json()
    const validated = validateDevServerWechatArticlePayload(json)
    if (!validated.isOk) {
      const errs = (validated as { errors: string[] }).errors
      return { isOk: false, error: `文章正文载荷校验失败：${errs.join('；')}` }
    }
    return { isOk: true, value: (validated as { value: T_DevServerWechatArticlePayload }).value }
  } catch (error) {
    const detail = error instanceof Error ? error.message : String(error)
    return { isOk: false, error: `拉取文章正文失败（${detail}）` }
  }
}
