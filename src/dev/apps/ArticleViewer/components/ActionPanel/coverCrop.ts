import type { CSSProperties } from 'react';

/**
 * 微信封面归一化裁剪模型——共享工具（SideList 封面缩略图消费）。
 * ActionPanel/index.tsx 内有同源副本（编辑器/校验用，存量引用不改，对齐 getBezier 先例）。
 */

/** 微信封面裁剪框：归一化 [x1, y1, x2, y2]，0–1 相对原图——同微信 picCrop_235_1 / picCrop_1_1
 *  官方语义；坐标缺失 = 默认居中裁剪 */
export type CoverCropTuple = readonly [number, number, number, number];

/** 封面比例键：即微信 picCrop_<key> 原生键名（全链路统一契约），后续加 16_9 / 3_4 比例只需添字面量 */
export type CoverRatioKey = 'picCrop_235_1' | 'picCrop_1_1';

/** 文章封面（与 ArticleMeta.cover 同构） */
export interface ArticleCover {
  url: string;
  crops?: Partial<Record<CoverRatioKey, CoverCropTuple>>;
}

/** 预览渲染（与微信像素级一致的官方公式）：容器即目标比例框，原图作 CSS 背景铺放；
 *  wFrac/hFrac 先钳回 (0,1]——任何陈旧/异常坐标都不允许在容器里留缝 */
export function coverPreviewStyle(url: string, crop: CoverCropTuple): CSSProperties {
  const wFrac = Math.min(Math.max(crop[2] - crop[0], 0.05), 1);
  const hFrac = Math.min(Math.max(crop[3] - crop[1], 0.05), 1);
  const px = wFrac >= 1 ? 0 : crop[0] / (1 - wFrac);
  const py = hFrac >= 1 ? 0 : crop[1] / (1 - hFrac);
  return {
    backgroundImage: `url("${url}")`,
    backgroundSize: `${100 / wFrac}% ${100 / hFrac}%`,
    backgroundPosition: `${px * 100}% ${py * 100}%`,
  };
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
