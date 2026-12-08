/**
 * 微信草稿箱的状态（Jotai atoms）。布局形态与微信文章预览页同构：左列表 + 中预览 + 右信息栏。
 * 持久化的只有界面偏好（栏位开关、上次选的账号）与写前快照；草稿数据是接口现拉的，纯内存。
 * 预览宽度、内边距、画布颜色不在这一份里——读的是文章预览页的预览设置，两页的分栏大小始终一致。
 *
 * 一条草稿 = 一次推送：里面的篇按顺序发出去。编排（调序 / 并入 / 移出 / 删除）没有单篇接口，
 * 只能「新建一条 + 删旧的」，所以编排先记在内存里（编排稿），点了同步才真的重建。
 */
import { atom, useAtomValue, useSetAtom } from 'jotai'
import { atomWithStorage } from 'jotai/utils'
import { defaultTo, isArray } from 'es-toolkit/compat'
import { isNil } from 'es-toolkit/predicate'
import { activeWechatAccountIdAtom } from '@apps/WechatSettings/store/configStore'
import { ARTICLE_VIEWER_LAYOUT } from '@apps/ArticleViewer/store/useArticleViewerStore'
import type { I_DraftArticle, I_DraftArticleFields, I_DraftCrop, I_WechatApiFailure } from '@dev/wechatApi'
import type { I_DraftDetail, I_DraftSummary } from '@dev/wechatApi'

/**
 * 微信草稿箱布局常量：取自文章预览页的那一套，这一页的分栏大小照它来，不另起一套
 * （两处各写一份时走过样：中栏默认 480，对文章预览页的 650）。
 * 低于左断点列表走抽屉，低于右断点信息栏也走抽屉
 */
export const WECHAT_DRAFT_LAYOUT = {
  LIST_WIDTH: ARTICLE_VIEWER_LAYOUT.SIDE_LIST_WIDTH, // 左侧草稿列表宽度
  INFO_PANEL_WIDTH: ARTICLE_VIEWER_LAYOUT.ACTION_PANEL_WIDTH, // 右侧信息栏宽度
  PREVIEW_MIN_WIDTH: ARTICLE_VIEWER_LAYOUT.PREVIEW_MIN_WIDTH,
  PREVIEW_MAX_WIDTH: ARTICLE_VIEWER_LAYOUT.PREVIEW_MAX_WIDTH,
  LEFT_DRAWER_BREAKPOINT: ARTICLE_VIEWER_LAYOUT.LEFT_DRAWER_BREAKPOINT,
  RIGHT_DRAWER_BREAKPOINT: ARTICLE_VIEWER_LAYOUT.RIGHT_DRAWER_BREAKPOINT,
} as const

/** 新推送在编排稿里的键：草稿还没建出来，地址段也用它 */
export const NEW_PUSH_KEY = 'new'

// ────── 持久化字段 ──────
// 存储键是落盘标识：键跟着变，已存的设置会被重置。
// 读盘同步在首次取值时完成（getOnInit）：进页面第一帧就是上次选的账号，不闪「还没有添加账号」
const st = <T,>(key: string, def: T) => atomWithStorage<T>(`wechat-draft.${key}`, def, undefined, { getOnInit: true })

export const isShowDraftListAtom = st<boolean>('showList', true)
export const isShowInfoPanelAtom = st<boolean>('showPanel', true)

/** 右栏停在哪个 Tab：草稿（篇目与同步）/ 文章（正在看的那一篇）。与文章预览页的右栏一样，记在界面偏好里 */
export type T_InfoPanelTab = 'draft' | 'article'
export const infoPanelTabAtom = st<T_InfoPanelTab>('infoTab', 'draft')
/** 右栏各区块收起没有（键 = 区块名）：记下的是点过的，没记的区块按各自的缺省来 */
export const infoBlockCollapsedAtom = st<Record<string, boolean>>('infoBlockCollapsed', {})
/** 上次选的公众号账号 id（与素材库共用，定义在账号配置那一侧） */
export const activeAccountIdAtom = activeWechatAccountIdAtom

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

// ────── 编辑态（都是「还没写到微信」的东西，换账号即作废） ──────

/** 封面的素材：素材库里的那条素材（写入只认素材 id，地址只是带来看预览的） */
export interface I_SlotCover {
  thumbMediaId: string
  /** 预览用的地址 */
  previewUrl: string
  /** 两档裁剪；没有 = 微信按居中裁（早先存的编排稿没存这一项） */
  crops?: I_DraftCrop[]
}

/**
 * 编排稿里的一个位置：指向一篇已经在草稿箱里的稿，或一篇本地文章。
 * 草稿里的篇封面是它自己的；本地文章带不走封面素材，要从素材库选一张进来才写得进微信。
 */
export type T_DraftSlot =
  | { source: 'wechat'; mediaId: string; index: number }
  | { source: 'local'; viewKey: string; cover?: I_SlotCover }

/** 位置的签名：比较与列表 key 都用它 */
export function draftSlotKey(slot: T_DraftSlot): string {
  return slot.source === 'wechat' ? `w:${slot.mediaId}:${slot.index}` : `l:${slot.viewKey}`
}

/** 移出的一个位置（还没同步）：同步后它单独成为一条草稿 */
export interface I_MovedOutSlot {
  slot: T_DraftSlot
  /** 移出时它在篇目里的位置：放回去就落回这里 */
  fromIndex: number
}

/** 一条草稿的编排稿：篇目按发送顺序排；移出的篇另记一笔 */
export interface I_PushDraft {
  slots: T_DraftSlot[]
  /** 移出的篇；早先存的编排稿没有这一项 */
  movedOut?: I_MovedOutSlot[]
}

/** 编排稿里移出的篇（没有这一项的旧编排稿按没有算） */
export function movedOutSlotsOf(draft: I_PushDraft | undefined): I_MovedOutSlot[] {
  return defaultTo(draft?.movedOut, [])
}

/** 原样的编排稿 = 这条草稿现有的篇，顺序不变 */
export function identityPushSlots(mediaId: string, articleCount: number): T_DraftSlot[] {
  return Array.from({ length: articleCount }, (_value, index) => ({ source: 'wechat' as const, mediaId, index }))
}

/** 编排稿与原样一致（没有要保存的调整）：没有移出的篇，篇数相同，且每一篇都是这条草稿自己的、顺序没动 */
export function isPushDraftClean(draft: I_PushDraft | undefined, mediaId: string, articleCount: number): boolean {
  if (isNil(draft)) return true
  if (movedOutSlotsOf(draft).length > 0) return false
  const identity = identityPushSlots(mediaId, articleCount)
  if (draft.slots.length !== identity.length) return false
  return draft.slots.every((slot, index) => draftSlotKey(slot) === draftSlotKey(identity[index] as T_DraftSlot))
}

/** 编排稿：按被编辑的草稿 id 记 */
export const pushDraftMapAtom = atom<Record<string, I_PushDraft>>({})

/** 待写入的新封面：素材是素材库里的（「配置封面图」弹窗里选的），另记两档裁剪 */
export interface I_PendingCover extends I_SlotCover {
  crops: I_DraftCrop[]
}

/** 待写入的新正文（来自本地文章） */
export interface I_PendingContent {
  html: string
  /** 来源说明（本地文章标题） */
  fromLabel: string
}

/** 一篇的未保存修改 */
export interface I_ArticleEdit {
  fields?: Partial<I_DraftArticleFields>
  cover?: I_PendingCover
  /** 只改裁剪、不换封面：给这篇现有的封面素材换两档坐标（保存时按原素材写） */
  coverCrops?: I_DraftCrop[]
  content?: I_PendingContent
}

/** 篇的未保存修改：键 = 草稿 id:篇序号 */
export const articleEditMapAtom = atom<Record<string, I_ArticleEdit>>({})

/** 篇编辑态的键 */
export const articleEditKey = (mediaId: string, index: number): string => `${mediaId}:${index}`

// ────── 写前快照 ──────
// 保存 = 整篇覆盖。写之前把这一篇原样留一份，写坏了能一键放回去。
// 落盘自己管（不走去抖的存储原子）：写入方算好下一份完整列表，存盘与更新同一步完成。
// 只留最近几份、总量有上限（单篇正文可达 200KB，不能把本地存储撑爆）。

export interface I_DraftSnapshot {
  /** 写入时刻（毫秒时间戳，也是快照 id） */
  at: number
  mediaId: string
  index: number
  article: I_DraftArticle
}

const DRAFT_SNAPSHOTS_STORAGE_KEY = 'wechat-draft.snapshots'

/** 快照最多留几份 */
export const DRAFT_SNAPSHOT_MAX_COUNT = 30
/** 快照总字符预算（按正文长度粗算） */
const DRAFT_SNAPSHOT_CHAR_BUDGET = 1_500_000

function readSnapshots(): I_DraftSnapshot[] {
  try {
    const parsed: unknown = JSON.parse(defaultTo(localStorage.getItem(DRAFT_SNAPSHOTS_STORAGE_KEY), '[]'))
    return isArray(parsed) ? (parsed as I_DraftSnapshot[]) : []
  } catch {
    return []
  }
}

/** 快照落盘；存不下就当没有（恢复入口跟着消失，不影响写入） */
export function persistSnapshots(next: I_DraftSnapshot[]): void {
  try {
    localStorage.setItem(DRAFT_SNAPSHOTS_STORAGE_KEY, JSON.stringify(next))
  } catch {
    // 本地存储满了：这份快照留不住
  }
}

/** 写前快照（内存为准，进页面时从本地存储读一次） */
export const draftSnapshotsAtom = atom<I_DraftSnapshot[]>(readSnapshots())

/** 按预算裁剪：先砍最旧的，直到份数与总长都在上限内 */
export function trimSnapshots(snapshots: I_DraftSnapshot[]): I_DraftSnapshot[] {
  let total = snapshots.reduce((sum, snapshot) => sum + snapshot.article.content.length, 0)
  const kept = [...snapshots]
  while (kept.length > DRAFT_SNAPSHOT_MAX_COUNT || (kept.length > 1 && total > DRAFT_SNAPSHOT_CHAR_BUDGET)) {
    const dropped = kept.shift()
    if (isNil(dropped)) break
    total -= dropped.article.content.length
  }
  return kept
}

// ────── write atoms（toggle 语义）──────
export const toggleDraftListAtom = atom(null, (get, set) => set(isShowDraftListAtom, !get(isShowDraftListAtom)))
export const toggleInfoPanelAtom = atom(null, (get, set) => set(isShowInfoPanelAtom, !get(isShowInfoPanelAtom)))

/** 消费侧薄 hook（组件只认这一个入口） */
export function useWechatDraftStore() {
  const isShowDraftList = useAtomValue(isShowDraftListAtom)
  const isShowInfoPanel = useAtomValue(isShowInfoPanelAtom)
  const isMobileShowDraftList = useAtomValue(isMobileShowDraftListAtom)
  const isMobileShowInfoPanel = useAtomValue(isMobileShowInfoPanelAtom)
  const infoPanelTab = useAtomValue(infoPanelTabAtom)
  const infoBlockCollapsed = useAtomValue(infoBlockCollapsedAtom)
  const activeAccountId = useAtomValue(activeAccountIdAtom)
  const draftList = useAtomValue(draftListAtom)
  const draftDetailMap = useAtomValue(draftDetailMapAtom)
  const pushDraftMap = useAtomValue(pushDraftMapAtom)
  const articleEditMap = useAtomValue(articleEditMapAtom)
  const draftSnapshots = useAtomValue(draftSnapshotsAtom)

  const toggleDraftList = useSetAtom(toggleDraftListAtom)
  const toggleInfoPanel = useSetAtom(toggleInfoPanelAtom)
  const setIsShowDraftList = useSetAtom(isShowDraftListAtom)
  const setIsShowInfoPanel = useSetAtom(isShowInfoPanelAtom)
  const setMobileDraftList = useSetAtom(isMobileShowDraftListAtom)
  const setMobileInfoPanel = useSetAtom(isMobileShowInfoPanelAtom)
  const setInfoPanelTab = useSetAtom(infoPanelTabAtom)
  const setInfoBlockCollapsed = useSetAtom(infoBlockCollapsedAtom)
  const setActiveAccountId = useSetAtom(activeAccountIdAtom)
  const setDraftList = useSetAtom(draftListAtom)
  const setDraftDetailMap = useSetAtom(draftDetailMapAtom)
  const setPushDraftMap = useSetAtom(pushDraftMapAtom)
  const setArticleEditMap = useSetAtom(articleEditMapAtom)
  const setDraftSnapshots = useSetAtom(draftSnapshotsAtom)

  return {
    isShowDraftList,
    isShowInfoPanel,
    isMobileShowDraftList,
    isMobileShowInfoPanel,
    infoPanelTab,
    infoBlockCollapsed,
    activeAccountId,
    draftList,
    draftDetailMap,
    pushDraftMap,
    articleEditMap,
    draftSnapshots,

    toggleDraftList,
    toggleInfoPanel,
    setIsShowDraftList,
    setIsShowInfoPanel,
    setMobileDraftList,
    setMobileInfoPanel,
    setInfoPanelTab,
    /** 把右栏一个区块在收起 / 展开之间切一下；没点过的按 isDefaultCollapsed 起算 */
    toggleInfoBlock: ({ blockKey, isDefaultCollapsed }: { blockKey: string; isDefaultCollapsed: boolean }) =>
      setInfoBlockCollapsed((prev) => ({ ...prev, [blockKey]: !defaultTo(prev[blockKey], isDefaultCollapsed) })),
    setActiveAccountId,
    setDraftList,
    setDraftDetailMap,
    setPushDraftMap,
    setArticleEditMap,
    setDraftSnapshots,
  }
}
