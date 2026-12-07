/**
 * 草稿封面的显示：按某一档裁剪铺满容器（与微信的裁剪公式一致）。
 * 单独成文件：列表卡片、右栏编辑器共用，且不含组件（热更新边界）。
 */
import type { CSSProperties } from 'react'
import { isNotNil } from 'es-toolkit/predicate'
import { coverPreviewStyle } from '@apps/ArticleViewer/components/ActionPanel/coverCrop'
import type { I_DraftArticle, I_DraftCrop } from '@dev/wechatApi'

/** 封面的来源：地址 + 各档裁剪 */
export interface I_DraftCoverSource {
  thumbUrl: string
  crops: I_DraftCrop[]
}

/** 没写裁剪（或四个坐标不全）时的居中裁 */
const CENTER_COVER_STYLE = (url: string): CSSProperties => ({ backgroundImage: `url("${url}")`, backgroundSize: 'cover', backgroundPosition: 'center' })

/** 某一档的裁剪框是否可用：四个坐标都是数、区域有面积（官方没写的档四个坐标全是 0） */
function isCropUsable(crop: I_DraftCrop): boolean {
  const [x1, y1, x2, y2] = [Number(crop.x1), Number(crop.y1), Number(crop.x2), Number(crop.y2)]
  return [x1, y1, x2, y2].every(Number.isFinite) && x2 - x1 > 0 && y2 - y1 > 0
}

/** 封面按 ratio 这一档（如 2.35_1、1_1）裁剪铺满容器的样式 */
export function draftCoverStyle(source: I_DraftCoverSource, ratio: string): CSSProperties {
  if (source.thumbUrl === '') return {}
  const crop = source.crops.find((entry) => entry.ratio === ratio)
  if (isNotNil(crop) && isCropUsable(crop)) {
    return coverPreviewStyle(source.thumbUrl, [Number(crop.x1), Number(crop.y1), Number(crop.x2), Number(crop.y2)])
  }
  return CENTER_COVER_STYLE(source.thumbUrl)
}

/** 草稿篇的封面来源（显示用） */
export function coverSourceOf(article: I_DraftArticle): I_DraftCoverSource {
  return { thumbUrl: article.thumbUrl, crops: article.crops }
}
