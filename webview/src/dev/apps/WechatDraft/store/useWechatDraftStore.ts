/**
 * 微信草稿箱的状态（Jotai atoms）。布局形态与微信文章预览页同构：左列表 + 中预览 + 右信息栏。
 * 持久化的只有界面偏好（栏位开关、预览宽度、上次选的账号）；草稿数据是接口现拉的，纯内存。
 */
import { atom, useAtomValue, useSetAtom } from 'jotai'
import { atomWithStorage } from 'jotai/utils'
import type { I_WechatApiFailure } from '@dev/wechatApi'
import type { I_DraftDetail, I_DraftSummary } from '@dev/wechatApi'

/** 微信草稿箱布局常量 */
export const WECHAT_DRAFT_LAYOUT = {
  LIST_WIDTH: 320, // 左侧草稿列表宽度
  INFO_PANEL_WIDTH: 320, // 右侧信息栏宽度
  PREVIEW_DEFAULT_WIDTH: 480, // 预览宽度默认值（手机阅读宽度）
  PREVIEW_MIN_WIDTH: 320,
  PREVIEW_MAX_WIDTH: 650,
  // 三栏最小拼宽与文章预览页同一把尺子：低于左值列表走抽屉，低于右值信息栏也走抽屉
  LEFT_DRAWER_BREAKPOINT: 1340,
  RIGHT_DRAWER_BREAKPOINT: 1024,
} as const

// ────── 持久化字段 ──────
// 存储键是落盘标识：键跟着变，已存的设置会被重置。
// 读盘同步在首次取值时完成（getOnInit）：进页面第一帧就是上次选的账号，不闪「还没有添加账号」
const st = <T,>(key: string, def: T) => atomWithStorage<T>(`wechat-draft.${key}`, def, undefined, { getOnInit: true })

export const isShowDraftListAtom = st<boolean>('showList', true)
export const isShowInfoPanelAtom = st<boolean>('showPanel', true)
export const previewWidthAtom = st<number>('previewWidth', WECHAT_DRAFT_LAYOUT.PREVIEW_DEFAULT_WIDTH)
/** 上次选的公众号账号 id；或该账号已被移除时取第一个账号 */
export const activeAccountIdAtom = st<string | null>('accountId', null)

// ────── 纯内存字段 ──────
export const isMobileShowDraftListAtom = atom<boolean>(false)
export const isMobileShowInfoPanelAtom = atom<boolean>(false)

export type T_LoadStatus = 'idle' | 'loading' | 'ready' | 'error'

export interface I_DraftListState {
  status: T_LoadStatus
  items: I_DraftSummary[]
  /** 草稿总数（接口返回，含未加载的页） */
  totalCount: number
  /** 正在刷新第一页（已有内容时不清空，只转圈） */
  isRefreshing: boolean
  /** 正在取下一页 */
  isFetchingMore: boolean
  failure: I_WechatApiFailure | null
}

export type T_DraftDetailEntry =
  | { status: 'loading' }
  | { status: 'error'; failure: I_WechatApiFailure }
  | { status: 'ready'; detail: I_DraftDetail }

const INITIAL_DRAFT_LIST: I_DraftListState = { status: 'idle', items: [], totalCount: 0, isRefreshing: false, isFetchingMore: false, failure: null }

/** 列表的初始态（换账号时整体回到这里） */
export const WECHAT_DRAFT_LIST_INITIAL = INITIAL_DRAFT_LIST

/** 草稿列表（按账号整体重取，换账号即清空） */
export const draftListAtom = atom<I_DraftListState>(INITIAL_DRAFT_LIST)
/** 草稿详情缓存：mediaId → 状态（换账号即清空） */
export const draftDetailMapAtom = atom<Record<string, T_DraftDetailEntry>>({})
/** 多图文草稿里正在看第几篇（首篇为 0） */
export const viewedArticleIndexAtom = atom<number>(0)

// ────── write atoms（toggle 语义）──────
export const toggleDraftListAtom = atom(null, (get, set) => set(isShowDraftListAtom, !get(isShowDraftListAtom)))
export const toggleInfoPanelAtom = atom(null, (get, set) => set(isShowInfoPanelAtom, !get(isShowInfoPanelAtom)))

/** 消费侧薄 hook（组件只认这一个入口） */
export function useWechatDraftStore() {
  const isShowDraftList = useAtomValue(isShowDraftListAtom)
  const isShowInfoPanel = useAtomValue(isShowInfoPanelAtom)
  const isMobileShowDraftList = useAtomValue(isMobileShowDraftListAtom)
  const isMobileShowInfoPanel = useAtomValue(isMobileShowInfoPanelAtom)
  const previewWidth = useAtomValue(previewWidthAtom)
  const activeAccountId = useAtomValue(activeAccountIdAtom)
  const draftList = useAtomValue(draftListAtom)
  const draftDetailMap = useAtomValue(draftDetailMapAtom)
  const viewedArticleIndex = useAtomValue(viewedArticleIndexAtom)

  const toggleDraftList = useSetAtom(toggleDraftListAtom)
  const toggleInfoPanel = useSetAtom(toggleInfoPanelAtom)
  const setIsShowDraftList = useSetAtom(isShowDraftListAtom)
  const setIsShowInfoPanel = useSetAtom(isShowInfoPanelAtom)
  const setMobileDraftList = useSetAtom(isMobileShowDraftListAtom)
  const setMobileInfoPanel = useSetAtom(isMobileShowInfoPanelAtom)
  const setPreviewWidth = useSetAtom(previewWidthAtom)
  const setActiveAccountId = useSetAtom(activeAccountIdAtom)
  const setDraftList = useSetAtom(draftListAtom)
  const setDraftDetailMap = useSetAtom(draftDetailMapAtom)
  const setViewedArticleIndex = useSetAtom(viewedArticleIndexAtom)

  return {
    isShowDraftList,
    isShowInfoPanel,
    isMobileShowDraftList,
    isMobileShowInfoPanel,
    previewWidth,
    activeAccountId,
    draftList,
    draftDetailMap,
    viewedArticleIndex,

    toggleDraftList,
    toggleInfoPanel,
    setIsShowDraftList,
    setIsShowInfoPanel,
    setMobileDraftList,
    setMobileInfoPanel,
    setPreviewWidth,
    setActiveAccountId,
    setDraftList,
    setDraftDetailMap,
    setViewedArticleIndex,
  }
}
