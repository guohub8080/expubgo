import { defaultTo } from 'es-toolkit/compat'
import { isString } from 'es-toolkit/predicate'
import type { T_PlatformDecl } from '@dev/articles/articlesLoader'

/**
 * 目标平台（分平台渲染的目标维度）
 *
 * **平台集合由文章自声明**（`article.platforms`），壳子不写死任何平台清单——
 * 文章声明了什么平台，面板就出现哪些选项。
 *
 * 解析规则（与协议一致）：`v[platform] ?? v.default` —— 当前平台命中取值，缺省回落 default。
 * - `wechat`：唯一特权键（封面裁剪契约、发送插件等微信专属能力挂靠于此）
 * - `default`：保留兜底键（不可用作真实平台名）
 * - 其余平台名开放：文章声明什么就是什么，壳子不解释其语义
 */
export type T_Platform = string

/** 保留兜底键 */
export const PLATFORM_DEFAULT = 'default'

/** 已知平台的中文显示名；文章自声明的未登记平台原样显示键名 */
const PLATFORM_LABELS: Record<string, string> = {
	wechat: '微信',
	weibo: '微博',
	default: '默认',
}

/** 平台显示名：已登记走中文名，未登记原样回显键名 */
export const platformLabel = (platform: string): string => defaultTo(PLATFORM_LABELS[platform], platform)

export interface I_PlatformOption {
  key: string
  name: string
}

/** 平台声明归一化：字符串 → { key, name: 官方词表 }；对象 → { key, name: name ?? 词表 } */
export function platformOptions(platforms?: readonly T_PlatformDecl[]): I_PlatformOption[] {
  return (platforms ?? []).map((platform) => isString(platform)
    ? { key: platform, name: platformLabel(platform) }
    : { key: platform.key, name: defaultTo(platform.name, platformLabel(platform.key)) })
}
