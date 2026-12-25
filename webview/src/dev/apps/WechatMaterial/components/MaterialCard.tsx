/** @jsxImportSource react */
/**
 * 语音 / 视频素材的卡片：这类素材没有缩略图，用类型图标占位，名称与日期在下方。
 * 整张卡点了看详情；操作钮悬停在右上角出（「复制 ID」；有地址的再给「复制地址」），「删除」在其旁——
 * 点开只弹一句说明（这里不删，去公众平台后台删）。
 */
import { Copy, FileAudio, FileVideo, Trash2 } from 'lucide-react'
import { getDayjs } from '@dev/utils/utDateTime/exDayjs'
import type { I_MaterialItem, T_MaterialType } from '@dev/wechatApi'
import { materialNameOf } from '../utils'

interface I_MaterialCardProps {
  item: I_MaterialItem
  type: T_MaterialType
  onOpen: (item: I_MaterialItem) => void
  onCopyUrl: (item: I_MaterialItem) => void
  onCopyId: (item: I_MaterialItem) => void
  onDelete: (item: I_MaterialItem) => void
}

export default function MaterialCard({ item, type, onOpen, onCopyUrl, onCopyId, onDelete }: I_MaterialCardProps) {
  const name = materialNameOf(item)
  const TypeIcon = type === 'voice' ? FileAudio : FileVideo

  return (
    <div className="group relative overflow-hidden rounded-lg border bg-card transition-shadow duration-200 hover:shadow-md" data-material-id={item.mediaId}>
      <button type="button" onClick={() => onOpen(item)} className="block w-full text-left" title={name}>
        <div className="flex aspect-square w-full items-center justify-center bg-muted text-muted-foreground/40">
          <TypeIcon className="size-9" />
        </div>
        <div className="px-2.5 pt-1.5 pb-2">
          <p className="truncate text-xs leading-5">{name}</p>
          <p className="truncate text-[11px] leading-4 text-muted-foreground">{item.updateTime > 0 ? getDayjs(item.updateTime * 1000).format('YYYY-MM-DD') : ''}</p>
        </div>
      </button>
      <div className="absolute top-1.5 right-1.5 flex gap-1">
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
  )
}
