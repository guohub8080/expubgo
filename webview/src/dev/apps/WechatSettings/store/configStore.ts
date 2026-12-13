import { atomWithStorage } from 'jotai/utils'
import { defaultTo } from 'es-toolkit/compat'
import { isNotNil } from 'es-toolkit/predicate'

/** 首页书本封面文字模式：跟随账号名 / 自定义 1–2 行 / 隐藏封面文字（名字改放书底胶囊） */
export type T_WechatBookCoverTitleMode = 'auto' | 'custom' | 'hidden'

/** 首页公众号书本卡片外观：书脊渐变 2 色 + 封面渐变 2 色 + 可选标题字色 + 封面文字配置 */
export interface I_WechatAccountBookTheme {
  spine: [string, string]
  cover: [string, string]
  textColor?: string
  coverTitleMode?: T_WechatBookCoverTitleMode
  /** coverTitleMode === 'custom' 时生效，支持回车分成最多 2 行 */
  coverTitle?: string
}

export interface I_WechatAccountBookPreset {
  id: string
  label: string
  spine: [string, string]
  cover: [string, string]
  textColor?: string
}

export const DEFAULT_BOOK_AVATAR_RADIUS = '12px'

/** 内置书本外观预设：柔和书脊上浅下深 + 纸感淡色封面 */
export const DEFAULT_WECHAT_BOOK_PRESETS: I_WechatAccountBookPreset[] = [
  { id: 'celadon', label: '青瓷', spine: ['#67C5D6', '#4BA8C3'], cover: ['#F4FAFB', '#E8F4F5'] },
  { id: 'indigo', label: '靛蓝', spine: ['#3B5FA8', '#2C4A8A'], cover: ['#F3F7FB', '#E8EEF5'] },
  { id: 'azure', label: '晴蓝', spine: ['#60A5FA', '#3B82F6'], cover: ['#EFF6FF', '#DBEAFE'] },
  { id: 'pine', label: '松绿', spine: ['#52A885', '#3B8669'], cover: ['#F3FAF7', '#E6F2EC'] },
  { id: 'linen', label: '燕麦', spine: ['#C29B70', '#A37B51'], cover: ['#FAF7F2', '#F0EAE0'] },
  { id: 'slate', label: '素灰', spine: ['#A8B8CA', '#64748B'], cover: ['#F1F5F9', '#E2E8F0'] },
]

/** 自动分配新账号书本色时轮换的预设数量 */
const AUTO_ROTATE_PRESET_COUNT = DEFAULT_WECHAT_BOOK_PRESETS.length

/**
 * 公众号官方接口凭据，支持多个账号（官方服务端 API 的 appid / secret 参数）。
 * 只负责记住：写入即落盘（localStorage 单 key 裸 JSON 数组），供后续调用方消费。
 * 凭据仅保存在本机，不经任何服务器上传。
 */
export interface I_WechatApiAccount {
  /** 账号标识：创建时生成一次写死 */
  id: string
  /** 备注名称，便于区分多个公众号 */
  name: string
  appId: string
  appSecret: string
  /** 头像图片的网页链接（可选，仅 http/https）；官方接口给不了公众号头像，由用户自填，展示时拉伸 */
  avatarUrl?: string
  /** 首页书本卡片的 4 个颜色（书脊上下 + 封面左上右下）与可选标题字色 */
  bookTheme?: I_WechatAccountBookTheme
  /** 首页书本封面头像圆角，如 '0px' / '12px' / '50%' */
  avatarRadius?: string
}

/** 取账号的书本外观（未配置时按序回落默认浅色预设与 12px 圆角） */
export function resolveWechatBookAppearance({
  account,
  fallbackIndex,
}: {
  account?: Pick<I_WechatApiAccount, 'bookTheme' | 'avatarRadius'>
  fallbackIndex: number
}): {
  spine: [string, string]
  cover: [string, string]
  textColor?: string
  avatarRadius: string
  coverTitleMode: T_WechatBookCoverTitleMode
  coverTitle: string
} {
  const safeIndex =
    ((fallbackIndex % AUTO_ROTATE_PRESET_COUNT) + AUTO_ROTATE_PRESET_COUNT) %
    AUTO_ROTATE_PRESET_COUNT
  const fallback = DEFAULT_WECHAT_BOOK_PRESETS[safeIndex]
  const theme = isNotNil(account) ? account.bookTheme : void 0
  const spine: [string, string] = isNotNil(theme)
    ? [theme.spine[0], theme.spine[1]]
    : [fallback.spine[0], fallback.spine[1]]
  const cover: [string, string] = isNotNil(theme)
    ? [theme.cover[0], theme.cover[1]]
    : [fallback.cover[0], fallback.cover[1]]
  const textColor = isNotNil(theme) ? theme.textColor : fallback.textColor
  const rawRadius = isNotNil(account) ? defaultTo(account.avatarRadius, '').trim() : ''
  const avatarRadius = rawRadius !== '' ? rawRadius : DEFAULT_BOOK_AVATAR_RADIUS
  const rawMode = isNotNil(theme) ? theme.coverTitleMode : void 0
  const coverTitleMode: T_WechatBookCoverTitleMode =
    rawMode === 'custom' || rawMode === 'hidden' ? rawMode : 'auto'
  const coverTitle = isNotNil(theme) ? defaultTo(theme.coverTitle, '') : ''
  return { spine, cover, textColor, avatarRadius, coverTitleMode, coverTitle }
}

/** 按封面文字模式计算传给 BookCard 的名称（字符串或最多 2 行数组） */
export function resolveWechatBookCoverName({
  mode,
  customTitle,
  fallbackName,
}: {
  mode: T_WechatBookCoverTitleMode
  customTitle: string
  fallbackName: string
}): string | string[] {
  if (mode === 'custom') {
    const lines = customTitle
      .split(/\r?\n/)
      .map((line) => line.trim())
      .filter((line) => line !== '')
      .slice(0, 2)
    if (lines.length > 0) return lines
  }
  return fallbackName
}

/** 单 key 落盘；列表项删除 = 从数组移除 */
export const wechatApiAccountsAtom = atomWithStorage<I_WechatApiAccount[]>('wechat-api-accounts', [])

/**
 * 上次选中的公众号账号 id（草稿箱、素材库这些按账号取数的页面共用，来回切不该各记各的）；
 * 或该账号已被移除时取第一个账号。读盘同步在首次取值时完成：进页面第一帧就是上次选的账号。
 */
export const activeWechatAccountIdAtom = atomWithStorage<string | null>('wechat-draft.accountId', null, void 0, { getOnInit: true })
