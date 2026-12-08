/** @jsxImportSource react */
/**
 * 瀑布流的缩略图（2026-12-08 站长：「用那种瀑布流的布局，不用那么周正了」；尺寸规则他选的是「等宽，高度随比例」）：
 * 每块一样宽，高度跟着图片自己的比例走、不裁切；特别长的竖图限高（最高是一列宽的 4:3），
 * 图框跟着变窄、居中，两边留白——留白落在素材区那张卡的底上。
 * 按顺序把每一块放进眼下最矮的一列（排布是 utils 里的纯计算 layoutFlow），位置直接写死（absolute），
 * 所以列表里的顺序还是接口给的顺序（最新在前）。排几列看容器多宽，窗口伸缩时重排。
 * 整片的高度是算出来写死的，所以**宽度还没量到的那一帧不能塌**：那一帧先按卡宽的最小高度撑着（`min-h-[90cqw]`，
 * cqw 量的是素材区那张卡），量到了再换成算出来的高度。塌过一下的话，浏览器会把滚动位置收回去——
 * 人滚在页底用底部翻页器翻页，「回到列表顶」就白做了（冒烟里量到：滚动位置被收回 0）。
 * 接口不给图片尺寸，比例靠 useImageRatios 加载后量；没量够之前先画骨架。
 * 图片地址不能带来源（带了只给占位图），所以显式写 no-referrer。
 */
import { useRef, type CSSProperties } from 'react'
import { Copy, ImageOff, Trash2 } from 'lucide-react'
import { getDayjs } from '@dev/utils/utDateTime/exDayjs'
import type { I_MaterialItem, T_MaterialType } from '@dev/wechatApi'
import { useElementWidth } from '../hooks/useElementWidth'
import { markImageBroken, useImageRatios } from '../hooks/useImageRatios'
import { FLOW_GAP, flowColumns, layoutFlow, materialNameOf } from '../utils'

interface I_MaterialFlowProps {
  items: I_MaterialItem[]
  type: T_MaterialType
  isDisabled: boolean
  onOpen: (item: I_MaterialItem) => void
  onCopyUrl: (item: I_MaterialItem) => void
  onCopyId: (item: I_MaterialItem) => void
  onDelete: (item: I_MaterialItem) => void
}

/**
 * 骨架块的假比例：横、竖、方轮着来，摆出来就是瀑布流的样子。
 * 一共给一整页的量（20 块）：骨架要与真砖差不多高，翻页时页面才不会先缩一下
 */
const SKELETON_RATIOS = [2.35, 1, 0.58, 1.33, 1, 1.78, 0.8, 1.5, 1, 2.35, 1, 0.58, 1.33, 1, 1.78, 0.8, 1.5, 1, 2.35, 1]
/** 图框至少这么宽（像素）才放得下三个悬停操作钮 */
const ACTIONS_MIN_WIDTH = 110

/** 整片的根：宽度没量到的那一帧靠最小高度撑着，量到了高度写死 */
function flowRootStyle({ width, height }: { width: number; height: number }): { className: string; style: CSSProperties } {
  return width > 0 ? { className: 'relative', style: { height } } : { className: 'relative min-h-[90cqw]', style: {} }
}

/** 砖的落点：左缘按列算 */
const tileLeftStyle = ({ column, columnWidth }: { column: number; columnWidth: number }): { left: number } => ({ left: column * (columnWidth + FLOW_GAP) })

/** 骨架块：按瀑布流摆的灰色占位（宽度已知时用） */
function SkeletonTiles({ width }: { width: number }) {
  const layout = layoutFlow({ width, ratios: SKELETON_RATIOS })
  const { columnWidth } = flowColumns({ width })
  return (
    <>
      {layout.tiles.map((tile, index) => (
        <div key={index} className="absolute" style={{ ...tileLeftStyle({ column: tile.column, columnWidth }), top: tile.top, width: columnWidth }}>
          <div className="mx-auto animate-pulse rounded-lg bg-muted" style={{ width: tile.imageWidth, height: tile.imageHeight }} />
          <div className="pt-1.5"><div className="h-3 w-3/5 animate-pulse rounded bg-muted" /><div className="mt-1 h-2.5 w-2/5 animate-pulse rounded bg-muted" /></div>
        </div>
      ))}
    </>
  )
}

/** 骨架：素材还在取的时候先按瀑布流摆一圈灰块，与真砖同形 */
export function FlowSkeleton() {
  const rootRef = useRef<HTMLDivElement>(null)
  const width = useElementWidth(rootRef)
  const root = flowRootStyle({ width, height: layoutFlow({ width, ratios: SKELETON_RATIOS }).height })
  return (
    <div ref={rootRef} className={root.className} style={root.style} aria-hidden>
      {width > 0 && <SkeletonTiles width={width} />}
    </div>
  )
}

export default function MaterialFlow({ items, type, isDisabled, onOpen, onCopyUrl, onCopyId, onDelete }: I_MaterialFlowProps) {
  const rootRef = useRef<HTMLDivElement>(null)
  const width = useElementWidth(rootRef)
  /** 缩略图地址：图片素材是它自己，图文素材是首篇封面 */
  const thumbUrls = items.map((item) => (type === 'news' ? item.thumbUrl : item.url))
  const { ratioOf, isBroken, isReady } = useImageRatios(thumbUrls)
  const layout = layoutFlow({ width, ratios: thumbUrls.map((url) => ratioOf(url)) })
  const isLaidOut = width > 0 && isReady
  const root = flowRootStyle({ width, height: isLaidOut ? layout.height : layoutFlow({ width, ratios: SKELETON_RATIOS }).height })
  const { columnWidth } = flowColumns({ width })

  return (
    <div ref={rootRef} className={root.className} style={root.style}>
      {isLaidOut ? items.map((item, index) => {
        const thumbUrl = thumbUrls[index]
        const tile = layout.tiles[index]
        const name = materialNameOf(item)
        return (
          <div
            key={item.mediaId}
            data-material-id={item.mediaId}
            className="group absolute"
            style={{ ...tileLeftStyle({ column: tile.column, columnWidth }), top: tile.top, width: columnWidth }}
          >
            <button type="button" onClick={() => onOpen(item)} className="block w-full text-left" title={name}>
              {/* 图框与原图同一个比例：整张都看得到、不裁；限高的竖图比一列窄，居中 */}
              <div className="relative mx-auto overflow-hidden rounded-lg" style={{ width: tile.imageWidth, height: tile.imageHeight }}>
                {isBroken(thumbUrl) ? (
                  <div className="flex h-full items-center justify-center text-muted-foreground/40"><ImageOff className="size-8" /></div>
                ) : (
                  <img
                    src={thumbUrl}
                    alt=""
                    decoding="async"
                    referrerPolicy="no-referrer"
                    draggable={false}
                    onError={() => markImageBroken(thumbUrl)}
                    className="h-full w-full object-contain transition-transform duration-300 group-hover:scale-[1.03]"
                  />
                )}
              </div>
              <div className="pt-1.5">
                <p className="truncate text-xs leading-5">{name}</p>
                <p className="truncate text-[11px] leading-4 text-muted-foreground">{item.updateTime > 0 ? getDayjs(item.updateTime * 1000).format('YYYY-MM-DD') : ''}</p>
              </div>
            </button>
            {/* 悬停出操作钮，压在图的右上角（图框居中，右缘按图框算）；图框太窄的（限高后仍然很窄的超长图）不给，去详情里复制、删 */}
            {tile.imageWidth >= ACTIONS_MIN_WIDTH && (
              <div className="absolute top-1.5 flex gap-1" style={{ right: (columnWidth - tile.imageWidth) / 2 + 6 }}>
                {/* 复制 ID */}
                <button
                  type="button"
                  onClick={() => onCopyId(item)}
                  aria-label="复制 ID"
                  title="复制 ID"
                  className="flex size-7 items-center justify-center rounded-md bg-white/90 font-mono text-[10px] font-semibold text-neutral-700 opacity-0 shadow-sm transition-opacity duration-150 hover:bg-white group-hover:opacity-100 focus-visible:opacity-100"
                >
                  ID
                </button>
                {item.url !== '' && (
                  <button
                    type="button"
                    onClick={() => onCopyUrl(item)}
                    aria-label="复制地址"
                    title="复制地址"
                    className="flex size-7 items-center justify-center rounded-md bg-white/90 text-neutral-700 opacity-0 shadow-sm transition-opacity duration-150 hover:bg-white group-hover:opacity-100 focus-visible:opacity-100"
                  >
                    <Copy className="size-3.5" />
                  </button>
                )}
                <button
                  type="button"
                  onClick={() => onDelete(item)}
                  aria-label="删除"
                  title="删除"
                  disabled={isDisabled}
                  className="flex size-7 items-center justify-center rounded-md bg-white/90 text-neutral-700 opacity-0 shadow-sm transition-all duration-150 hover:bg-red-50 hover:text-red-600 group-hover:opacity-100 focus-visible:opacity-100 disabled:pointer-events-none"
                >
                  <Trash2 className="size-3.5" />
                </button>
              </div>
            )}
          </div>
        )
      }) : (width > 0 && <SkeletonTiles width={width} />)}
    </div>
  )
}
