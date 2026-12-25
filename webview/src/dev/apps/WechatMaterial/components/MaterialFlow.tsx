/** @jsxImportSource react */
/**
 * 素材页的图片墙：格子是公共件 ImageFlow（每张图按宽高比占几格、整张显示不裁、有空位由后面的图补上），
 * 这里只管每一块砖里画什么——图、名称、日期、悬停操作钮。
 * 与各处「从素材库选」的选择器是同一套排法（2026-12-08 站长：「素材库和 modal 里的素材库都是一样的」；
 * 「无论是横着的还是竖着的」都按比例占格，「16:9 和 4:3 都应该是一种占位」）。
 * 图下面带两行说明（名称、日期），加在每一行格子的高上。
 * 取数中（isLoading）它自己画骨架：页面在取数中和取完后用的是同一个它——换成另一个组件再换回来，新挂上的那个第一帧还没量到容器宽度，
 * 只画一块占位，页面会先矮一截再长回来，浏览器就把滚动位置收回去了。
 * 接口不给图片尺寸，比例靠 useImageRatios 加载后量；没量够之前也先画骨架。
 * 图片地址不能带来源（带了只给占位图），所以显式写 no-referrer。
 */
import { Copy, ImageOff, Trash2 } from 'lucide-react'
import { getDayjs } from '@dev/utils/utDateTime/exDayjs'
import type { I_MaterialItem, T_MaterialType } from '@dev/wechatApi'
import ImageFlow from '@dev/components/imageFlow/ImageFlow'
import { markImageBroken, useImageRatios } from '@dev/components/imageFlow/useImageRatios'
import { flowFigureStyle } from '@dev/components/imageFlow/flowBox'
import { materialNameOf } from '../utils'

interface I_MaterialFlowProps {
  items: I_MaterialItem[]
  type: T_MaterialType
  /** 这一页还在取：先画骨架 */
  isLoading: boolean
  onOpen: (item: I_MaterialItem) => void
  onCopyUrl: (item: I_MaterialItem) => void
  onCopyId: (item: I_MaterialItem) => void
  /** 点了「删除」：这里不删，页面只弹一句说明（去公众平台后台删） */
  onDelete: (item: I_MaterialItem) => void
}

/** 图下面两行字（名称、日期）连同上边距的高度（像素）：加在每一行格子的高上 */
const FLOW_CAPTION_HEIGHT = 42

const materialKeyOf = (item: I_MaterialItem): string => item.mediaId

export default function MaterialFlow({ items, type, isLoading, onOpen, onCopyUrl, onCopyId, onDelete }: I_MaterialFlowProps) {
  /** 缩略图地址：图片素材是它自己，图文素材是首篇封面 */
  const thumbUrlOf = (item: I_MaterialItem): string => (type === 'news' ? item.thumbUrl : item.url)
  const { ratioOf, isBroken, isReady } = useImageRatios(items.map(thumbUrlOf))

  return (
    <ImageFlow<I_MaterialItem>
      items={items}
      keyOf={materialKeyOf}
      ratioOf={(item) => ratioOf(thumbUrlOf(item))}
      isReady={!isLoading && isReady}
      captionHeight={FLOW_CAPTION_HEIGHT}
      tileClassName="group"
      tileAttributesOf={(item) => ({ 'data-material-id': item.mediaId })}
      renderTile={({ item, box, cell }) => {
        const thumbUrl = thumbUrlOf(item)
        const name = materialNameOf(item)
        return (
          <div className="flex h-full w-full flex-col">
            {/*
              * 图片区域：图整张放进去、居中。包着图的那一层与图一样大，是容器查询的锚点（图够不够宽，按它的宽度问）。
              * 点图看详情的是一个只裹着图的按钮；悬停操作钮是它的兄弟，压在这一层的右上角——两个按钮平级，不套在一起
              */}
            <div className="flex min-h-0 flex-1 items-center justify-center">
              <div className="@container relative overflow-hidden rounded-lg" style={flowFigureStyle({ box, cell })}>
                <button type="button" onClick={() => onOpen(item)} title={name} className="block w-full cursor-pointer">
                  {isBroken(thumbUrl) ? (
                    <div className="flex w-full items-center justify-center py-8 text-muted-foreground/40"><ImageOff className="size-8" /></div>
                  ) : (
                    <img
                      src={thumbUrl}
                      alt=""
                      decoding="async"
                      referrerPolicy="no-referrer"
                      draggable={false}
                      onError={() => markImageBroken(thumbUrl)}
                      className="block h-auto w-full object-contain transition-transform duration-300 group-hover:scale-[1.03]"
                    />
                  )}
                </button>
                {/* 悬停出操作钮；图太窄的（长截图之类缩成一条）放不下，去详情里复制 */}
                <div className="absolute top-1.5 right-1.5 hidden gap-1 @[110px]:flex">
                  {/* 复制 ID */}
                  <button
                    type="button"
                    onClick={() => onCopyId(item)}
                    aria-label="复制 ID"
                    title="复制 ID"
                    className="flex size-7 cursor-pointer items-center justify-center rounded-md border border-border/60 bg-control/92 font-mono text-[10px] font-semibold text-foreground opacity-0 shadow-xs/5 transition-opacity duration-150 hover:bg-control group-hover:opacity-100 focus-visible:opacity-100"
                  >
                    ID
                  </button>
                  {item.url !== '' && (
                    <button
                      type="button"
                      onClick={() => onCopyUrl(item)}
                      aria-label="复制地址"
                      title="复制地址"
                      className="flex size-7 cursor-pointer items-center justify-center rounded-md border border-border/60 bg-control/92 text-foreground opacity-0 shadow-xs/5 transition-opacity duration-150 hover:bg-control group-hover:opacity-100 focus-visible:opacity-100"
                    >
                      <Copy className="size-3.5" />
                    </button>
                  )}
                  <button
                    type="button"
                    onClick={() => onDelete(item)}
                    aria-label="删除"
                    title="删除"
                    className="flex size-7 cursor-pointer items-center justify-center rounded-md border border-border/60 bg-control/92 text-foreground opacity-0 shadow-xs/5 transition-all duration-150 hover:border-destructive/30 hover:bg-destructive/10 hover:text-error-foreground group-hover:opacity-100 focus-visible:opacity-100"
                  >
                    <Trash2 className="size-3.5" />
                  </button>
                </div>
              </div>
            </div>
            {/* 说明：点了也看详情（键盘走的还是点图的那个按钮） */}
            <button type="button" onClick={() => onOpen(item)} className="shrink-0 cursor-pointer overflow-hidden pt-1.5 text-left" style={{ height: FLOW_CAPTION_HEIGHT }}>
              <p className="truncate text-xs leading-5">{name}</p>
              <p className="truncate text-[11px] leading-4 text-muted-foreground">{item.updateTime > 0 ? getDayjs(item.updateTime * 1000).format('YYYY-MM-DD') : ''}</p>
            </button>
          </div>
        )
      }}
    />
  )
}
