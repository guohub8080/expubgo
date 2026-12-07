/**
 * 微信封面裁切的共享模型：归一化裁剪框 [x1, y1, x2, y2]（0–1 相对原图，即微信 picCrop 官方语义）。
 * 文章预览页的封面配置与草稿箱的封面编辑共用这一份，不要在别处再抄一遍公式。
 */
import type { CSSProperties } from 'react'

/** 微信封面裁剪框：归一化 [x1, y1, x2, y2]，0–1 相对原图——同微信 picCrop_235_1 / picCrop_1_1
 *  官方语义（将来「发送至插件」mp_editor_change_cover 可原样直通）；坐标缺失 = 默认居中裁剪 */
export type CoverCropTuple = readonly [number, number, number, number]

/** 封面比例键：与微信 picCrop_<key> 下划线键名一一对应，后续加 16_9 / 3_4 比例只需添字面量 */
export type CoverRatioKey = 'picCrop_235_1' | 'picCrop_1_1'

/** 官方默认居中裁剪：图比目标比例宽 → 高度占满、宽取 aspect/imgAR 居中；反之宽度占满 */
export function coverCenterCrop(aspect: number, imgAR: number): CoverCropTuple {
  if (imgAR >= aspect) {
    const w = aspect / imgAR;
    return [(1 - w) / 2, 0, (1 + w) / 2, 1];
  }
  const h = imgAR / aspect;
  return [0, (1 - h) / 2, 1, (1 + h) / 2];
}

/** 组合封面图宽高比：2.35:1 与 1:1 两档横向合并共用高度 → 2.35 + 1 = 3.35 */
export const COVER_COMBINED_AR = 2.35 + 1;

/** 默认裁法：组合图（AR≈3.35）里 2.35:1 一档裁最左段、1:1 一档裁最右段（宽度比 2.35 : 1）；其余按官方居中 */
export function coverDefaultCrop(aspect: number, imgAR: number): CoverCropTuple {
  if (Math.abs(imgAR - COVER_COMBINED_AR) < 0.03) {
    const mainFrac = 2.35 / COVER_COMBINED_AR;
    // aspect=2.35 取左段 [0, mainFrac]；aspect=1 取右段 [mainFrac, 1]
    return aspect === 2.35 ? [0, 0, mainFrac, 1] : [mainFrac, 0, 1, 1];
  }
  return coverCenterCrop(aspect, imgAR);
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
