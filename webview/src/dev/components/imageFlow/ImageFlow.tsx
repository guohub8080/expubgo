/** @jsxImportSource react */
/**
 * 图片墙（公共件）：素材库页与各处「从素材库选」的选择器都用它，排法一样（2026-12-08 站长：「素材库和 modal 里的素材库都是一样的」）。
 * 正方形格子，每张图按宽高比占几格（分档见 flowBox），图整张显示、不裁，放不满就居中、边上留白。
 * 排布交给网格的紧密填充（哪里有空位由后面的图补上），所以顺序只是基本不变。
 * 排几列看容器多宽（flowColumnsOf），一行的高 = 一格 + 说明；横图要的列数比容器还多时夹到容器宽——
 * 不能指望网格自己夹：占格超过列数时它会悄悄多长出一列，格子全乱。
 * 容器宽度靠 useElementWidth 量（首次在布局阶段量好）。宽度还没量到的那一帧先不摆砖、拿一块最小高度撑着：
 * 按没量到的宽度算出来格子是负数，页面会塌一下，浏览器就把滚动位置收回去了。
 * 图的比例由调用方给（通常是 useImageRatios 量的）；没量够（isReady 为 false）先画骨架。
 * 这里只管格子：每一块砖里画什么交给 renderTile（图的那一层用 flowFigureStyle 定大小）。
 */
import { useRef, type CSSProperties, type ReactNode } from 'react'
import { cn } from '@shadcn/lib/utils.ts'
import { defaultTo } from 'es-toolkit/compat'
import { FLOW_GAP, flowBoxIn, flowBoxOf, flowCellOf, flowColumnsOf, flowFigureStyle, flowTileStyle, type I_FlowBox } from './flowBox'
import { useElementWidth } from './useElementWidth'

/** 骨架块的假比例：横、竖、方轮着来，摆出来就是格子的样子 */
const SKELETON_RATIOS = [2.35, 1, 0.58, 1.33, 1, 1.78, 0.8, 1.5, 1, 2.35, 1, 0.58, 1.33, 1, 1.78, 0.8, 1.5, 1, 2.35, 1]

/** 摆好的一块砖：砖里画什么由调用方给 */
export interface I_FlowTileSlot<T> {
  item: T
  /** 这块砖实际占几格（横图要的列数比容器还多时已经夹过） */
  box: I_FlowBox
  /** 一格多宽（像素）：图的那一层用它定大小（flowFigureStyle） */
  cell: number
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
  /** 图下面附带的说明（名称、日期那一类）的高度（像素），加在每一行的高上；缺省不加 */
  captionHeight?: number
  /** 加在每一块砖的外层上（砖里几个元素要跟着整块砖的悬停一起变时给 `group`） */
  tileClassName?: string
  /** 每一块砖的外层属性（data-* 一类） */
  tileAttributesOf?: (item: T) => Record<string, string>
  /** 骨架摆几块；缺省 20（素材库一页的量） */
  skeletonCount?: number
}

export default function ImageFlow<T>(props: I_ImageFlowProps<T>) {
  const rootRef = useRef<HTMLDivElement>(null)
  const width = useElementWidth(rootRef)
  const columns = flowColumnsOf(width)
  const cell = flowCellOf({ width, columns })
  const isShowTiles = props.isReady !== false
  const captionHeight = defaultTo(props.captionHeight, 0)
  const ratios = isShowTiles
    ? props.items.map((item, index) => props.ratioOf(item, index))
    : SKELETON_RATIOS.slice(0, defaultTo(props.skeletonCount, SKELETON_RATIOS.length))

  return (
    <div ref={rootRef}>
      {width > 0 ? (
        <div
          className="grid grid-flow-dense"
          style={{ gridTemplateColumns: `repeat(${columns}, minmax(0, 1fr))`, gridAutoRows: cell + captionHeight, gap: FLOW_GAP, '--cols': String(columns) } as CSSProperties}
          aria-hidden={!isShowTiles}
        >
          {ratios.map((ratio, index) => {
            const box = flowBoxIn({ box: flowBoxOf(ratio), columns })
            return (
              <div
                key={isShowTiles ? props.keyOf(props.items[index]) : index}
                {...(isShowTiles ? props.tileAttributesOf?.(props.items[index]) : {})}
                className={cn('relative', props.tileClassName)}
                style={flowTileStyle({ box, ratio, cell, captionHeight })}
              >
                {isShowTiles ? props.renderTile({ item: props.items[index], box, cell }) : (
                  <div className="flex h-full flex-col">
                    <div className="flex min-h-0 flex-1 items-center justify-center">
                      <div className="animate-pulse rounded-lg bg-muted" style={flowFigureStyle({ box, cell })} />
                    </div>
                    {captionHeight > 0 && (
                      <div className="shrink-0 pt-1.5" style={{ height: captionHeight }}>
                        <div className="h-3 w-3/5 animate-pulse rounded bg-muted" />
                        <div className="mt-1 h-2.5 w-2/5 animate-pulse rounded bg-muted" />
                      </div>
                    )}
                  </div>
                )}
              </div>
            )
          })}
        </div>
      ) : (
        // 宽度还没量到：先撑着，别让页面塌一下
        <div className="min-h-[60vh]" aria-hidden />
      )}
    </div>
  )
}
