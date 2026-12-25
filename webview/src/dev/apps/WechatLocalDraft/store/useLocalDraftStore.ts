/**
 * 本地草稿箱主状态（Jotai atoms，纯本地存储，零服务器 / 零 dev 依赖）。
 *
 * 每条草稿即一篇独立的静态 HTML（不区分单图文/多图文），挂在一个本地分组（groupId）下；
 * 右栏两枚 Tab 控制中栏形态：
 * - draft（草稿）：中栏显示 Monaco HTML 编辑器，直接编写静态 HTML；
 * - preview（预览）：中栏显示编译渲染后的微信预览画布。
 */
import { atom, useAtomValue, useSetAtom } from 'jotai'
import { atomWithStorage, createJSONStorage } from 'jotai/utils'
import { defaultTo } from 'es-toolkit/compat'
import { isNil, isNotNil } from 'es-toolkit/predicate'
import { createExPubArticleId } from '@guohub8080/expub-tool/protocol'
import { ARTICLE_VIEWER_LAYOUT } from '@apps/ArticleViewer/store/useArticleViewerStore'
import { DEFAULT_LOCAL_GROUP_ID } from './localGroupStore'
import {
  DEFAULT_LOCAL_EDITOR_THEME_ID,
  normalizeLocalEditorTheme,
  type T_LocalEditorThemeId,
} from '../utils/monacoThemes'

/** 三栏布局尺寸与抽屉断点（与原 ArticleViewer 100% 同源） */
export const WECHAT_LOCAL_DRAFT_LAYOUT = {
  LIST_WIDTH: ARTICLE_VIEWER_LAYOUT.SIDE_LIST_WIDTH,
  INSPECTOR_WIDTH: ARTICLE_VIEWER_LAYOUT.ACTION_PANEL_WIDTH,
  PREVIEW_MIN_WIDTH: ARTICLE_VIEWER_LAYOUT.PREVIEW_MIN_WIDTH,
  PREVIEW_MAX_WIDTH: ARTICLE_VIEWER_LAYOUT.PREVIEW_MAX_WIDTH,
  LEFT_DRAWER_BREAKPOINT: ARTICLE_VIEWER_LAYOUT.LEFT_DRAWER_BREAKPOINT,
  RIGHT_DRAWER_BREAKPOINT: ARTICLE_VIEWER_LAYOUT.RIGHT_DRAWER_BREAKPOINT,
} as const

/** 右栏双 Tab（同时决定中栏显示 Monaco 编辑器还是 HTML 预览画布） */
export type T_LocalDraftPanelTab = 'draft' | 'preview'

/** 一条纯本地静态 HTML 草稿 */
export interface I_LocalDraftItem {
  id: string
  /** 所属本地分组 ID（与云端公众号账号彻底解耦） */
  groupId: string
  title: string
  subtitle?: string
  author?: string
  /** 静态 HTML 正文源码 */
  html: string
  note?: string
  createdAt: number
  updatedAt: number
}

/** 供快速上手的静态 HTML 示例模板 */
export const STARTER_SAMPLE_HTML = `<section style="padding: 8px 0; box-sizing: border-box; max-width: 100% !important;">
  <section style="display: flex; justify-content: center; align-items: center; gap: 8px; padding: 10px 16px; margin: 0 0 16px 0; border-radius: 12px; background-color: #f0fdfa; border: 1px solid #99f6e4;">
    <span style="font-size: 13px; font-weight: 600; color: #0f766e; letter-spacing: 0.04em;">
      LOCAL DRAFT · 静态 HTML 模板
    </span>
  </section>
  <section style="padding: 18px 20px; border: 1px solid #e2e8f0; border-radius: 12px; background-color: #ffffff; box-sizing: border-box; max-width: 100% !important;">
    <p style="margin: 0 0 8px 0; font-size: 16px; font-weight: 600; color: #0f172a;">
      开始编写你的微信静态 HTML
    </p>
    <p style="margin: 0; font-size: 14px; line-height: 1.75; color: #475569;">
      在「草稿」Tab 中直接使用 Monaco 编辑器编辑 HTML，切换到「预览」Tab 即可查看渲染效果并一键复制富文本。
    </p>
  </section>
</section>
`

const st = <T,>(key: string, initialValue: T) =>
  atomWithStorage<T>(
    `wechat-local-draft.${key}`,
    initialValue,
    createJSONStorage<T>(() => localStorage),
    { getOnInit: true },
  )

export const wechatLocalDraftItemsAtom = st<I_LocalDraftItem[]>('items', [])
export const isShowLocalDraftListAtom = st<boolean>('showList', true)
export const isShowLocalDraftInspectorAtom = st<boolean>('showInspector', true)
export const localDraftPanelTabAtom = st<T_LocalDraftPanelTab>('panelTab2', 'draft')
export const localDraftSectionCollapsedAtom = st<Record<string, boolean>>('sectionCollapsed', {})
export const localDraftEditorWordWrapAtom = st<boolean>('editorWordWrap', true)
export const localDraftEditorFontSizeAtom = st<number>('editorFontSize', 13)
export const localDraftEditorThemeAtom = st<T_LocalEditorThemeId>(
  'editorTheme',
  DEFAULT_LOCAL_EDITOR_THEME_ID,
)

// 纯内存抽屉开关
export const isMobileShowLocalDraftListAtom = atom<boolean>(false)
export const isMobileShowLocalDraftInspectorAtom = atom<boolean>(false)

/** 安全读取条目的静态 HTML（兼容可能残留的旧结构） */
export function resolveDraftHtml(item: I_LocalDraftItem | undefined): string {
  if (isNil(item)) return ''
  return defaultTo(item.html, '')
}

export function useWechatLocalDraftStore() {
  const items = useAtomValue(wechatLocalDraftItemsAtom)
  const setItems = useSetAtom(wechatLocalDraftItemsAtom)
  const isShowList = useAtomValue(isShowLocalDraftListAtom)
  const isShowInspector = useAtomValue(isShowLocalDraftInspectorAtom)
  const rawPanelTab = useAtomValue(localDraftPanelTabAtom)
  const panelTab: T_LocalDraftPanelTab = rawPanelTab === 'preview' ? 'preview' : 'draft'
  const sectionCollapsed = useAtomValue(localDraftSectionCollapsedAtom)
  const isEditorWordWrap = useAtomValue(localDraftEditorWordWrapAtom)
  const editorFontSize = useAtomValue(localDraftEditorFontSizeAtom)
  const editorTheme = normalizeLocalEditorTheme(useAtomValue(localDraftEditorThemeAtom))
  const isMobileShowList = useAtomValue(isMobileShowLocalDraftListAtom)
  const isMobileShowInspector = useAtomValue(isMobileShowLocalDraftInspectorAtom)

  const setIsShowList = useSetAtom(isShowLocalDraftListAtom)
  const setIsShowInspector = useSetAtom(isShowLocalDraftInspectorAtom)
  const setPanelTab = useSetAtom(localDraftPanelTabAtom)
  const setSectionCollapsed = useSetAtom(localDraftSectionCollapsedAtom)
  const setIsEditorWordWrap = useSetAtom(localDraftEditorWordWrapAtom)
  const setEditorFontSize = useSetAtom(localDraftEditorFontSizeAtom)
  const setEditorTheme = useSetAtom(localDraftEditorThemeAtom)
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
    id?: string
    groupId?: string
    title?: string
    subtitle?: string
    author?: string
    html?: string
    isStarterSample?: boolean
  }): I_LocalDraftItem => {
    const now = Date.now()
    const rawTitle = isNotNil(input?.title) ? input.title.trim() : ''
    const rawSubtitle = isNotNil(input?.subtitle) ? input.subtitle.trim() : ''
    const rawAuthor = isNotNil(input?.author) ? input.author.trim() : ''
    const html = isNotNil(input?.html)
      ? input.html
      : input?.isStarterSample === true
        ? STARTER_SAMPLE_HTML
        : ''

    const item: I_LocalDraftItem = {
      id: isNotNil(input?.id) && input.id.trim() !== '' ? input.id.trim() : createExPubArticleId(),
      groupId: defaultTo(input?.groupId, DEFAULT_LOCAL_GROUP_ID),
      title: rawTitle !== '' ? rawTitle : input?.isStarterSample === true ? '静态 HTML 示例' : '未命名本地草稿',
      ...(rawSubtitle !== '' ? { subtitle: rawSubtitle } : {}),
      ...(rawAuthor !== '' ? { author: rawAuthor } : {}),
      html,
      createdAt: now,
      updatedAt: now,
    }
    setItems((prev) => [item, ...prev])
    return item
  }

  const updateDraft = (
    id: string,
    patch: Partial<Pick<I_LocalDraftItem, 'groupId' | 'title' | 'subtitle' | 'author' | 'html' | 'note'>>,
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
    panelTab,
    sectionCollapsed,
    isEditorWordWrap,
    editorFontSize,
    editorTheme,
    isMobileShowList,
    isMobileShowInspector,
    setIsShowList,
    setIsShowInspector,
    setPanelTab,
    toggleDraftSection,
    setIsEditorWordWrap,
    setEditorFontSize,
    setEditorTheme,
    setMobileList,
    setMobileInspector,
    toggleList,
    toggleInspector,
    createDraft,
    updateDraft,
    removeDraft,
    reassignGroupDrafts,
  }
}
