/**
 * 素材库的状态（Jotai atoms）。持久化的只有上次选的素材类型；素材列表与计数是接口现拉的，纯内存。
 * 选中的公众号账号与草稿箱共用一个（两个微信页面来回切，账号不该各记各的）。
 */
import { atom, useAtomValue, useSetAtom } from 'jotai'
import { atomWithStorage } from 'jotai/utils'
import { activeWechatAccountIdAtom } from '@apps/WechatSettings/store/configStore'
import type { I_MaterialCount, I_MaterialItem, I_WechatApiFailure, T_MaterialType } from '@dev/wechatApi'

/** 当前选中的公众号账号（草稿箱用的是同一个） */
export const activeAccountIdAtom = activeWechatAccountIdAtom

// ────── 持久化字段 ──────
// 存储键是落盘标识：键跟着变，已存的设置会被重置。读盘同步在首次取值时完成（getOnInit）
export const materialTypeAtom = atomWithStorage<T_MaterialType>('wechat-material.type', 'image', undefined, { getOnInit: true })

// ────── 纯内存字段 ──────
export type T_MaterialLoadStatus = 'idle' | 'loading' | 'ready' | 'error'

export interface I_MaterialListState {
  status: T_MaterialLoadStatus
  /** 正在列的类型 */
  type: T_MaterialType
  /** 当前页，从 1 起 */
  page: number
  /** 当前页里的素材（每页最多 20 条） */
  items: I_MaterialItem[]
  /** 这一类素材的总数（接口返回，含其他页） */
  totalCount: number
  /** 正在重拉（已有内容时不清空，只转圈） */
  isRefreshing: boolean
  failure: I_WechatApiFailure | null
}

const INITIAL_LIST: I_MaterialListState = { status: 'idle', type: 'image', page: 1, items: [], totalCount: 0, isRefreshing: false, failure: null }

/** 列表的初始态（换账号、换类型、翻页时回到这里再取） */
export const MATERIAL_LIST_INITIAL = INITIAL_LIST

/** 当前类型的素材列表（当前页） */
export const materialListAtom = atom<I_MaterialListState>(INITIAL_LIST)

// 可空初值要经带类型的常量给：直接写字面量 null 会被当成「只读派生 atom」的读函数重载，类型就变成只读的了
const NO_COUNT: I_MaterialCount | null = null
/** 各类素材的数量；没取到之前是 null */
export const materialCountAtom = atom<I_MaterialCount | null>(NO_COUNT)

const NO_SELECTION: I_MaterialItem | null = null
/** 详情弹窗正在看的那一条（null = 关着） */
export const selectedMaterialAtom = atom<I_MaterialItem | null>(NO_SELECTION)

/** 消费侧薄 hook（组件只认这一个入口） */
export function useWechatMaterialStore() {
  const activeAccountId = useAtomValue(activeAccountIdAtom)
  const materialType = useAtomValue(materialTypeAtom)
  const materialList = useAtomValue(materialListAtom)
  const materialCount = useAtomValue(materialCountAtom)
  const selectedMaterial = useAtomValue(selectedMaterialAtom)

  const setActiveAccountId = useSetAtom(activeAccountIdAtom)
  const setMaterialType = useSetAtom(materialTypeAtom)
  const setMaterialList = useSetAtom(materialListAtom)
  const setMaterialCount = useSetAtom(materialCountAtom)
  const setSelectedMaterial = useSetAtom(selectedMaterialAtom)

  return {
    activeAccountId,
    materialType,
    materialList,
    materialCount,
    selectedMaterial,

    setActiveAccountId,
    setMaterialType,
    setMaterialList,
    setMaterialCount,
    setSelectedMaterial,
  }
}
