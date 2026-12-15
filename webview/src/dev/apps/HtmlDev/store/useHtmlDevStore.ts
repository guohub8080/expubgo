/**
 * 微信高级开发 / 订阅源工作台状态（Jotai atoms，零 iframe 原生画布 + 静态兼容分页架构）。
 *
 * - 端点列表与选中端点持久化在 localStorage（前缀 html-dev.*）；
 * - 当前源的 `info.json`、分页拉取的 `articles`（按 id 自动去重）、按需懒加载的 `searchIndex`
 *   以及当前篇实时元数据均为纯内存运行态；
 * - XRay 数据通道直接复用宿主进程的 `xrayStore`。
 */
import { atom, useAtomValue, useSetAtom } from 'jotai'
import { atomWithStorage } from 'jotai/utils'
import { isNil, isNotNil } from 'es-toolkit/predicate'
import {
  createExPubArticleId,
  normalizeDevServerBaseUrl,
  type I_DevServerArticleMeta,
  type I_DevServerArticlePayloadMeta,
  type I_DevServerInfo,
  type I_DevServerSearchItem,
} from '@guohub8080/expub-tool/protocol'
import { ARTICLE_VIEWER_LAYOUT } from '@apps/ArticleViewer/store/useArticleViewerStore'

export const HTML_DEV_LAYOUT = {
  LIST_WIDTH: ARTICLE_VIEWER_LAYOUT.SIDE_LIST_WIDTH,
  INSPECTOR_WIDTH: ARTICLE_VIEWER_LAYOUT.ACTION_PANEL_WIDTH,
  PREVIEW_MIN_WIDTH: ARTICLE_VIEWER_LAYOUT.PREVIEW_MIN_WIDTH,
  PREVIEW_MAX_WIDTH: ARTICLE_VIEWER_LAYOUT.PREVIEW_MAX_WIDTH,
  LEFT_DRAWER_BREAKPOINT: ARTICLE_VIEWER_LAYOUT.LEFT_DRAWER_BREAKPOINT,
  RIGHT_DRAWER_BREAKPOINT: ARTICLE_VIEWER_LAYOUT.RIGHT_DRAWER_BREAKPOINT,
} as const

export type T_HtmlDevConnectionStatus =
  | 'disconnected'
  | 'connecting'
  | 'connected'
  | 'error'

/** 保存在 ExPubGo 里的目标开发服 / 订阅源端点（纯 HTTP/HTTPS 地址，无 Token） */
export interface I_HtmlDevEndpoint {
  id: string
  name: string
  baseUrl: string
  createdAt: number
  updatedAt: number
}

const st = <T,>(key: string, initialValue: T) =>
  atomWithStorage<T>(`html-dev.${key}`, initialValue)

// 持久化配置
export const htmlDevEndpointsAtom = st<I_HtmlDevEndpoint[]>('endpoints', [])
export const htmlDevActiveEndpointIdAtom = st<string | null>('activeEndpointId', null)

// 纯内存运行态
export const htmlDevConnectionStatusAtom = atom<T_HtmlDevConnectionStatus>('disconnected')
export const htmlDevConnectionErrorAtom = atom<string | null>(null as string | null)
export const htmlDevServerInfoAtom = atom<I_DevServerInfo | null>(null as I_DevServerInfo | null)
export const htmlDevArticlesAtom = atom<I_DevServerArticleMeta[]>([])
export const htmlDevLoadedPageCountAtom = atom<number>(0)
export const isHtmlDevLoadingMorePagesAtom = atom<boolean>(false)
export const htmlDevSearchIndexAtom = atom<I_DevServerSearchItem[] | null>(null as I_DevServerSearchItem[] | null)
export const isHtmlDevLoadingSearchIndexAtom = atom<boolean>(false)
export const isHtmlDevSearchIndexUnavailableAtom = atom<boolean>(false)
export const htmlDevLiveMetaAtom = atom<I_DevServerArticlePayloadMeta | null>(null as I_DevServerArticlePayloadMeta | null)
export const htmlDevReconnectNonceAtom = atom<number>(0)

/** 合并新拉取的分页文章列表（按 article.id 自动去重，兼容翻页中途远端新增文章引起的边界位移） */
export function mergeUniqueArticles(props: {
  existing: readonly I_DevServerArticleMeta[]
  incoming: readonly I_DevServerArticleMeta[]
}): I_DevServerArticleMeta[] {
  if (props.incoming.length === 0) return [...props.existing]
  const seen = new Set(props.existing.map((item) => item.id))
  const next = [...props.existing]
  for (const item of props.incoming) {
    if (!seen.has(item.id)) {
      seen.add(item.id)
      next.push(item)
    }
  }
  return next
}

export function useHtmlDevStore() {
  const endpoints = useAtomValue(htmlDevEndpointsAtom)
  const activeEndpointId = useAtomValue(htmlDevActiveEndpointIdAtom)
  const connectionStatus = useAtomValue(htmlDevConnectionStatusAtom)
  const connectionError = useAtomValue(htmlDevConnectionErrorAtom)
  const serverInfo = useAtomValue(htmlDevServerInfoAtom)
  const articles = useAtomValue(htmlDevArticlesAtom)
  const loadedPageCount = useAtomValue(htmlDevLoadedPageCountAtom)
  const isLoadingMorePages = useAtomValue(isHtmlDevLoadingMorePagesAtom)
  const searchIndex = useAtomValue(htmlDevSearchIndexAtom)
  const isLoadingSearchIndex = useAtomValue(isHtmlDevLoadingSearchIndexAtom)
  const isSearchIndexUnavailable = useAtomValue(isHtmlDevSearchIndexUnavailableAtom)
  const liveMeta = useAtomValue(htmlDevLiveMetaAtom)
  const reconnectNonce = useAtomValue(htmlDevReconnectNonceAtom)

  const setEndpoints = useSetAtom(htmlDevEndpointsAtom)
  const setActiveEndpointId = useSetAtom(htmlDevActiveEndpointIdAtom)
  const setConnectionStatus = useSetAtom(htmlDevConnectionStatusAtom)
  const setConnectionError = useSetAtom(htmlDevConnectionErrorAtom)
  const setServerInfo = useSetAtom(htmlDevServerInfoAtom)
  const setArticles = useSetAtom(htmlDevArticlesAtom)
  const setLoadedPageCount = useSetAtom(htmlDevLoadedPageCountAtom)
  const setIsLoadingMorePages = useSetAtom(isHtmlDevLoadingMorePagesAtom)
  const setSearchIndex = useSetAtom(htmlDevSearchIndexAtom)
  const setIsLoadingSearchIndex = useSetAtom(isHtmlDevLoadingSearchIndexAtom)
  const setIsSearchIndexUnavailable = useSetAtom(isHtmlDevSearchIndexUnavailableAtom)
  const setLiveMeta = useSetAtom(htmlDevLiveMetaAtom)
  const setReconnectNonce = useSetAtom(htmlDevReconnectNonceAtom)

  const triggerReconnect = () => setReconnectNonce((prev) => prev + 1)

  const upsertEndpoint = (input: {
    id?: string
    name: string
    baseUrl: string
  }): I_HtmlDevEndpoint => {
    const now = Date.now()
    const normalizedUrl = normalizeDevServerBaseUrl(input.baseUrl)
    const trimmedName = input.name.trim() !== '' ? input.name.trim() : normalizedUrl

    let saved: I_HtmlDevEndpoint | null = null
    setEndpoints((prev) => {
      const existing = isNotNil(input.id)
        ? prev.find((item) => item.id === input.id)
        : prev.find((item) => item.baseUrl === normalizedUrl)
      if (isNotNil(existing)) {
        const updated: I_HtmlDevEndpoint = {
          ...existing,
          name: trimmedName,
          baseUrl: normalizedUrl,
          updatedAt: now,
        }
        saved = updated
        return prev.map((item) => (item.id === existing.id ? updated : item))
      }
      const created: I_HtmlDevEndpoint = {
        id: isNotNil(input.id) && input.id.trim() !== '' ? input.id.trim() : createExPubArticleId(),
        name: trimmedName,
        baseUrl: normalizedUrl,
        createdAt: now,
        updatedAt: now,
      }
      saved = created
      return [created, ...prev]
    })

    if (isNil(saved)) {
      return {
        id: createExPubArticleId(),
        name: trimmedName,
        baseUrl: normalizedUrl,
        createdAt: now,
        updatedAt: now,
      }
    }
    return saved
  }

  const removeEndpoint = (id: string) => {
    setEndpoints((prev) => prev.filter((item) => item.id !== id))
    setActiveEndpointId((prev) => (prev === id ? null : prev))
  }

  const resetSessionState = () => {
    setConnectionStatus('disconnected')
    setConnectionError(null)
    setServerInfo(null)
    setArticles([])
    setLoadedPageCount(0)
    setIsLoadingMorePages(false)
    setSearchIndex(null)
    setIsLoadingSearchIndex(false)
    setIsSearchIndexUnavailable(false)
    setLiveMeta(null)
  }

  return {
    endpoints,
    activeEndpointId,
    connectionStatus,
    connectionError,
    serverInfo,
    articles,
    loadedPageCount,
    isLoadingMorePages,
    searchIndex,
    isLoadingSearchIndex,
    isSearchIndexUnavailable,
    liveMeta,
    reconnectNonce,
    setActiveEndpointId,
    setConnectionStatus,
    setConnectionError,
    setServerInfo,
    setArticles,
    setLoadedPageCount,
    setIsLoadingMorePages,
    setSearchIndex,
    setIsLoadingSearchIndex,
    setIsSearchIndexUnavailable,
    setLiveMeta,
    triggerReconnect,
    upsertEndpoint,
    removeEndpoint,
    resetSessionState,
  }
}
