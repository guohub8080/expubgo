/**
 * 本地草稿分组状态（Jotai + localStorage 持久化）。
 *
 * 与远程「微信公众号账号」彻底解耦：不存 AppID/AppSecret，仅用于按「档案文件夹」组织纯本地静态 HTML 条目。
 * 在「微信公众号配置（/wechat-settings）」双 Tab 与「本地草稿箱（/wechat-local-draft）」切分组弹窗两处共用。
 */
import { useAtomValue, useSetAtom } from 'jotai'
import { atomWithStorage, createJSONStorage } from 'jotai/utils'
import { defaultTo } from 'es-toolkit/compat'
import { isFunction, isNil, isNotNil } from 'es-toolkit/predicate'

export interface I_LocalGroupTheme {
  /** 文件夹正面渐变 [上, 下] */
  body: [string, string]
  /** 顶部折耳颜色 */
  tab: string
  /** 折页与文字点缀色 */
  accent: string
}

export interface I_LocalDraftGroup {
  id: string
  name: string
  description?: string
  theme: I_LocalGroupTheme
  createdAt: number
  updatedAt: number
}

export interface I_LocalFolderPreset {
  id: string
  name: string
  theme: I_LocalGroupTheme
}

export const DEFAULT_LOCAL_GROUP_ID = 'default'

/** 档案文件夹 6 套纸品莫兰迪配色预设（与远程公众号精装书本视觉彻底区分） */
export const LOCAL_FOLDER_PRESETS: readonly I_LocalFolderPreset[] = [
  {
    id: 'kraft',
    name: '暖牛皮',
    theme: { body: ['#F3E5CE', '#E6CFA9'], tab: '#D4B483', accent: '#8C6239' },
  },
  {
    id: 'celadon',
    name: '灰青卷',
    theme: { body: ['#E2EFEA', '#CBE2DA'], tab: '#9AC3B6', accent: '#2D6A5B' },
  },
  {
    id: 'mist',
    name: '雾蓝夹',
    theme: { body: ['#E3EDF8', '#CCE0F3'], tab: '#9BBCE0', accent: '#2C5C8F' },
  },
  {
    id: 'moss',
    name: '松霜绿',
    theme: { body: ['#E8EFE2', '#D4E2CA'], tab: '#A8BF9B', accent: '#446336' },
  },
  {
    id: 'lilac',
    name: '藕荷笺',
    theme: { body: ['#EFE9F6', '#DFD5EC'], tab: '#BAA8D3', accent: '#5D477A' },
  },
  {
    id: 'stone',
    name: '素砂灰',
    theme: { body: ['#ECEEF1', '#DCE0E6'], tab: '#B8C0CC', accent: '#475569' },
  },
] as const

export const DEFAULT_LOCAL_GROUP: I_LocalDraftGroup = {
  id: DEFAULT_LOCAL_GROUP_ID,
  name: '默认分组',
  description: '日常纯本地静态 HTML 草稿',
  theme: LOCAL_FOLDER_PRESETS[0].theme,
  createdAt: 0,
  updatedAt: 0,
}

/** 按文件夹底色亮度自动推导可读前景文字色 */
export function resolveFolderInkColor(hex: string): string {
  const m = /^#?([a-f\d]{2})([a-f\d]{2})([a-f\d]{2})$/i.exec(hex.trim())
  if (isNil(m)) return '#334155'
  const r = parseInt(m[1], 16)
  const g = parseInt(m[2], 16)
  const b = parseInt(m[3], 16)
  const luminance = (r * 299 + g * 587 + b * 114) / 1000
  return luminance > 152 ? '#1e293b' : '#ffffff'
}

export const localDraftGroupsAtom = atomWithStorage<I_LocalDraftGroup[]>(
  'wechat-local-draft.groups',
  [DEFAULT_LOCAL_GROUP],
  createJSONStorage<I_LocalDraftGroup[]>(() => localStorage),
  { getOnInit: true },
)

function createGroupId(): string {
  if (isNotNil(globalThis.crypto) && isFunction(globalThis.crypto.randomUUID)) {
    return `grp_${globalThis.crypto.randomUUID().slice(0, 8)}`
  }
  return `grp_${Date.now().toString(36)}`
}

export function useLocalDraftGroups() {
  const stored = useAtomValue(localDraftGroupsAtom)
  const setStored = useSetAtom(localDraftGroupsAtom)

  // 保证列表永远至少有一个默认分组
  const groups: I_LocalDraftGroup[] = stored.length > 0 ? stored : [DEFAULT_LOCAL_GROUP]

  const createGroup = (input: { name: string; description?: string; theme?: I_LocalGroupTheme }): I_LocalDraftGroup => {
    const now = Date.now()
    const preset = LOCAL_FOLDER_PRESETS[groups.length % LOCAL_FOLDER_PRESETS.length]
    const trimmedDesc = isNotNil(input.description) ? input.description.trim() : ''
    const next: I_LocalDraftGroup = {
      id: createGroupId(),
      name: input.name.trim() !== '' ? input.name.trim() : '未命名分组',
      ...(trimmedDesc !== '' ? { description: trimmedDesc } : {}),
      theme: defaultTo(input.theme, preset.theme),
      createdAt: now,
      updatedAt: now,
    }
    setStored((prev) => {
      const base = prev.length > 0 ? prev : [DEFAULT_LOCAL_GROUP]
      return [...base, next]
    })
    return next
  }

  const updateGroup = (
    id: string,
    patch: Partial<Pick<I_LocalDraftGroup, 'name' | 'description' | 'theme'>>,
  ) => {
    setStored((prev) => {
      const base = prev.length > 0 ? prev : [DEFAULT_LOCAL_GROUP]
      return base.map((g) => (g.id === id ? { ...g, ...patch, updatedAt: Date.now() } : g))
    })
  }

  const removeGroup = (id: string) => {
    if (id === DEFAULT_LOCAL_GROUP_ID) return
    setStored((prev) => {
      const filtered = prev.filter((g) => g.id !== id)
      return filtered.length > 0 ? filtered : [DEFAULT_LOCAL_GROUP]
    })
  }

  return {
    groups,
    createGroup,
    updateGroup,
    removeGroup,
  }
}
