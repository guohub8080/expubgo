/** @jsxImportSource react */
/**
 * 素材页的瀑布流：排布交给公共件 ImageFlow（每块一样宽、高度跟着图片的比例走、按顺序落进最矮的一列），
 * 这里只管每一块砖里画什么——图、名称、日期、悬停操作钮。
 * 2026-12-08 站长：「用那种瀑布流的布局，不用那么周正了」；尺寸规则他选的是「等宽，高度随比例」。
 * 至少排两列；图下面带两行说明（名称、日期），算砖高时算进去。
 * 接口不给图片尺寸，比例靠 useImageRatios 加载后量；没量够之前先画骨架（公共件自带）。
 * 图片地址不能带来源（带了只给占位图），所以显式写 no-referrer。
 */
import { Copy, ImageOff, Trash2 } from 'lucide-react'
import { getDayjs } from '@dev/utils/utDateTime/exDayjs'
import type { I_MaterialItem, T_MaterialType } from '@dev/wechatApi'
import ImageFlow, { FlowImageBox } from '@dev/components/imageFlow/ImageFlow'
import { markImageBroken, useImageRatios } from '@dev/components/imageFlow/useImageRatios'
import { materialNameOf } from '../utils'

interface I_MaterialFlowProps {
  items: I_MaterialItem[]
  type: T_MaterialType
  onOpen: (item: I_MaterialItem) => void
  onCopyUrl: (item: I_MaterialItem) => void
  onCopyId: (item: I_MaterialItem) => void
  /** 点了「删除」：这里不删，页面只弹一句说明（去公众平台后台删） */
  onDelete: (item: I_MaterialItem) => void
}

/** 图下面两行字（名称、日期）连同上边距的高度（像素）：算砖高时加上 */
const FLOW_CAPTION_HEIGHT = 42
/** 至少排两列：窄窗口里也不收成一列 */
const FLOW_MIN_COLUMNS = 2
/** 图框至少这么宽（像素）才放得下三个悬停操作钮 */
const ACTIONS_MIN_WIDTH = 110

const materialKeyOf = (item: I_MaterialItem): string => item.mediaId
const placeholderRatio = (): number => 1
const renderNothing = (): null => null

/** 骨架：素材还在取的时候先按瀑布流摆一圈灰块（公共件自带的），与真砖同形 */
export function FlowSkeleton() {
  return (
    <ImageFlow<I_MaterialItem>
      items={[]}
      keyOf={materialKeyOf}
      ratioOf={placeholderRatio}
      renderTile={renderNothing}
      isReady={false}
      minColumns={FLOW_MIN_COLUMNS}
      captionHeight={FLOW_CAPTION_HEIGHT}
    />
  )
}

export default function MaterialFlow({ items, type, onOpen, onCopyUrl, onCopyId, onDelete }: I_MaterialFlowProps) {
  /** 缩略图地址：图片素材是它自己，图文素材是首篇封面 */
  const thumbUrlOf = (item: I_MaterialItem): string => (type === 'news' ? item.thumbUrl : item.url)
  const { ratioOf, isBroken, isReady } = useImageRatios(items.map(thumbUrlOf))

  return (
    <ImageFlow<I_MaterialItem>
      items={items}
      keyOf={materialKeyOf}
      ratioOf={(item) => ratioOf(thumbUrlOf(item))}
      isReady={isReady}
      captionHeight={FLOW_CAPTION_HEIGHT}
      minColumns={FLOW_MIN_COLUMNS}
      tileClassName="group"
      tileAttributesOf={(item) => ({ 'data-material-id': item.mediaId })}
      renderTile={({ item, tileWidth, imageWidth, imageHeight }) => {
        const thumbUrl = thumbUrlOf(item)
        const name = materialNameOf(item)
        return (
          <>
            <button type="button" onClick={() => onOpen(item)} className="block w-full text-left" title={name}>
              {/* 图框与原图同一个比例：整张都看得到、不裁；限高的竖图比一列窄，居中 */}
              <FlowImageBox slot={{ item, tileWidth, imageWidth, imageHeight }} className="relative rounded-lg">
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
              </FlowImageBox>
              <div className="pt-1.5">
                <p className="truncate text-xs leading-5">{name}</p>
                <p className="truncate text-[11px] leading-4 text-muted-foreground">{item.updateTime > 0 ? getDayjs(item.updateTime * 1000).format('YYYY-MM-DD') : ''}</p>
              </div>
            </button>
            {/* 悬停出操作钮，压在图的右上角（图框居中，右缘按图框算）；图框太窄的（限高后仍然很窄的超长图）不给，去详情里复制、删 */}
            {imageWidth >= ACTIONS_MIN_WIDTH && (
              <div className="absolute top-1.5 flex gap-1" style={{ right: (tileWidth - imageWidth) / 2 + 6 }}>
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
                  className="flex size-7 items-center justify-center rounded-md bg-white/90 text-neutral-700 opacity-0 shadow-sm transition-all duration-150 hover:bg-red-50 hover:text-red-600 group-hover:opacity-100 focus-visible:opacity-100"
                >
                  <Trash2 className="size-3.5" />
                </button>
              </div>
            )}
          </>
        )
      }}
    />
  )
}
