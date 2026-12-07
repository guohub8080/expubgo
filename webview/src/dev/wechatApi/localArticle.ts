/**
 * 本地文章 → 写入用的篇对象：正文是文章对象拍平后的 HTML，封面用素材库里选的那条素材的 id。
 * 正文字段里的图片地址必须本来就在微信图床上（接口会过滤外部图片），这里不替文章搬图。
 * 微信要求图文必须带封面：没选封面素材就写不进去，这里给一句原因。
 */
import { defaultTo } from 'es-toolkit/compat'
import { isNil } from 'es-toolkit/predicate'
import type { T_ApiCall } from './client'
import { toDraftCoverInfo, type I_DraftCrop, type T_DraftArticlePayload } from './drafts'
import { NO_COVER } from './errors'

/** 写入时要取用的本地文章内容 */
export interface I_LocalArticleSource {
  title: string
  author: string
  /** 微信摘要 */
  digest: string
  /** 正文 HTML */
  html: string
}

/** 写进这篇的封面：素材库里的那条素材（地址只是界面带来看预览的，写入用不到） */
export interface I_LocalArticleCover {
  thumbMediaId: string
  /** 两档裁剪；没给 = 官方居中裁 */
  crops?: I_DraftCrop[]
}

/** 本地文章 → 写入用的篇对象（作为新篇写入：原文链接留空、留言默认关） */
export function buildLocalArticlePayload(props: { source: I_LocalArticleSource; cover?: I_LocalArticleCover }): T_ApiCall<T_DraftArticlePayload> {
  const { cover } = props
  if (isNil(cover) || cover.thumbMediaId === '') return { error: NO_COVER }
  const crops = defaultTo(cover.crops, [])
  return {
    value: {
      article_type: 'news',
      title: props.source.title,
      author: props.source.author,
      digest: props.source.digest,
      content: props.source.html,
      content_source_url: '',
      thumb_media_id: cover.thumbMediaId,
      need_open_comment: 0,
      only_fans_can_comment: 0,
      ...(crops.length > 0 ? { cover_info: toDraftCoverInfo(crops) } : {}),
    },
  }
}
