/** @jsxImportSource react */
/**
 * 素材详情弹窗：大图 / 可播放的语音视频、名称、素材 id、地址、更新时间、尺寸；复制 ID、复制地址。
 * 底部有「删除」钮，但这里不删——点开只弹一句说明，去公众平台后台删（2026-12-08 站长：「为了安全起见请去后台删除」）。
 */
import { useEffect, useState } from 'react'
import { Copy, ExternalLink, Trash2 } from 'lucide-react'
import { Dialog, DialogContent, DialogFooter, DialogHeader, DialogPanel, DialogTitle } from '@shadcn/components/ui/dialog.tsx'
import { Button } from '@shadcn/components/ui/button.tsx'
import { cn } from '@shadcn/lib/utils.ts'
import { isNotNil } from 'es-toolkit/predicate'
import { getDayjs } from '@dev/utils/utDateTime/exDayjs'
import type { T_MaterialType } from '@dev/wechatApi'
import { useWechatMaterialStore } from '../store/useWechatMaterialStore'
import { MATERIAL_TYPE_LABELS, copyToClipboard, materialNameOf } from '../utils'

interface I_MaterialDetailProps {
  /** 这条素材属于哪一类（列表当前类型） */
  type: T_MaterialType
  /** 点了「删除」：页面只弹一句说明（这里不删） */
  onRequestDelete: () => void
}

/** 信息行：标签 + 值（可折行）+ 可选的复制钮 */
function InfoRow({ label, value, copyLabel, isMono = false }: { label: string; value: string; copyLabel?: string; isMono?: boolean }) {
  return (
    <div className="flex items-start gap-3">
      <span className="w-14 shrink-0 text-xs leading-5 text-muted-foreground select-none">{label}</span>
      <span className={cn('min-w-0 flex-1 break-all text-xs leading-5', isMono && 'font-mono')}>{value}</span>
      {isNotNil(copyLabel) && value !== '' && (
        <Button
          type="button"
          variant="ghost"
          size="icon-xs"
          onClick={() => void copyToClipboard({ value, label: copyLabel })}
          aria-label={`复制${copyLabel}`}
          title="复制"
          className="shrink-0 text-muted-foreground hover:text-foreground"
        >
          <Copy className="size-3.5" />
        </Button>
      )}
    </div>
  )
}

export default function MaterialDetail({ type, onRequestDelete }: I_MaterialDetailProps) {
  const { selectedMaterial, setSelectedMaterial } = useWechatMaterialStore()
  const [imageSize, setImageSize] = useState<{ width: number; height: number } | null>(null)

  // 换了一条：尺寸重新量
  useEffect(() => { setImageSize(null) }, [selectedMaterial?.mediaId])

  const item = selectedMaterial
  const close = () => setSelectedMaterial(null)

  return (
    <Dialog open={isNotNil(item)} onOpenChange={(isOpen) => { if (!isOpen) close() }}>
      <DialogContent aria-describedby={undefined} className="max-w-2xl">
        {isNotNil(item) && (
          <>
            <DialogHeader>
              <DialogTitle>{materialNameOf(item)}</DialogTitle>
            </DialogHeader>

            <DialogPanel className="space-y-3">
              {type === 'image' && item.url !== '' && (
                <div className="flex max-h-[58vh] min-h-40 items-center justify-center overflow-hidden rounded-lg border border-border bg-muted/40">
                  <img
                    src={item.url}
                    alt=""
                    referrerPolicy="no-referrer"
                    draggable={false}
                    onLoad={(event) => setImageSize({ width: event.currentTarget.naturalWidth, height: event.currentTarget.naturalHeight })}
                    className="max-h-[58vh] w-auto max-w-full object-contain"
                  />
                </div>
              )}
              {type === 'video' && (item.url !== ''
                ? <video controls src={item.url} className="max-h-[58vh] w-full rounded-lg bg-black" />
                : <p className="rounded-lg bg-muted/60 px-3 py-6 text-center text-xs text-muted-foreground">视频素材接口不给地址，这里播不了；公众平台后台的素材管理里可以看。</p>)}
              {type === 'voice' && (item.url !== ''
                ? <audio controls src={item.url} className="w-full" />
                : <p className="rounded-lg bg-muted/60 px-3 py-6 text-center text-xs text-muted-foreground">语音素材接口不给地址，这里播不了。</p>)}
              {type === 'news' && (
                <div className="space-y-1 rounded-lg bg-muted/60 p-3">
                  {item.newsTitles.map((title, index) => <p key={`${index}-${title}`} className="truncate text-xs leading-6">{index + 1}. {title}</p>)}
                  {item.newsTitles.length === 0 && <p className="text-xs text-muted-foreground">这个图文素材没有篇目</p>}
                </div>
              )}

              <div className="space-y-1.5">
                {item.name !== '' && <InfoRow label="文件名" value={item.name} />}
                <InfoRow label="素材 id" value={item.mediaId} copyLabel="素材 id" isMono />
                {item.url !== '' && (
                  <div className="flex items-start gap-2">
                    <span className="w-14 shrink-0 text-xs leading-5 text-muted-foreground select-none">地址</span>
                    <span className="min-w-0 flex-1 break-all font-mono text-xs leading-5">{item.url}</span>
                    <Button
                      type="button"
                      variant="ghost"
                      size="icon-xs"
                      onClick={() => void copyToClipboard({ value: item.url, label: '地址' })}
                      aria-label="复制地址"
                      title="复制"
                      className="shrink-0 text-muted-foreground hover:text-foreground"
                    >
                      <Copy className="size-3.5" />
                    </Button>
                    <Button
                      asChild
                      variant="ghost"
                      size="icon-xs"
                      className="shrink-0 text-muted-foreground hover:text-foreground"
                    >
                      <a href={item.url} target="_blank" rel="noreferrer" aria-label="在浏览器打开" title="在浏览器打开">
                        <ExternalLink className="size-3.5" />
                      </a>
                    </Button>
                  </div>
                )}
                {item.updateTime > 0 && <InfoRow label="更新时间" value={getDayjs(item.updateTime * 1000).format('YYYY-MM-DD HH:mm:ss')} />}
                {isNotNil(imageSize) && <InfoRow label="尺寸" value={`${imageSize.width} × ${imageSize.height}`} isMono />}
                <InfoRow label="类型" value={MATERIAL_TYPE_LABELS[type]} />
              </div>
              {item.url !== '' && <p className="text-[11px] leading-relaxed text-muted-foreground">图片地址只在微信自家域名内可用，别处引用会被换成占位图。</p>}
            </DialogPanel>

            <DialogFooter className="flex-row items-center justify-between gap-2 sm:justify-between">
              <div className="flex flex-wrap items-center gap-1.5">
                <Button size="xs" variant="outline" onClick={() => void copyToClipboard({ value: item.mediaId, label: ' ID' })}>
                  <Copy className="size-3" />
                  复制 ID
                </Button>
                {item.url !== '' && (
                  <Button size="xs" variant="outline" onClick={() => void copyToClipboard({ value: item.url, label: '地址' })}>
                    <Copy className="size-3" />
                    复制地址
                  </Button>
                )}
              </div>

              <Button size="xs" variant="destructive-outline" onClick={onRequestDelete}>
                <Trash2 className="size-3.5" />
                删除
              </Button>
            </DialogFooter>
          </>
        )}
      </DialogContent>
    </Dialog>
  )
}
