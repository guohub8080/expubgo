/**
 * 图片墙的格子（纯计算，不含组件）：素材库页与各处「从素材库选」的选择器共用，排法一样。
 * 正方形格子，每张图按宽高比占几格（2026-12-08 站长：「按照比例来占用网格」——1:1 占 1 格；横图占 2 / 3 / 4 格宽，竖图同理占高，最多 4 格）。
 * 分档的分界按常用比例来（站长：「用常用比例分界可以吗，我想的是 16:9 和 4:3 都应该是一种占位」）：
 *   0.8 – 1.25              1×1          1:1、5:4、4:5
 *   1.25 – 2.5（竖图取倒数）    2×1（竖 1×2）   4:3、3:2、16:9、2:1、2.35:1（封面）、21:9
 *   2.5 – 3.5               3×1（竖 1×3）   3:1、3.35:1（封面制作拼出的长图）
 *   更大 / 更长               4×1（竖 1×4）   全景、长截图（到顶）
 * 图整张显示、不裁（站长选的）：放进自己那几格，放不满就居中、边上留白。
 * 哪里有空位由后面的图补上（排布交给网格的紧密填充），所以顺序只是基本不变。
 */
import type { CSSProperties } from 'react'

/** 格与格之间的间隙（像素） */
export const FLOW_GAP = 12

/** 一块砖占几格：几列宽 × 几行高 */
export interface I_FlowBox {
  columns: number
  rows: number
}

/** 方图一档的上界（宽高比）；竖图取倒数 */
const SQUARE_MAX_RATIO = 1.25
/** 常见横图一档的上界 */
const WIDE_MAX_RATIO = 2.5
/** 超宽横图一档的上界 */
const PANORAMA_MAX_RATIO = 3.5
/** 最多占几格 */
const MAX_SPAN = 4

/** 长边占几格 */
function spanOf(longRatio: number): number {
  if (longRatio <= SQUARE_MAX_RATIO) return 1
  if (longRatio <= WIDE_MAX_RATIO) return 2
  if (longRatio <= PANORAMA_MAX_RATIO) return 3
  return MAX_SPAN
}

/** 一张图占几格（宽高比 = 宽 ÷ 高；认不出的按方图） */
export function flowBoxOf(ratio: number): I_FlowBox {
  const safeRatio = ratio > 0 ? ratio : 1
  return safeRatio >= 1 ? { columns: spanOf(safeRatio), rows: 1 } : { columns: 1, rows: spanOf(1 / safeRatio) }
}

/** 容器这么宽时排几列：再窄也两列；460 起三列、640 起四列、820 起五列、1000 起六列、1190 起七列（常见窗口下每格 170 上下） */
export function flowColumnsOf(width: number): number {
  if (width >= 1190) return 7
  if (width >= 1000) return 6
  if (width >= 820) return 5
  if (width >= 640) return 4
  if (width >= 460) return 3
  return 2
}

/** 一格多宽（像素）：各列平分剩下的宽度 */
export function flowCellOf(props: { width: number; columns: number }): number {
  return (props.width - (props.columns - 1) * FLOW_GAP) / props.columns
}

/** 这张图在这一片里实际占几格：横图要的列数比容器还多时，夹到容器宽（不能让网格悄悄多长出一列） */
export function flowBoxIn(props: { box: I_FlowBox; columns: number }): I_FlowBox {
  return { columns: Math.min(props.box.columns, props.columns), rows: props.box.rows }
}

/**
 * 砖的样式：占几格，外加图要用的两个量——`--r` 是宽高比，`--h` 是砖里图片区域的高（像素）。
 * 砖的高 = 几行 ×（一格 + 说明）+ 行间的间隙，图片区域 = 砖减去底下的说明。
 */
export function flowTileStyle(props: { box: I_FlowBox; ratio: number; cell: number; captionHeight: number }): CSSProperties {
  const captionGap = props.captionHeight > 0 ? FLOW_GAP + props.captionHeight : 0
  return {
    gridColumn: `span ${props.box.columns}`,
    gridRow: `span ${props.box.rows}`,
    '--r': String(props.ratio > 0 ? props.ratio : 1),
    '--h': `${props.box.rows * props.cell + (props.box.rows - 1) * captionGap}px`,
  } as CSSProperties
}

/**
 * 图（连同包着它的那一层）的样式：整张放进自己那几格——宽不超过砖、高不超过图片区域，比例不变（高按 `--r` 跟着宽走）。
 * 宽是算出来的确定值，所以这一层可以自己当容器查询的锚点（图够不够宽、放不放得下悬停操作钮，按它的宽度问）。
 */
export function flowFigureStyle(props: { box: I_FlowBox; cell: number }): CSSProperties {
  return {
    width: `min(${props.box.columns * props.cell + (props.box.columns - 1) * FLOW_GAP}px, calc(var(--h) * var(--r)))`,
    aspectRatio: 'var(--r)',
  }
}
