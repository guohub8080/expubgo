import type { CSSProperties } from 'react';
import { coverPreviewStyle, type CoverCropTuple, type CoverRatioKey } from '@dev/components/wechatCoverCrop/cropModel';

/**
 * 文章侧封面模型：类型与预览公式都来自共享模块 `@dev/components/wechatCoverCrop/cropModel`，
 * 这里只留「文章封面」这一层形状与列表缩略图的取样式（SideList / 草稿箱 draftCover 消费）。
 */
export type { CoverCropTuple, CoverRatioKey };

/** 文章封面（与 ArticleMeta.cover 同构） */
export interface ArticleCover {
  url: string;
  crops?: Partial<Record<CoverRatioKey, CoverCropTuple>>;
}

/** 列表缩略图取样式：有裁剪坐标走官方公式；缺省 = 官方居中裁剪——CSS cover+center
 *  与归一化居中裁剪逐像素等价，且免去先探知原图宽高的异步步骤 */
export function coverListItemStyle(cover: ArticleCover, key: CoverRatioKey): CSSProperties {
  const crop = cover.crops?.[key];
  if (crop) return coverPreviewStyle(cover.url, crop);
  return {
    backgroundImage: `url("${cover.url}")`,
    backgroundSize: 'cover',
    backgroundPosition: 'center',
  };
}

export { coverPreviewStyle };
