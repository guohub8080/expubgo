/**
 * 图片瀑布流的排布（纯计算，不含组件）：素材库页与各处「从素材库选」的选择器共用。
 * 每块默认占一列（一样宽），高度跟着图片自己的比例走；特别长的竖图限高（图框跟着变窄、在一列里居中，两边留白）。
 * 可以让横图占好几列（wideSpan）：横图本来就适合横着铺，挤在一列里只剩一条小窄带。
 * 按顺序把每一块放进眼下最矮的地方，摆出来的位置由组件直接写死，所以列表的顺序还是调用方给的顺序。
 */
import { clamp, defaultTo } from 'es-toolkit/compat'
import { isNotNil } from 'es-toolkit/predicate'

/** 砖之间的间隙（像素）：左右与上下都一样 */
export const FLOW_GAP = 12
/** 一列的目标宽度（像素）：放得下几列就排几列 */
export const FLOW_COLUMN_WIDTH = 200
/** 竖图最高到一列宽的多少倍；再高的图不再拉高 */
export const FLOW_MAX_PORTRAIT = 4 / 3

/** 高度只差这么点算一样高（浮点误差）：真正更矮的那一列才算更矮 */
const FLOW_EPSILON = 1e-6

/** 横图占几列：宽高比不小于 minRatio 的占 columns 列，其余占一列 */
export interface I_FlowWideSpan {
  minRatio: number
  columns: number
}

export interface I_FlowOptions {
  /** 一列的目标宽度（像素）：放得下几列就排几列；缺省 200 */
  columnWidth?: number
  /** 最少排几列；缺省 1 */
  minColumns?: number
  /** 砖之间的间隙（像素）；缺省 12 */
  gap?: number
  /** 竖图最高到一列宽的多少倍；缺省 4/3 */
  maxPortrait?: number
  /** 图下面附带的说明（名称、日期那一类）的高度（像素），算砖高时加上；缺省不加 */
  captionHeight?: number
  /** 横图占几列；不给就都占一列 */
  wideSpan?: I_FlowWideSpan
}

/** 一块砖的位置与尺寸 */
export interface I_FlowTile {
  /** 占的是哪几列里最左边的那一列（从 0 起） */
  column: number
  /** 占几列 */
  span: number
  /** 砖顶离整片顶部多远（像素） */
  top: number
  /** 整块砖多宽（像素）：占几列就是几列宽加上中间的间隙 */
  width: number
  /** 图框的宽、高（像素）：与图片同一个比例；限高的竖图比砖窄 */
  imageWidth: number
  imageHeight: number
  /** 整块砖多高（图框 + 说明） */
  height: number
}

/** 容器这么宽时排几列、每列多宽（各列平分剩下的宽度） */
export function flowColumns(props: { width: number } & I_FlowOptions): { columnCount: number; columnWidth: number } {
  const target = defaultTo(props.columnWidth, FLOW_COLUMN_WIDTH)
  const gap = defaultTo(props.gap, FLOW_GAP)
  const columnCount = Math.max(defaultTo(props.minColumns, 1), Math.floor((props.width + gap) / (target + gap)))
  return { columnCount, columnWidth: (props.width - (columnCount - 1) * gap) / columnCount }
}

/**
 * 把一组图片（按宽高比）摆进容器：返回每一块砖的位置，以及整片的高度。
 * 占一列的砖放进眼下最矮的一列；占几列的砖找「这几列里最高的那一列」最矮的一段落下去
 * （一样高时挑里面高矮差最小的，砖上方的空洞小）。
 */
export function layoutFlow(props: { width: number; ratios: number[] } & I_FlowOptions): {
  tiles: I_FlowTile[]
  height: number
  columnCount: number
  columnWidth: number
} {
  const gap = defaultTo(props.gap, FLOW_GAP)
  const maxPortrait = defaultTo(props.maxPortrait, FLOW_MAX_PORTRAIT)
  const captionHeight = defaultTo(props.captionHeight, 0)
  const { columnCount, columnWidth } = flowColumns(props)
  const columnHeights = new Array<number>(columnCount).fill(0)
  const tiles = props.ratios.map((ratio): I_FlowTile => {
    const safeRatio = ratio > 0 ? ratio : 1
    const span = clamp(isNotNil(props.wideSpan) && safeRatio >= props.wideSpan.minRatio ? props.wideSpan.columns : 1, 1, columnCount)
    let column = 0
    let top = Number.POSITIVE_INFINITY
    let ragged = Number.POSITIVE_INFINITY
    for (let start = 0; start + span <= columnCount; start += 1) {
      const slice = columnHeights.slice(start, start + span)
      const startTop = Math.max(...slice)
      const startRagged = startTop - Math.min(...slice)
      if (startTop < top - FLOW_EPSILON || (Math.abs(startTop - top) <= FLOW_EPSILON && startRagged < ragged - FLOW_EPSILON)) {
        column = start
        top = startTop
        ragged = startRagged
      }
    }
    const width = columnWidth * span + gap * (span - 1)
    // 横图、方图撑满整块砖；竖图最高到限，图框跟着变窄（比例不变，整张都看得到）
    const imageHeight = Math.min(width / safeRatio, width * maxPortrait)
    const imageWidth = imageHeight * safeRatio
    const height = imageHeight + captionHeight
    for (let index = column; index < column + span; index += 1) columnHeights[index] = top + height + gap
    return { column, span, top, width, imageWidth, imageHeight, height }
  })
  const bottom = Math.max(0, ...columnHeights)
  return { tiles, height: tiles.length === 0 ? 0 : bottom - gap, columnCount, columnWidth }
}
