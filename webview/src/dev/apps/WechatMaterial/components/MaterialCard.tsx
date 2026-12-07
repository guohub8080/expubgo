/** @jsxImportSource react */
/**
 * 素材卡片：图片是方图缩略（裁切铺满），图文素材是首篇封面，语音 / 视频是类型图标。
 * 整张卡点了看详情；地址悬停在右上角出「复制地址」，右边常驻「删除」。
 * 图片地址不能带来源（带了只给占位图），所以这里显式写 no-referrer。
 */
import { useEffect, useState } from 'react'
import { Copy, FileAudio, FileText, FileVideo, ImageOff, Trash2 } from 'lucide-react'
import { getDayjs } from '@dev/utils/utDateTime/exDayjs'
import type { I_MaterialItem, T_MaterialType } from '@dev/wechatApi'
import { materialNameOf } from '../utils'

interface I_MaterialCardProps {
  item: I_MaterialItem
  type: T_MaterialType
  onOpen: (item: I_MaterialItem) => void
  onCopyUrl: (item: I_MaterialItem) => void
  onDelete: (item: I_MaterialItem) => void
  isDisabled: boolean
}

export default function MaterialCard({ item, type, onOpen, onCopyUrl, onDelete, isDisabled }: I_MaterialCardProps) {
  const [isBroken, setIsBroken] = useState(false)
  useEffect(() => { setIsBroken(false) }, [item.url, item.thumbUrl])

  const thumbUrl = type === 'image' ? item.url : item.thumbUrl
  const isShowThumb = thumbUrl !== '' && !isBroken
  const name = materialNameOf(item)
  const TypeIcon = type === 'voice' ? FileAudio : type === 'video' ? FileVideo : FileText

  return (
    <div className="group relative overflow-hidden rounded-lg border bg-card transition-shadow duration-200 hover:shadow-md" data-material-id={item.mediaId}>
      <button type="button" onClick={() => onOpen(item)} className="block w-full text-left" title={name}>
        <div className="aspect-square w-full overflow-hidden bg-black/5">
          {isShowThumb ? (
            <img
              src={thumbUrl}
              alt=""
              loading="lazy"
              decoding="async"
              referrerPolicy="no-referrer"
              draggable={false}
              onError={() => setIsBroken(true)}
              className="h-full w-full object-cover transition-transform duration-300 group-hover:scale-105"
            />
          ) : (
            <div className="flex h-full items-center justify-center text-muted-foreground/40">
              {isBroken ? <ImageOff className="size-9" /> : <TypeIcon className="size-9" />}
            </div>
          )}
        </div>
        <div className="px-2.5 pt-1.5 pb-2">
          <p className="truncate text-xs leading-5">{name}</p>
          <p className="truncate text-[11px] leading-4 text-muted-foreground">{item.updateTime > 0 ? getDayjs(item.updateTime * 1000).format('YYYY-MM-DD') : ''}</p>
        </div>
      </button>
      <div className="absolute right-1.5 top-1.5 flex gap-1">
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
          className="flex size-7 items-center justify-center rounded-md bg-white/90 text-neutral-700 opacity-0 shadow-sm transition-all duration-150 hover:bg-red-50 hover:text-red-600 focus-visible:opacity-100 group-hover:opacity-100 disabled:pointer-events-none"
        >
          <Trash2 className="size-3.5" />
        </button>
      </div>
    </div>
  )
}
