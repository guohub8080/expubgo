/** @jsxImportSource react */
/**
 * 素材详情弹窗：大图 / 可播放的语音视频、名称、素材 id、地址、更新时间、尺寸；复制 ID、复制地址、复制地址 + ID、删除。
 * 删除有二次确认——删掉的素材如果正被草稿用作封面，那些草稿的封面会失效。
 */
import { useEffect, useState } from 'react'
import { Copy, ExternalLink, Loader2, Trash2 } from 'lucide-react'
import { Dialog, DialogContent, DialogTitle } from '@shadcn/components/ui/dialog.tsx'
import {
  AlertDialog, AlertDialogAction, AlertDialogCancel, AlertDialogContent, AlertDialogDescription, AlertDialogFooter, AlertDialogHeader, AlertDialogTitle,
} from '@shadcn/components/ui/alert-dialog.tsx'
import { Button } from '@shadcn/components/ui/button.tsx'
import { cn } from '@shadcn/lib/utils.ts'
import { isNil, isNotNil } from 'es-toolkit/predicate'
import { getDayjs } from '@dev/utils/utDateTime/exDayjs'
import type { T_MaterialType } from '@dev/wechatApi'
import { useWechatMaterialStore } from '../store/useWechatMaterialStore'
import { MATERIAL_TYPE_LABELS, copyToClipboard, materialIdCardOf, materialNameOf } from '../utils'
import type { T_MaterialLibrary } from '../hooks/useMaterialLibrary'

interface I_MaterialDetailProps {
  library: T_MaterialLibrary
  /** 这条素材属于哪一类（列表当前类型） */
  type: T_MaterialType
}

/** 信息行：标签 + 值（可折行）+ 可选的复制钮 */
function InfoRow({ label, value, copyLabel, isMono = false }: { label: string; value: string; copyLabel?: string; isMono?: boolean }) {
  return (
    <div className="flex items-start gap-3">
      <span className="w-14 shrink-0 text-xs leading-5 text-muted-foreground select-none">{label}</span>
      <span className={cn('min-w-0 flex-1 break-all text-xs leading-5', isMono && 'font-mono')}>{value}</span>
      {copyLabel !== undefined && value !== '' && (
        <button
          type="button"
          onClick={() => void copyToClipboard({ value, label: copyLabel })}
          aria-label={`复制${copyLabel}`}
          title="复制"
          className="shrink-0 rounded p-0.5 text-muted-foreground transition-colors hover:bg-accent hover:text-foreground"
        >
          <Copy className="size-3.5" />
        </button>
      )}
    </div>
  )
}

export default function MaterialDetail({ library, type }: I_MaterialDetailProps) {
  const { selectedMaterial, setSelectedMaterial } = useWechatMaterialStore()
  const [isShowDeleteConfirm, setIsShowDeleteConfirm] = useState(false)
  const [imageSize, setImageSize] = useState<{ width: number; height: number } | null>(null)

  // 换了一条：尺寸重新量
  useEffect(() => { setImageSize(null) }, [selectedMaterial?.mediaId])

  const item = selectedMaterial
  const close = () => setSelectedMaterial(null)

  const confirmDelete = async () => {
    if (isNil(item)) return
    setIsShowDeleteConfirm(false)
    // 删除失败时详情留着（提示已经弹出），成功才关
    if (await library.remove(item.mediaId)) close()
  }

  return (
    <Dialog open={isNotNil(item)} onOpenChange={(isOpen) => { if (!isOpen) close() }}>
      <DialogContent aria-describedby={undefined} className="flex max-w-2xl flex-col gap-3 rounded-lg">
        {isNotNil(item) && (
          <>
            <DialogTitle className="pr-6">{materialNameOf(item)}</DialogTitle>

            {type === 'image' && item.url !== '' && (
              <div className="flex max-h-[58vh] min-h-40 items-center justify-center overflow-hidden rounded-md border bg-white dark:bg-neutral-950">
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
              ? <video controls src={item.url} className="max-h-[58vh] w-full rounded-md bg-black" />
              : <p className="rounded-md bg-muted/60 px-3 py-6 text-center text-xs text-muted-foreground">视频素材接口不给地址，这里播不了；公众平台后台的素材管理里可以看。</p>)}
            {type === 'voice' && (item.url !== ''
              ? <audio controls src={item.url} className="w-full" />
              : <p className="rounded-md bg-muted/60 px-3 py-6 text-center text-xs text-muted-foreground">语音素材接口不给地址，这里播不了。</p>)}
            {type === 'news' && (
              <div className="space-y-1 rounded-md bg-muted/60 p-3">
                {item.newsTitles.map((title, index) => <p key={`${index}-${title}`} className="truncate text-xs leading-6">{index + 1}. {title}</p>)}
                {item.newsTitles.length === 0 && <p className="text-xs text-muted-foreground">这个图文素材没有篇目</p>}
              </div>
            )}

            <div className="space-y-1.5">
              {item.name !== '' && <InfoRow label="文件名" value={item.name} />}
              <InfoRow label="素材 id" value={item.mediaId} copyLabel="素材 id" isMono />
              {item.url !== '' && (
                <div className="flex items-start gap-3">
                  <span className="w-14 shrink-0 text-xs leading-5 text-muted-foreground select-none">地址</span>
                  <span className="min-w-0 flex-1 break-all font-mono text-xs leading-5">{item.url}</span>
                  <button type="button" onClick={() => void copyToClipboard({ value: item.url, label: '地址' })} aria-label="复制地址" title="复制" className="shrink-0 rounded p-0.5 text-muted-foreground transition-colors hover:bg-accent hover:text-foreground"><Copy className="size-3.5" /></button>
                  <a href={item.url} target="_blank" rel="noreferrer" aria-label="在浏览器打开" title="在浏览器打开" className="shrink-0 rounded p-0.5 text-muted-foreground transition-colors hover:bg-accent hover:text-foreground"><ExternalLink className="size-3.5" /></a>
                </div>
              )}
              {item.updateTime > 0 && <InfoRow label="更新时间" value={getDayjs(item.updateTime * 1000).format('YYYY-MM-DD HH:mm:ss')} />}
              {isNotNil(imageSize) && <InfoRow label="尺寸" value={`${imageSize.width} × ${imageSize.height}`} isMono />}
              <InfoRow label="类型" value={MATERIAL_TYPE_LABELS[type]} />
            </div>
            {item.url !== '' && <p className="text-[11px] leading-relaxed text-muted-foreground">图片地址只在微信自家域名内可用，别处引用会被换成占位图。</p>}

            {/* 复制：草稿的封面要用素材 id 设，地址给「换封面」预览用——两个一起复制最省事 */}
            <div className="flex flex-wrap items-center gap-1.5">
              <Button size="sm" variant="outline" className="h-7 gap-1 px-2 text-xs" onClick={() => void copyToClipboard({ value: item.mediaId, label: ' ID' })}>
                <Copy className="size-3" />
                复制 ID
              </Button>
              {item.url !== '' && (
                <>
                  <Button size="sm" variant="outline" className="h-7 gap-1 px-2 text-xs" onClick={() => void copyToClipboard({ value: item.url, label: '地址' })}>
                    <Copy className="size-3" />
                    复制地址
                  </Button>
                  <Button size="sm" variant="outline" className="h-7 gap-1 px-2 text-xs" onClick={() => void copyToClipboard({ value: materialIdCardOf(item), label: '地址和 ID' })}>
                    <Copy className="size-3" />
                    复制地址 + ID
                  </Button>
                </>
              )}
            </div>

            {/* 信息行里地址旁已有复制钮，这里只留删除 */}
            <div className="flex items-center justify-end gap-2">
              <Button size="sm" variant="outline" className="h-7 gap-1.5 px-3 text-xs text-destructive hover:bg-destructive/10 hover:text-destructive" onClick={() => setIsShowDeleteConfirm(true)} disabled={library.isRemoving}>
                {library.isRemoving ? <Loader2 className="size-3.5 animate-spin" /> : <Trash2 className="size-3.5" />}
                删除
              </Button>
            </div>
          </>
        )}
      </DialogContent>

      <AlertDialog open={isShowDeleteConfirm} onOpenChange={setIsShowDeleteConfirm}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>删除这个素材？</AlertDialogTitle>
            <AlertDialogDescription>
              删除后无法恢复。如果它正被草稿用作封面，那些草稿的封面会失效。
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>取消</AlertDialogCancel>
            <AlertDialogAction className="bg-destructive text-white hover:bg-destructive/90" onClick={() => void confirmDelete()}>删除</AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </Dialog>
  )
}
