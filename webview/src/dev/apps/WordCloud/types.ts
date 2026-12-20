/**
 * ExPubGo 词云工作台领域类型定义。
 */
import type { MaskBitmap } from './engine/mask'

export type WordCloudTabKey = 'content' | 'shape' | 'config' | 'image' | 'font'

export type ShapeKind =
  | 'square'
  | 'rect16x9'
  | 'rect4x3'
  | 'circle'
  | 'triangle'
  | 'diamond'
  | 'star'
  | 'heart'
  | 'hexagon'
  | 'cross'
  | 'moon'
  | 'drop'
  | 'ellipse'
  | 'ring'
  | 'arrow'
  | 'octagon'
  | 'flower'

export type ColorMode = 'default' | 'colors' | 'gradient'
export type CalcMode = 'default' | 'strict' | 'max'
export type GapMode = 'default' | 'solo'
export type WordsCountMode = 'auto' | 'keep' | 'custom'
export type AngleMode = 'zero' | 'random' | 'custom'
export type ExportFormat = 'png' | 'jpeg' | 'svg' | 'pdf'
export type ExportPreset = 'original' | 'ppt' | 'wall' | 'wechat' | 'a3'

export type WordBgKind = 'none' | 'solid' | 'grid'
export type WordGridStyle = 'tian' | 'mi'

/** 单词背景框配置（无 / 纯色底框 / 书法田字格·米字格） */
export interface WordBgBox {
  kind: WordBgKind
  /** 纯色底框或方格底色；缺省由配色引擎自动推导 */
  bgColor?: string
  /** 边框与格线颜色（grid 模式有效） */
  borderColor?: string
  /** 圆角比例（相对短边，solid 模式默认 0.14） */
  radiusRatio?: number
  /** 格线样式：田字格或米字格 */
  gridStyle?: WordGridStyle
}

export interface WordRow {
  id: number
  text: string
  weight: number
  /** 'auto' 或 '#rrggbb' */
  color: string
  /** 单词背景框 */
  bgBox: WordBgBox
  /** 'auto' 或角度数值（-180..360） */
  angle: number | 'auto'
  isVertical: boolean
  isRepeat: boolean
  isLocked: boolean
  /** 可变字体字重：400 常规 / 700 粗体 */
  fontWeight: number
  /** 逐词字体 key（guohub-fonts family id 或上传字体 id；缺省跟随全局主字体） */
  fontFamily?: string
}

export interface CustomShapeState {
  href: string
  mask: MaskBitmap
  label: string
}

export interface OverlayImageItem {
  id: string
  href: string
  width: number
  height: number
  name: string
}

export interface PlacedOverlayImage {
  id: string
  href: string
  x: number
  y: number
  w: number
  h: number
}

export interface PalettePreset {
  id: string
  name: string
  colors: readonly string[]
}

export interface WordCloudFontOption {
  key: string
  label: string
  group: 'cjk' | 'latin' | 'mono' | 'custom'
  description: string
  isVariable: boolean
}
