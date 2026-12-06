import { atomWithStorage } from 'jotai/utils'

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
}

/** 单 key 落盘；列表项删除 = 从数组移除 */
export const wechatApiAccountsAtom = atomWithStorage<I_WechatApiAccount[]>('wechat-api-accounts', [])
