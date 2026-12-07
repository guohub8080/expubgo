/**
 * 本地文章 → 写入用的篇对象：正文是文章对象拍平后的 HTML，封面传成永久素材并带上裁剪。
 * 正文字段里的图片地址必须本来就在微信图床上（接口会过滤外部图片），这里不替文章搬图。
 */
import { isNil, isNotNil } from 'es-toolkit/predicate'
import type { I_WechatCover } from '@guohub8080/expub-tool/protocol'
import type { I_WechatApiAccount } from '@apps/WechatSettings/store/configStore'
import type { T_ApiCall } from './client'
import type { I_DraftCrop, T_DraftArticlePayload } from './drafts'
import type { I_WechatApiFailure } from './errors'
import { centerCropsOfImage, cropsFromLocalCover, fetchImageBytes, readImageSize, uploadPermanentImage, type I_UploadedCover } from './images'

/** 写入时要取用的本地文章内容 */
export interface I_LocalArticleSource {
  title: string
  author: string
  /** 微信摘要 */
  digest: string
  /** 正文 HTML */
  html: string
  cover?: I_WechatCover
}

/** 逐篇沿用原稿的这几项（替换正文时不该把原文链接、留言设置冲掉） */
export interface I_LocalArticleKeep {
  contentSourceUrl: string
  needOpenComment: boolean
  onlyFansCanComment: boolean
}

const NO_LOCAL_COVER: I_WechatApiFailure = { hint: '这篇本地文章没有封面，微信要求图文必须带封面', ips: [], raw: '' }

/** 传封面上来：有裁剪用裁剪，没有就按原图居中裁 */
async function uploadLocalCover(props: { account: I_WechatApiAccount; cover: I_WechatCover; uploaded: I_UploadedCover[] }): Promise<T_ApiCall<{ thumbMediaId: string; crops: I_DraftCrop[] }>> {
  const bytes = await fetchImageBytes({ url: props.cover.url })
  if ('error' in bytes) return bytes
  const result = await uploadPermanentImage({ account: props.account, data: bytes.value.data, contentType: bytes.value.contentType })
  if ('error' in result) return result
  props.uploaded.push({ mediaId: result.value, url: props.cover.url })
  const crops = cropsFromLocalCover(props.cover)
  if (isNotNil(crops)) return { value: { thumbMediaId: result.value, crops } }
  // 没有裁剪信息：按原图尺寸居中裁
  const size = await readImageSize({ data: bytes.value.data, contentType: bytes.value.contentType })
  if (isNil(size)) return { error: { hint: '封面图读不出尺寸', ips: [], raw: props.cover.url } }
  return { value: { thumbMediaId: result.value, crops: centerCropsOfImage(size) } }
}

/** 本地文章 → 写入用的篇对象 */
export async function buildLocalArticlePayload(props: {
  account: I_WechatApiAccount
  source: I_LocalArticleSource
  keep: I_LocalArticleKeep
  uploaded: I_UploadedCover[]
}): Promise<T_ApiCall<T_DraftArticlePayload>> {
  const cover = props.source.cover
  if (isNil(cover) || cover.url === '') return { error: NO_LOCAL_COVER }
  const uploadedCover = await uploadLocalCover({ account: props.account, cover, uploaded: props.uploaded })
  if ('error' in uploadedCover) return uploadedCover
  return {
    value: {
      article_type: 'news',
      title: props.source.title,
      author: props.source.author,
      digest: props.source.digest,
      content: props.source.html,
      content_source_url: props.keep.contentSourceUrl,
      thumb_media_id: uploadedCover.value.thumbMediaId,
      need_open_comment: props.keep.needOpenComment ? 1 : 0,
      only_fans_can_comment: props.keep.onlyFansCanComment ? 1 : 0,
      cover_info: { crop_percent_list: uploadedCover.value.crops },
    },
  }
}
