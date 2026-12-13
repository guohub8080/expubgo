/**
 * 本地草稿箱状态（Jotai atoms，纯本地落盘）。
 *
 * 领域模型按条目组织：不区分单图文/多图文推送，一条记录即一篇独立的静态 HTML。
 * 布局常量沿用文章预览页 / 微信云端草稿箱的同一套分栏尺寸，三页体验保持一致。
 */
import { atom, useAtomValue, useSetAtom } from 'jotai'
import { atomWithStorage } from 'jotai/utils'
import { ARTICLE_VIEWER_LAYOUT } from '@apps/ArticleViewer/store/useArticleViewerStore'

/** 三栏布局尺寸与抽屉断点（与文章预览页 / 微信云端草稿箱同源） */
export const LOCAL_DRAFT_LAYOUT = {
  LIST_WIDTH: ARTICLE_VIEWER_LAYOUT.SIDE_LIST_WIDTH,
  INSPECTOR_WIDTH: ARTICLE_VIEWER_LAYOUT.ACTION_PANEL_WIDTH,
  PREVIEW_MIN_WIDTH: ARTICLE_VIEWER_LAYOUT.PREVIEW_MIN_WIDTH,
  PREVIEW_MAX_WIDTH: ARTICLE_VIEWER_LAYOUT.PREVIEW_MAX_WIDTH,
  LEFT_DRAWER_BREAKPOINT: ARTICLE_VIEWER_LAYOUT.LEFT_DRAWER_BREAKPOINT,
  RIGHT_DRAWER_BREAKPOINT: ARTICLE_VIEWER_LAYOUT.RIGHT_DRAWER_BREAKPOINT,
} as const

/** 一条本地草稿：一个独立的静态 HTML 条目 */
export interface I_LocalDraftItem {
  id: string
  /** 条目标题 */
  title: string
  /** 静态 HTML 正文源码 */
  html: string
  /** 可选备注（来源、标签、待办等） */
  note?: string
  /** 创建时间（毫秒时间戳） */
  createdAt: number
  /** 最近更新时间（毫秒时间戳） */
  updatedAt: number
}

const st = <T,>(key: string, initialValue: T) =>
  atomWithStorage<T>(`local-draft.${key}`, initialValue, void 0, { getOnInit: true })

/** 全部本地草稿条目（持久化于本机 localStorage，后续可无缝迁移到 IndexedDB / 桌面目录） */
export const localDraftItemsAtom = st<I_LocalDraftItem[]>('items', [])

/** 栏位显示偏好 */
export const isShowLocalDraftListAtom = st<boolean>('showList', true)
export const isShowLocalDraftInspectorAtom = st<boolean>('showInspector', true)

/** 窄屏抽屉开关（纯内存） */
export const isMobileShowLocalDraftListAtom = atom<boolean>(false)
export const isMobileShowLocalDraftInspectorAtom = atom<boolean>(false)

export function useLocalDraftStore() {
  const items = useAtomValue(localDraftItemsAtom)
  const setItems = useSetAtom(localDraftItemsAtom)
  const isShowList = useAtomValue(isShowLocalDraftListAtom)
  const isShowInspector = useAtomValue(isShowLocalDraftInspectorAtom)
  const isMobileShowList = useAtomValue(isMobileShowLocalDraftListAtom)
  const isMobileShowInspector = useAtomValue(isMobileShowLocalDraftInspectorAtom)

  const setIsShowList = useSetAtom(isShowLocalDraftListAtom)
  const setIsShowInspector = useSetAtom(isShowLocalDraftInspectorAtom)
  const setMobileList = useSetAtom(isMobileShowLocalDraftListAtom)
  const setMobileInspector = useSetAtom(isMobileShowLocalDraftInspectorAtom)

  const toggleList = () => setIsShowList((prev) => !prev)
  const toggleInspector = () => setIsShowInspector((prev) => !prev)

  const createDraft = (initial?: { title?: string; html?: string; note?: string }): I_LocalDraftItem => {
    const now = Date.now()
    const item: I_LocalDraftItem = {
      id: crypto.randomUUID(),
      title: initial?.title?.trim() ? initial.title.trim() : '未命名本地草稿',
      html: initial?.html ? initial.html : '',
      ...(initial?.note?.trim() ? { note: initial.note.trim() } : {}),
      createdAt: now,
      updatedAt: now,
    }
    setItems((prev) => [item, ...prev])
    return item
  }

  const updateDraft = (
    id: string,
    patch: Partial<Pick<I_LocalDraftItem, 'title' | 'html' | 'note'>>,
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

  const removeDraft = (id: string) => {
    setItems((prev) => prev.filter((item) => item.id !== id))
  }

  return {
    items,
    isShowList,
    isShowInspector,
    isMobileShowList,
    isMobileShowInspector,
    setIsShowList,
    setIsShowInspector,
    setMobileList,
    setMobileInspector,
    toggleList,
    toggleInspector,
    createDraft,
    updateDraft,
    removeDraft,
  }
}
