/** @jsxImportSource react */
/**
 * 等高排布的缩略图流：所有图高度相同、宽度按原图比例（不裁切），一行放不下就换行，行尾留空、不拉伸。
 * 排布交给浏览器换行：格子宽度 = 统一高度 × 原图比例，图框按同一个比例定高，窗口伸缩时自动重排。
 * 接口不给图片尺寸，比例靠 useImageRatios 加载后量；没量够之前先画骨架。
 * 图片地址不能带来源（带了只给占位图），所以显式写 no-referrer。
 */
import { Copy, ImageOff, Trash2 } from 'lucide-react'
import { getDayjs } from '@dev/utils/utDateTime/exDayjs'
import type { I_MaterialItem, T_MaterialType } from '@dev/wechatApi'
import { markImageBroken, useImageRatios } from '../hooks/useImageRatios'
import { FLOW_GAP, FLOW_HEIGHT_CSS, materialNameOf } from '../utils'

interface I_MaterialFlowProps {
  items: I_MaterialItem[]
  type: T_MaterialType
  isDisabled: boolean
  onOpen: (item: I_MaterialItem) => void
  onCopyUrl: (item: I_MaterialItem) => void
  onCopyId: (item: I_MaterialItem) => void
  onDelete: (item: I_MaterialItem) => void
}

/** 骨架：三行宽窄不一的占位块（列表在取、或图片还没量够时先占着） */
export function FlowSkeleton() {
  const rows = [[0.58, 0.4], [0.3, 0.44, 0.24], [0.46, 0.52]]
  return (
    <div className="flex w-full flex-col" style={{ gap: FLOW_GAP }} aria-hidden>
      {rows.map((widths, row) => (
        <div key={row} className="flex" style={{ gap: FLOW_GAP }}>
          {widths.map((share, column) => (
            <div key={column} className="overflow-hidden rounded-lg border bg-card" style={{ flex: `${share} 1 0%` }}>
              <div className="aspect-[16/9] animate-pulse bg-muted" />
              <div className="px-2.5 py-2"><div className="h-3 w-3/5 animate-pulse rounded bg-muted" /></div>
            </div>
          ))}
        </div>
      ))}
    </div>
  )
}

export default function MaterialFlow({ items, type, isDisabled, onOpen, onCopyUrl, onCopyId, onDelete }: I_MaterialFlowProps) {
  /** 缩略图地址：图片素材是它自己，图文素材是首篇封面 */
  const thumbUrls = items.map((item) => (type === 'news' ? item.thumbUrl : item.url))
  const { ratioOf, isBroken, isReady } = useImageRatios(thumbUrls)

  return (
    // 容器查询的锚点：统一高度里的 cqw 量的是这一层的宽度
    <div className="@container">
      <div className="flex flex-wrap items-start" style={{ gap: FLOW_GAP }}>
        {isReady ? items.map((item, index) => {
          const thumbUrl = thumbUrls[index]
          const ratio = ratioOf(thumbUrl)
          const name = materialNameOf(item)
          return (
            <div
              key={item.mediaId}
              data-material-id={item.mediaId}
              className="group relative min-w-0 @container"
              style={{ width: `calc(${FLOW_HEIGHT_CSS} * ${ratio})`, maxWidth: '100%' }}
            >
              <button type="button" onClick={() => onOpen(item)} className="block w-full text-left" title={name}>
                {/* 图框按原图比例定高：格子被「最宽一行」压窄时，高度跟着变矮 */}
                <div className="relative w-full overflow-hidden rounded-lg border bg-white dark:bg-neutral-950" style={{ aspectRatio: String(ratio) }}>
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
                      className="h-full w-full object-cover transition-transform duration-300 group-hover:scale-[1.03]"
                    />
                  )}
                </div>
                <div className="pt-1.5">
                  <p className="truncate text-xs leading-5">{name}</p>
                  <p className="truncate text-[11px] leading-4 text-muted-foreground">{item.updateTime > 0 ? getDayjs(item.updateTime * 1000).format('YYYY-MM-DD') : ''}</p>
                </div>
              </button>
              {/* 悬停出操作钮；太窄的格子放不下（去详情里复制、删） */}
              <div className="absolute top-1.5 right-1.5 hidden gap-1 @min-[88px]:flex">
                {/* 复制 ID：草稿封面要用素材 id 时从这里拿 */}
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
            </div>
          )
        }) : <FlowSkeleton />}
      </div>
    </div>
  )
}
