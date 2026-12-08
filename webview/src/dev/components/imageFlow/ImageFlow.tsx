/** @jsxImportSource react */
/**
 * 图片瀑布流（公共件）：素材库页与各处「从素材库选」的选择器都用它。
 * 每块一样宽，高度跟着图片自己的比例走、不裁切；特别长的竖图限高，图框跟着变窄、在一列里居中，两边留白。
 * 按顺序把每一块放进眼下最矮的一列（排布是 flowLayout 里的纯计算），位置直接写死，
 * 所以列表的顺序还是调用方给的顺序。排几列看容器多宽，窗口伸缩时重排。
 * 整片的高度是算出来写死的，所以**宽度还没量到的那一帧不能塌**：那一帧先按容器宽的最小高度撑着（`min-h-[90cqw]`，
 * 自己外面这一层就是容器查询的锚点），量到了再换成算出来的高度。塌过一下的话，浏览器会把滚动位置收回去。
 * 图的比例由调用方给（通常是 useImageRatios 量的）；没量够（isReady 为 false）先画骨架。
 * 这里只管摆位置：每一块砖里画什么交给 renderTile。
 */
import { useRef, type ReactNode } from 'react'
import { cn } from '@shadcn/lib/utils.ts'
import { defaultTo } from 'es-toolkit/compat'
import { FLOW_GAP, layoutFlow, type I_FlowWideSpan } from './flowLayout'
import { useElementWidth } from './useElementWidth'

/** 骨架块的假比例：横、竖、方轮着来，摆出来就是瀑布流的样子 */
const SKELETON_RATIOS = [2.35, 1, 0.58, 1.33, 1, 1.78, 0.8, 1.5, 1, 2.35, 1, 0.58, 1.33, 1, 1.78, 0.8, 1.5, 1, 2.35, 1]

/** 摆好的一块砖：位置已经定下，砖里画什么由调用方给 */
export interface I_FlowTileSlot<T> {
  item: T
  /** 整块砖多宽（像素）：占一列时就是一列宽；横图占几列就是几列宽 */
  tileWidth: number
  /** 图框的宽、高（像素）：与图片同一个比例；限高的竖图比一列窄 */
  imageWidth: number
  imageHeight: number
}

export interface I_ImageFlowProps<T> {
  items: T[]
  keyOf: (item: T) => string
  /** 每张图的宽高比（宽 ÷ 高）；认不出的按 1 给 */
  ratioOf: (item: T, index: number) => number
  /** 画一块砖：图、说明、悬停操作钮都在这里 */
  renderTile: (slot: I_FlowTileSlot<T>) => ReactNode
  /** 图的比例量够了没有；没量够先画骨架 */
  isReady?: boolean
  /** 图下面附带的说明（名称、日期那一类）的高度（像素），算砖高时加上；缺省不加 */
  captionHeight?: number
  /** 一列的目标宽度（像素）：放得下几列就排几列；缺省 200 */
  columnWidth?: number
  /** 最少排几列；缺省 1 */
  minColumns?: number
  /** 砖之间的间隙（像素）；缺省 12 */
  gap?: number
  /** 竖图最高到一列宽的多少倍；缺省 4/3 */
  maxPortrait?: number
  /** 横图占几列；不给就都占一列 */
  wideSpan?: I_FlowWideSpan
  /** 加在每一块砖的外层上（砖里几个元素要跟着整块砖的悬停一起变时给 `group`） */
  tileClassName?: string
  /** 每一块砖的外层属性（data-* 一类） */
  tileAttributesOf?: (item: T) => Record<string, string>
  /** 骨架摆几块；缺省 20（素材库一页的量） */
  skeletonCount?: number
}

/** 图框：与图片同一个比例、在一列里居中；里面画什么由调用方给（通常是 <img>） */
export function FlowImageBox<T>({ slot, className, children }: { slot: I_FlowTileSlot<T>; className?: string; children: ReactNode }) {
  return (
    <div className={cn('mx-auto overflow-hidden', className)} style={{ width: slot.imageWidth, height: slot.imageHeight }}>
      {children}
    </div>
  )
}

export default function ImageFlow<T>(props: I_ImageFlowProps<T>) {
  const rootRef = useRef<HTMLDivElement>(null)
  const width = useElementWidth(rootRef)
  const gap = defaultTo(props.gap, FLOW_GAP)
  const captionHeight = defaultTo(props.captionHeight, 0)
  const options = {
    columnWidth: props.columnWidth,
    minColumns: props.minColumns,
    gap: props.gap,
    maxPortrait: props.maxPortrait,
    captionHeight: props.captionHeight,
    wideSpan: props.wideSpan,
  }
  const isShowTiles = width > 0 && props.isReady !== false
  const { tiles, height, columnWidth } = isShowTiles
    ? layoutFlow({ width, ratios: props.items.map((item, index) => props.ratioOf(item, index)), ...options })
    : layoutFlow({ width, ratios: SKELETON_RATIOS.slice(0, defaultTo(props.skeletonCount, SKELETON_RATIOS.length)), ...options })

  return (
    <div className="@container">
      {/* 宽度没量到的那一帧靠最小高度撑着，量到了高度写死 */}
      <div ref={rootRef} className={width > 0 ? 'relative' : 'relative min-h-[90cqw]'} style={width > 0 ? { height } : undefined} aria-hidden={!isShowTiles}>
        {width > 0 && tiles.map((tile, index) => (
          <div
            key={isShowTiles ? props.keyOf(props.items[index]) : index}
            {...(isShowTiles ? props.tileAttributesOf?.(props.items[index]) : {})}
            className={cn('absolute', props.tileClassName)}
            style={{ left: tile.column * (columnWidth + gap), top: tile.top, width: tile.width }}
          >
            {isShowTiles ? props.renderTile({ item: props.items[index], tileWidth: tile.width, imageWidth: tile.imageWidth, imageHeight: tile.imageHeight }) : (
              <>
                <div className="mx-auto animate-pulse rounded-lg bg-muted" style={{ width: tile.imageWidth, height: tile.imageHeight }} />
                {captionHeight > 0 && (
                  <div className="pt-1.5">
                    <div className="h-3 w-3/5 animate-pulse rounded bg-muted" />
                    <div className="mt-1 h-2.5 w-2/5 animate-pulse rounded bg-muted" />
                  </div>
                )}
              </>
            )}
          </div>
        ))}
      </div>
    </div>
  )
}
