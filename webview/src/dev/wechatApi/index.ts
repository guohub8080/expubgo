/**
 * 微信官方接口（桌面专用通道）的统一出口：调用通道、报错转写、草稿箱、封面图。
 * 账号凭据的存储在微信配置页（WechatSettings/store），这里只消费。
 */
export { callWechatApi, type T_ApiCall } from './client'
export { parseWechatApiError, extractIpsFromWechatError, isWechatFailureCode, WECHAT_INVALID_MEDIA_CODES, type I_WechatApiFailure } from './errors'
export {
  WECHAT_DRAFT_PAGE_SIZE,
  fetchDraftList,
  fetchDraftDetail,
  toDraftArticlePayload,
  updateDraftArticle,
  createDraft,
  deleteDraft,
  type I_DraftArticle,
  type I_DraftArticleFields,
  type I_DraftCover,
  type I_DraftCrop,
  type T_DraftArticlePayload,
  type I_DraftDetail,
  type I_DraftListPage,
  type I_DraftSummary,
} from './drafts'
export {
  WECHAT_MATERIAL_PAGE_SIZE,
  WECHAT_MATERIAL_TYPES,
  MATERIAL_UPLOAD_RULES,
  fetchMaterialList,
  fetchMaterialCount,
  uploadMaterial,
  deleteMaterial,
  resolveMaterialUpload,
  type I_MaterialCount,
  type I_MaterialItem,
  type I_MaterialListPage,
  type I_MaterialUploadPlan,
  type I_MaterialUploadResult,
  type T_MaterialType,
  type T_UploadableMaterialType,
} from './materials'
export { fetchWechatMaterialBytes, type I_WechatMaterialBytes } from './material'
export {
  NO_COVER,
  centerCropOf,
  centerCropsOfImage,
  cropsFromLocalCover,
  ensureThumbMediaId,
  fetchImageBytes,
  forgetCoverUpload,
  imageExtensionOf,
  normalizeImageUrl,
  readImageSize,
  uploadNewCover,
  uploadPermanentImage,
  deletePermanentImage,
  type I_CropBox,
  type I_UploadedCover,
  type I_UploadedImage,
} from './images'
export { buildLocalArticlePayload, uploadLocalArticleCover, type I_LocalArticleKeep, type I_LocalArticleSource, type I_UploadedLocalCover } from './localArticle'
