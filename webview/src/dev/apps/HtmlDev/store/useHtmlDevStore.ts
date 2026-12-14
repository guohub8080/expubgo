/**
 * html-dev 高级开发工作台状态（Jotai atoms）。
 *
 * - 端点列表与面板布局持久化在 localStorage（前缀 html-dev.*）；
 * - 连接态、SSE 推送的条目列表、编译诊断与跨 iframe 同步的 XRay 条目均为纯内存运行态。
 */
import { atom, useAtomValue, useSetAtom } from 'jotai'
import { atomWithStorage } from 'jotai/utils'
import { defaultTo } from 'es-toolkit/compat'
import { isNil, isNotNil } from 'es-toolkit/predicate'
import {
  createExPubArticleId,
  normalizeDevServerBaseUrl,
  type I_ArticleMeta,
  type I_DevServerBuildError,
  type I_DevServerEntry,
  type I_DevServerGroup,
  type I_DevServerInfo,
  type T_DevServerBuildStatus,
} from '@guohub8080/expub-tool/protocol'
import type { I_XrayEntry } from '@guohub8080/expub-tool/xray'
import { ARTICLE_VIEWER_LAYOUT } from '@apps/ArticleViewer/store/useArticleViewerStore'

export const HTML_DEV_LAYOUT = {
  LIST_WIDTH: ARTICLE_VIEWER_LAYOUT.SIDE_LIST_WIDTH,
  INSPECTOR_WIDTH: ARTICLE_VIEWER_LAYOUT.ACTION_PANEL_WIDTH,
  PREVIEW_MIN_WIDTH: ARTICLE_VIEWER_LAYOUT.PREVIEW_MIN_WIDTH,
  PREVIEW_MAX_WIDTH: ARTICLE_VIEWER_LAYOUT.PREVIEW_MAX_WIDTH,
  LEFT_DRAWER_BREAKPOINT: ARTICLE_VIEWER_LAYOUT.LEFT_DRAWER_BREAKPOINT,
  RIGHT_DRAWER_BREAKPOINT: ARTICLE_VIEWER_LAYOUT.RIGHT_DRAWER_BREAKPOINT,
} as const

export type T_HtmlDevPanelTab = 'preview' | 'xray'

export type T_HtmlDevConnectionStatus =
  | 'disconnected'
  | 'connecting'
  | 'connected'
  | 'reconnecting'
  | 'error'

/** 保存在 ExPubGo 里的目标开发服务器端点 */
export interface I_HtmlDevEndpoint {
  id: string
  name: string
  baseUrl: string
  token?: string
  createdAt: number
  updatedAt: number
}

export interface I_HtmlDevBuildState {
  status: T_DevServerBuildStatus
  entryId?: string
  error?: I_DevServerBuildError
}

const st = <T,>(key: string, initialValue: T) =>
  atomWithStorage<T>(`html-dev.${key}`, initialValue)

// 持久化配置
export const htmlDevEndpointsAtom = st<I_HtmlDevEndpoint[]>('endpoints', [])
export const htmlDevActiveEndpointIdAtom = st<string | null>('activeEndpointId', null)
export const isShowHtmlDevListAtom = st<boolean>('showList', true)
export const isShowHtmlDevInspectorAtom = st<boolean>('showInspector', true)
export const htmlDevPanelTabAtom = st<T_HtmlDevPanelTab>('panelTab', 'preview')
export const htmlDevSectionCollapsedAtom = st<Record<string, boolean>>('sectionCollapsed', {})

// 纯内存运行态
export const htmlDevConnectionStatusAtom = atom<T_HtmlDevConnectionStatus>('disconnected')
export const htmlDevConnectionErrorAtom = atom<string | null>(null as string | null)
export const htmlDevServerInfoAtom = atom<I_DevServerInfo | null>(null as I_DevServerInfo | null)
export const htmlDevGroupsAtom = atom<I_DevServerGroup[]>([])
export const htmlDevEntriesAtom = atom<I_DevServerEntry[]>([])
export const htmlDevTicketAtom = atom<string | null>(null as string | null)
export const htmlDevBuildStateAtom = atom<I_HtmlDevBuildState>({ status: 'idle' })
export const htmlDevXrayEntriesAtom = atom<I_XrayEntry[]>([])
export const htmlDevLiveMetaAtom = atom<I_ArticleMeta | null>(null as I_ArticleMeta | null)
export const htmlDevIframeHeightAtom = atom<number>(520)
export const htmlDevRefreshNonceAtom = atom<number>(0)
export const htmlDevReconnectNonceAtom = atom<number>(0)
export const isMobileShowHtmlDevListAtom = atom<boolean>(false)
export const isMobileShowHtmlDevInspectorAtom = atom<boolean>(false)

export function useHtmlDevStore() {
  const endpoints = useAtomValue(htmlDevEndpointsAtom)
  const activeEndpointId = useAtomValue(htmlDevActiveEndpointIdAtom)
  const isShowList = useAtomValue(isShowHtmlDevListAtom)
  const isShowInspector = useAtomValue(isShowHtmlDevInspectorAtom)
  const rawTab = useAtomValue(htmlDevPanelTabAtom)
  const panelTab: T_HtmlDevPanelTab = rawTab === 'xray' ? 'xray' : 'preview'
  const sectionCollapsed = useAtomValue(htmlDevSectionCollapsedAtom)

  const connectionStatus = useAtomValue(htmlDevConnectionStatusAtom)
  const connectionError = useAtomValue(htmlDevConnectionErrorAtom)
  const serverInfo = useAtomValue(htmlDevServerInfoAtom)
  const groups = useAtomValue(htmlDevGroupsAtom)
  const entries = useAtomValue(htmlDevEntriesAtom)
  const ticket = useAtomValue(htmlDevTicketAtom)
  const buildState = useAtomValue(htmlDevBuildStateAtom)
  const xrayEntries = useAtomValue(htmlDevXrayEntriesAtom)
  const liveMeta = useAtomValue(htmlDevLiveMetaAtom)
  const iframeHeight = useAtomValue(htmlDevIframeHeightAtom)
  const refreshNonce = useAtomValue(htmlDevRefreshNonceAtom)
  const reconnectNonce = useAtomValue(htmlDevReconnectNonceAtom)
  const isMobileShowList = useAtomValue(isMobileShowHtmlDevListAtom)
  const isMobileShowInspector = useAtomValue(isMobileShowHtmlDevInspectorAtom)

  const setEndpoints = useSetAtom(htmlDevEndpointsAtom)
  const setActiveEndpointId = useSetAtom(htmlDevActiveEndpointIdAtom)
  const setIsShowList = useSetAtom(isShowHtmlDevListAtom)
  const setIsShowInspector = useSetAtom(isShowHtmlDevInspectorAtom)
  const setPanelTab = useSetAtom(htmlDevPanelTabAtom)
  const setSectionCollapsed = useSetAtom(htmlDevSectionCollapsedAtom)

  const setConnectionStatus = useSetAtom(htmlDevConnectionStatusAtom)
  const setConnectionError = useSetAtom(htmlDevConnectionErrorAtom)
  const setServerInfo = useSetAtom(htmlDevServerInfoAtom)
  const setGroups = useSetAtom(htmlDevGroupsAtom)
  const setEntries = useSetAtom(htmlDevEntriesAtom)
  const setTicket = useSetAtom(htmlDevTicketAtom)
  const setBuildState = useSetAtom(htmlDevBuildStateAtom)
  const setXrayEntries = useSetAtom(htmlDevXrayEntriesAtom)
  const setLiveMeta = useSetAtom(htmlDevLiveMetaAtom)
  const setIframeHeight = useSetAtom(htmlDevIframeHeightAtom)
  const setRefreshNonce = useSetAtom(htmlDevRefreshNonceAtom)
  const setReconnectNonce = useSetAtom(htmlDevReconnectNonceAtom)
  const setMobileList = useSetAtom(isMobileShowHtmlDevListAtom)
  const setMobileInspector = useSetAtom(isMobileShowHtmlDevInspectorAtom)

  const toggleList = () => setIsShowList((prev) => !prev)
  const toggleInspector = () => setIsShowInspector((prev) => !prev)
  const triggerRefresh = () => setRefreshNonce((prev) => prev + 1)
  const triggerReconnect = () => setReconnectNonce((prev) => prev + 1)

  const toggleSection = ({ key, isDefaultCollapsed }: { key: string; isDefaultCollapsed: boolean }) => {
    setSectionCollapsed((prev) => ({
      ...prev,
      [key]: !defaultTo(prev[key], isDefaultCollapsed),
    }))
  }

  const upsertEndpoint = (input: {
    id?: string
    name: string
    baseUrl: string
    token?: string
  }): I_HtmlDevEndpoint => {
    const now = Date.now()
    const normalizedUrl = normalizeDevServerBaseUrl(input.baseUrl)
    const trimmedName = input.name.trim() !== '' ? input.name.trim() : normalizedUrl
    const trimmedToken = isNotNil(input.token) && input.token.trim() !== '' ? input.token.trim() : void 0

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
          token: trimmedToken,
          updatedAt: now,
        }
        saved = updated
        return prev.map((item) => (item.id === existing.id ? updated : item))
      }
      const created: I_HtmlDevEndpoint = {
        id: isNotNil(input.id) && input.id.trim() !== '' ? input.id.trim() : createExPubArticleId(),
        name: trimmedName,
        baseUrl: normalizedUrl,
        token: trimmedToken,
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
        token: trimmedToken,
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
    setGroups([])
    setEntries([])
    setTicket(null)
    setBuildState({ status: 'idle' })
    setXrayEntries([])
    setLiveMeta(null)
  }

  return {
    endpoints,
    activeEndpointId,
    isShowList,
    isShowInspector,
    panelTab,
    sectionCollapsed,
    connectionStatus,
    connectionError,
    serverInfo,
    groups,
    entries,
    ticket,
    buildState,
    xrayEntries,
    liveMeta,
    iframeHeight,
    refreshNonce,
    reconnectNonce,
    isMobileShowList,
    isMobileShowInspector,
    setActiveEndpointId,
    setIsShowList,
    setIsShowInspector,
    setPanelTab,
    toggleList,
    toggleInspector,
    toggleSection,
    setConnectionStatus,
    setConnectionError,
    setServerInfo,
    setGroups,
    setEntries,
    setTicket,
    setBuildState,
    setXrayEntries,
    setLiveMeta,
    setIframeHeight,
    triggerRefresh,
    triggerReconnect,
    setMobileList,
    setMobileInspector,
    upsertEndpoint,
    removeEndpoint,
    resetSessionState,
  }
}
