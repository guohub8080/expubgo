/**
 * 本地草稿箱主状态（Jotai atoms，纯本地 JSON 存储，零服务器 / 零 dev 依赖）。
 *
 * 每条草稿是一篇独立静态文档（不区分单图文/多图文），挂在一个本地分组（groupId）下；
 * 正文以结构化 JSON 节点树（nodes: T_DraftTreeNode[]）为单一真相源，随时编译为标准静态 HTML。
 */
import { atom, useAtomValue, useSetAtom } from 'jotai'
import { atomWithStorage } from 'jotai/utils'
import { defaultTo } from 'es-toolkit/compat'
import { isFunction, isNil, isNotNil } from 'es-toolkit/predicate'
import {
  createExPubArticleId,
  type I_WechatArticle,
  type I_WechatCover,
} from '@guohub8080/expub-tool/protocol'
import { ARTICLE_VIEWER_LAYOUT } from '@apps/ArticleViewer/store/useArticleViewerStore'
import { getDayjs } from '@dev/utils/utDateTime/exDayjs'
import {
  createStarterSampleNodes,
  draftNodesToStaticHtmlBody,
  htmlStringToDraftNodes,
  type T_DraftTreeNode,
} from '../model/nodeTree'
import { DEFAULT_LOCAL_GROUP_ID } from './localGroupStore'

/** 三栏布局尺寸与抽屉断点（与原 ArticleViewer 100% 同源） */
export const WECHAT_LOCAL_DRAFT_LAYOUT = {
  LIST_WIDTH: ARTICLE_VIEWER_LAYOUT.SIDE_LIST_WIDTH,
  INSPECTOR_WIDTH: ARTICLE_VIEWER_LAYOUT.ACTION_PANEL_WIDTH,
  PREVIEW_MIN_WIDTH: ARTICLE_VIEWER_LAYOUT.PREVIEW_MIN_WIDTH,
  PREVIEW_MAX_WIDTH: ARTICLE_VIEWER_LAYOUT.PREVIEW_MAX_WIDTH,
  LEFT_DRAWER_BREAKPOINT: ARTICLE_VIEWER_LAYOUT.LEFT_DRAWER_BREAKPOINT,
  RIGHT_DRAWER_BREAKPOINT: ARTICLE_VIEWER_LAYOUT.RIGHT_DRAWER_BREAKPOINT,
} as const

export type T_LocalDraftLeftMode = 'drafts' | 'outline'
export type T_LocalDraftPanelTab = 'node' | 'draft' | 'preview'

/** 一条纯本地静态 JSON 草稿 */
export interface I_LocalDraftItem {
  id: string
  /** 所属本地分组 ID（取消旧 publisher 概念） */
  groupId: string
  title: string
  subtitle?: string
  author?: string
  tag?: string[]
  cover?: I_WechatCover
  /** 正文 JSON 节点树（单一真相源） */
  nodes: T_DraftTreeNode[]
  note?: string
  createdAt: number
  updatedAt: number
}

const st = <T,>(key: string, initialValue: T) =>
  atomWithStorage<T>(`wechat-local-draft.${key}`, initialValue, void 0, { getOnInit: true })

export const wechatLocalDraftItemsAtom = st<I_LocalDraftItem[]>('items', [])
export const isShowLocalDraftListAtom = st<boolean>('showList', true)
export const isShowLocalDraftInspectorAtom = st<boolean>('showInspector', true)
export const localDraftLeftModeAtom = st<T_LocalDraftLeftMode>('leftMode', 'drafts')
export const localDraftPanelTabAtom = st<T_LocalDraftPanelTab>('panelTab', 'node')
export const isVisualSelectModeAtom = st<boolean>('visualSelect', true)
export const localDraftSectionCollapsedAtom = st<Record<string, boolean>>('sectionCollapsed', {})

// 纯内存交互态
const NO_NODE_ID: string | null = null
export const selectedDraftNodeIdAtom = atom<string | null>(NO_NODE_ID)
export const isMobileShowLocalDraftListAtom = atom<boolean>(false)
export const isMobileShowLocalDraftInspectorAtom = atom<boolean>(false)

function nextDraftId(): string {
  if (isNotNil(globalThis.crypto) && isFunction(globalThis.crypto.randomUUID)) {
    return createExPubArticleId()
  }
  return createExPubArticleId()
}

/** 转为标准 @guohub8080/expub-tool/protocol I_WechatArticle 对象（用于导出/对接云端） */
export function toWechatArticleJson(item: I_LocalDraftItem): I_WechatArticle {
  return {
    id: item.id,
    title: item.title.trim() !== '' ? item.title.trim() : '未命名本地草稿',
    stamp: getDayjs(item.updatedAt).format('YYYY-MM-DD HH:mm:ss'),
    ...(isNotNil(item.subtitle) && item.subtitle.trim() !== '' ? { subtitle: item.subtitle.trim() } : {}),
    ...(isNotNil(item.author) && item.author.trim() !== '' ? { author: item.author.trim() } : {}),
    ...(isNotNil(item.tag) && item.tag.length > 0 ? { tag: item.tag } : {}),
    ...(isNotNil(item.cover) && item.cover.url.trim() !== '' ? { cover: item.cover } : {}),
    jsx: draftNodesToStaticHtmlBody(item.nodes),
  }
}

export function useWechatLocalDraftStore() {
  const items = useAtomValue(wechatLocalDraftItemsAtom)
  const setItems = useSetAtom(wechatLocalDraftItemsAtom)
  const isShowList = useAtomValue(isShowLocalDraftListAtom)
  const isShowInspector = useAtomValue(isShowLocalDraftInspectorAtom)
  const leftMode = useAtomValue(localDraftLeftModeAtom)
  const panelTab = useAtomValue(localDraftPanelTabAtom)
  const isVisualSelect = useAtomValue(isVisualSelectModeAtom)
  const sectionCollapsed = useAtomValue(localDraftSectionCollapsedAtom)
  const selectedNodeId = useAtomValue(selectedDraftNodeIdAtom)
  const isMobileShowList = useAtomValue(isMobileShowLocalDraftListAtom)
  const isMobileShowInspector = useAtomValue(isMobileShowLocalDraftInspectorAtom)

  const setIsShowList = useSetAtom(isShowLocalDraftListAtom)
  const setIsShowInspector = useSetAtom(isShowLocalDraftInspectorAtom)
  const setLeftMode = useSetAtom(localDraftLeftModeAtom)
  const setPanelTab = useSetAtom(localDraftPanelTabAtom)
  const setIsVisualSelect = useSetAtom(isVisualSelectModeAtom)
  const setSectionCollapsed = useSetAtom(localDraftSectionCollapsedAtom)
  const setSelectedNodeId = useSetAtom(selectedDraftNodeIdAtom)
  const setMobileList = useSetAtom(isMobileShowLocalDraftListAtom)
  const setMobileInspector = useSetAtom(isMobileShowLocalDraftInspectorAtom)

  const toggleList = () => setIsShowList((prev) => !prev)
  const toggleInspector = () => setIsShowInspector((prev) => !prev)

  const toggleDraftSection = ({ key, isDefaultCollapsed }: { key: string; isDefaultCollapsed: boolean }) => {
    setSectionCollapsed((prev) => ({
      ...prev,
      [key]: !defaultTo(prev[key], isDefaultCollapsed),
    }))
  }

  const createDraft = (input?: {
    groupId?: string
    title?: string
    subtitle?: string
    author?: string
    nodes?: T_DraftTreeNode[]
    html?: string
    isStarterSample?: boolean
  }): I_LocalDraftItem => {
    const now = Date.now()
    let nodes: T_DraftTreeNode[] = []
    if (isNotNil(input?.nodes)) {
      nodes = input.nodes
    } else if (isNotNil(input?.html) && input.html.trim() !== '') {
      nodes = htmlStringToDraftNodes(input.html)
    } else if (input?.isStarterSample === true) {
      nodes = createStarterSampleNodes()
    }
    const rawTitle = isNotNil(input?.title) ? input.title.trim() : ''
    const rawSubtitle = isNotNil(input?.subtitle) ? input.subtitle.trim() : ''
    const rawAuthor = isNotNil(input?.author) ? input.author.trim() : ''

    const item: I_LocalDraftItem = {
      id: nextDraftId(),
      groupId: defaultTo(input?.groupId, DEFAULT_LOCAL_GROUP_ID),
      title: rawTitle !== '' ? rawTitle : input?.isStarterSample === true ? '本地拖拽排版示例' : '未命名本地草稿',
      ...(rawSubtitle !== '' ? { subtitle: rawSubtitle } : {}),
      ...(rawAuthor !== '' ? { author: rawAuthor } : {}),
      nodes,
      createdAt: now,
      updatedAt: now,
    }
    setItems((prev) => [item, ...prev])
    return item
  }

  const updateDraft = (
    id: string,
    patch: Partial<Pick<I_LocalDraftItem, 'groupId' | 'title' | 'subtitle' | 'author' | 'tag' | 'cover' | 'nodes' | 'note'>>,
  ) => {
    setItems((prev) =>
      prev.map((item) =>
        item.id === id
          ? {
              ...item,
              ...patch,
              updatedAt: Date.now(),
            }
          : item,
      ),
    )
  }

  const updateDraftNodes = (id: string, updater: (prev: T_DraftTreeNode[]) => T_DraftTreeNode[]) => {
    setItems((prev) =>
      prev.map((item) => {
        if (item.id !== id) return item
        const nextNodes = updater(item.nodes)
        if (nextNodes === item.nodes) return item
        return {
          ...item,
          nodes: nextNodes,
          updatedAt: Date.now(),
        }
      }),
    )
  }

  const removeDraft = (id: string) => {
    setItems((prev) => prev.filter((item) => item.id !== id))
    setSelectedNodeId(null)
  }

  /** 分组删除时，将该分组下的草稿平滑归并回默认分组，不丢任何用户数据 */
  const reassignGroupDrafts = ({ fromGroupId, toGroupId }: { fromGroupId: string; toGroupId: string }) => {
    setItems((prev) =>
      prev.map((item) =>
        item.groupId === fromGroupId ? { ...item, groupId: toGroupId, updatedAt: Date.now() } : item,
      ),
    )
  }

  return {
    items,
    isShowList,
    isShowInspector,
    leftMode,
    panelTab,
    isVisualSelect,
    sectionCollapsed,
    selectedNodeId,
    isMobileShowList,
    isMobileShowInspector,
    setIsShowList,
    setIsShowInspector,
    setLeftMode,
    setPanelTab,
    setIsVisualSelect,
    toggleDraftSection,
    setSelectedNodeId,
    setMobileList,
    setMobileInspector,
    toggleList,
    toggleInspector,
    createDraft,
    updateDraft,
    updateDraftNodes,
    removeDraft,
    reassignGroupDrafts,
  }
}

/** 根据草稿对象回填缺失字段（兜底防御旧结构） */
export function ensureDraftNodes(item: I_LocalDraftItem | undefined): T_DraftTreeNode[] {
  if (isNil(item) || !Array.isArray(item.nodes)) return []
  return item.nodes
}
