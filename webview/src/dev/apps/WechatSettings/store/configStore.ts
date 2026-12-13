import { atomWithStorage } from 'jotai/utils'
import { defaultTo } from 'es-toolkit/compat'
import { isNotNil } from 'es-toolkit/predicate'

/** 首页公众号书本卡片外观：书脊渐变 2 色 + 封面渐变 2 色 + 可选标题字色 */
export interface I_WechatAccountBookTheme {
  spine: [string, string]
  cover: [string, string]
  textColor?: string
}

export interface I_WechatAccountBookPreset extends I_WechatAccountBookTheme {
  id: string
  label: string
}

export const DEFAULT_BOOK_AVATAR_RADIUS = '12px'

/** 内置书本外观预设（前 5 套为默认轮换浅色系，第 6 套为深色系） */
export const DEFAULT_WECHAT_BOOK_PRESETS: I_WechatAccountBookPreset[] = [
  { id: 'wechat', label: '微信翠', spine: ['#07C160', '#059669'], cover: ['#F0FDF4', '#DCFCE7'] },
  { id: 'sky', label: '晴空蓝', spine: ['#3B82F6', '#2563EB'], cover: ['#EFF6FF', '#DBEAFE'] },
  { id: 'iris', label: '鸢尾紫', spine: ['#8B5CF6', '#6D28D9'], cover: ['#F5F3FF', '#EDE9FE'] },
  { id: 'sunset', label: '日落橙', spine: ['#F97316', '#EA580C'], cover: ['#FFF7ED', '#FFEDD5'] },
  { id: 'slate', label: '素宣灰', spine: ['#64748B', '#475569'], cover: ['#F8FAFC', '#E2E8F0'] },
  { id: 'obsidian', label: '墨夜黑', spine: ['#334155', '#0F172A'], cover: ['#1E293B', '#0F172A'], textColor: '#F8FAFC' },
]

/** 自动分配新账号书本色时使用的浅色预设数量 */
const AUTO_ROTATE_PRESET_COUNT = 5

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
  return { spine, cover, textColor, avatarRadius }
}

/** 单 key 落盘；列表项删除 = 从数组移除 */
export const wechatApiAccountsAtom = atomWithStorage<I_WechatApiAccount[]>('wechat-api-accounts', [])

/**
 * 上次选中的公众号账号 id（草稿箱、素材库这些按账号取数的页面共用，来回切不该各记各的）；
 * 或该账号已被移除时取第一个账号。读盘同步在首次取值时完成：进页面第一帧就是上次选的账号。
 */
export const activeWechatAccountIdAtom = atomWithStorage<string | null>('wechat-draft.accountId', null, void 0, { getOnInit: true })
