/**
 * 微信官方接口（桌面专用通道）的统一出口：调用通道、报错转写、草稿箱。
 * 账号凭据的存储在微信配置页（WechatSettings/store），这里只消费。
 */
export { callWechatApi, type T_ApiCall } from './client'
export { parseWechatApiError, extractIpsFromWechatError, type I_WechatApiFailure } from './errors'
export {
  WECHAT_DRAFT_PAGE_SIZE,
  fetchDraftList,
  fetchDraftDetail,
  type I_DraftArticle,
  type I_DraftCrop,
  type I_DraftDetail,
  type I_DraftListPage,
  type I_DraftSummary,
} from './drafts'
export { fetchWechatMaterialBytes, type I_WechatMaterialBytes } from './material'
