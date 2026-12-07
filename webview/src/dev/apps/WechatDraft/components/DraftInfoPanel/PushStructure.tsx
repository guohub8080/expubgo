/** @jsxImportSource react */
/**
 * 「本次推送」：篇目按发送顺序排，可上移 / 下移 / 移除，可把别的单篇草稿并进来。
 * 微信没有单篇增删、调序的接口，这些调整先记在编排稿里（不动微信）；
 * 保存 = 新建一条草稿、再删掉被取代的旧草稿，草稿 id 会变，所以保存前要确认。
 */
import { useState } from 'react'
import { ArrowDown, ArrowUp, FileStack, Plus, X } from 'lucide-react'
import { Dialog, DialogContent, DialogTitle } from '@shadcn/components/ui/dialog.tsx'
import {
  AlertDialog, AlertDialogAction, AlertDialogCancel, AlertDialogContent, AlertDialogDescription, AlertDialogFooter, AlertDialogHeader, AlertDialogTitle,
} from '@shadcn/components/ui/alert-dialog.tsx'
import { Button } from '@shadcn/components/ui/button.tsx'
import { cn } from '@shadcn/lib/utils.ts'
import { omit } from 'es-toolkit/compat'
import { defaultTo } from 'es-toolkit/compat'
import { isNil } from 'es-toolkit/predicate'
import { getDayjs } from '@dev/utils/utDateTime/exDayjs'
import type { I_DraftArticle } from '@dev/wechatApi'
import type { T_DraftBox } from '../../hooks/useDraftBox'
import { draftSlotKey, identityPushSlots, isPushDraftClean, useWechatDraftStore, type T_DraftSlot } from '../../store/useWechatDraftStore'
import { DraftThumb } from '../DraftList'
import { DirtyBar, IconButton, Section } from './shared'
import { moveItem } from './panelUtils'

interface I_PushStructureProps {
  box: T_DraftBox
  /** 被编排的草稿 id */
  mediaId: string
  /** 正在看第几篇（头条为 0） */
  articleIndex: number
  /** 这条草稿现有的篇（详情就绪后才有正文；没就绪时按列表的篇数画占位） */
  articleCount: number
}

export default function PushStructure({ box, mediaId, articleIndex, articleCount }: I_PushStructureProps) {
  const [isShowMergeDialog, setIsShowMergeDialog] = useState(false)
  const [isShowSaveConfirm, setIsShowSaveConfirm] = useState(false)
  const { setPushDraftMap } = useWechatDraftStore()

  const setSlots = (next: T_DraftSlot[]) => setPushDraftMap((prev) => ({ ...prev, [mediaId]: { slots: next } }))
  const slots = defaultTo(box.pushDraftMap[mediaId], { slots: identityPushSlots(mediaId, articleCount) }).slots
  const isDirty = !isPushDraftClean(box.pushDraftMap[mediaId], mediaId, articleCount)

  /** 某条草稿有没有没保存的篇信息修改 */
  const hasFieldEdits = (targetMediaId: string): boolean => Object.keys(box.articleEditMap).some((key) => key.startsWith(`${targetMediaId}:`))

  /** 编排稿里并进来的其他草稿（保存后它们整条被删） */
  const mergedSourceIds = Array.from(new Set(slots.filter((slot) => slot.source === 'wechat' && slot.mediaId !== mediaId).map((slot) => (slot.source === 'wechat' ? slot.mediaId : '')))).filter((id) => id !== '')
  const isBlockedByFieldEdits = hasFieldEdits(mediaId) || mergedSourceIds.some(hasFieldEdits)

  /** 可并入的：其他单篇草稿（还没并进来的） */
  const mergeable = box.draftList.items.filter((item) => item.mediaId !== mediaId && item.articles.length === 1 && !mergedSourceIds.includes(item.mediaId))

  const articleOfSlot = (slot: T_DraftSlot): I_DraftArticle | undefined =>
    slot.source === 'wechat' ? box.draftList.items.find((item) => item.mediaId === slot.mediaId)?.articles[slot.index] : undefined

  const discard = () => setPushDraftMap((prev) => omit(prev, [mediaId]))

  return (
    <Section
      title="本次推送"
      extra={(
        <span className="text-[11px] text-muted-foreground">
          共 {slots.length} 篇{isDirty && ' · 未保存'}
        </span>
      )}
    >
      <div className="space-y-0.5">
        {slots.map((slot, position) => {
          const article = articleOfSlot(slot)
          const isViewing = slot.source === 'wechat' && slot.mediaId === mediaId && slot.index === articleIndex
          return (
            <div key={draftSlotKey(slot)} className={cn('flex items-center gap-1.5 rounded-md py-1 pl-1.5 pr-0.5', isViewing ? 'bg-primary/10' : 'hover:bg-accent/60')}>
              <span className="w-4 shrink-0 text-right font-mono text-[11px] text-muted-foreground tabular-nums">{position + 1}</span>
              {slot.source === 'local' ? (
                <div className="flex size-9 shrink-0 items-center justify-center rounded-md bg-black/5 text-muted-foreground/50"><FileStack className="size-4" /></div>
              ) : (
                <DraftThumb url={defaultTo(article?.thumbUrl, '')} isSelected={false} size={36} />
              )}
              <button
                type="button"
                onClick={() => { if (slot.source === 'wechat') box.openArticle(slot.mediaId, slot.index) }}
                className="min-w-0 flex-1 truncate text-left text-[13px] leading-5"
                title={defaultTo(article?.title, '')}
              >
                {isNil(article) || article.title === '' ? '未命名' : article.title}
                {position === 0 && <span className="ml-1.5 rounded bg-black/5 px-1 py-px align-middle text-[10px] text-muted-foreground">头条</span>}
              </button>
              <IconButton label="上移" isDisabled={position === 0} onClick={() => setSlots(moveItem(slots, position, position - 1))}><ArrowUp className="size-3.5" /></IconButton>
              <IconButton label="下移" isDisabled={position === slots.length - 1} onClick={() => setSlots(moveItem(slots, position, position + 1))}><ArrowDown className="size-3.5" /></IconButton>
              <IconButton label="移除" isDisabled={slots.length <= 1} onClick={() => setSlots(slots.filter((_slot, index) => index !== position))}><X className="size-3.5" /></IconButton>
            </div>
          )
        })}
      </div>

      <Button size="sm" variant="outline" className="h-7 w-full gap-1.5 text-xs" onClick={() => setIsShowMergeDialog(true)} disabled={box.isWriting}>
        <Plus className="size-3.5" />
        添加一篇
      </Button>

      {isDirty && (
        <>
          {isBlockedByFieldEdits && <p className="text-xs leading-relaxed text-amber-700">有篇的信息修改还没保存，先保存或放弃它们，再重建草稿。</p>}
          <DirtyBar
            message="篇目的调整还没写入微信。保存会重建这条草稿（草稿 id 会变）。"
            saveLabel="保存（重建）"
            isSaveDisabled={isBlockedByFieldEdits}
            isSaving={box.isWriting}
            onSave={() => setIsShowSaveConfirm(true)}
            onDiscard={discard}
          />
        </>
      )}

      {/* 并入：从其他单篇草稿里挑。保存后被并入的那条整条删除 */}
      <Dialog open={isShowMergeDialog} onOpenChange={setIsShowMergeDialog}>
        <DialogContent aria-describedby={undefined} className="max-w-sm rounded-lg">
          <DialogTitle>并入其他草稿</DialogTitle>
          {mergeable.length === 0 ? (
            <p className="py-2 text-center text-sm text-muted-foreground">草稿箱里没有别的单篇草稿可并入</p>
          ) : (
            <div className="max-h-[50vh] flex-col gap-1 overflow-y-auto">
              {mergeable.map((item) => {
                const head = item.articles[0]
                return (
                  <button
                    key={item.mediaId}
                    type="button"
                    onClick={() => { setSlots([...slots, { source: 'wechat', mediaId: item.mediaId, index: 0 }]); setIsShowMergeDialog(false) }}
                    className="flex w-full items-center gap-3 rounded-lg px-3 py-2 text-left transition-colors hover:bg-accent"
                  >
                    <DraftThumb url={defaultTo(head?.thumbUrl, '')} isSelected={false} size={40} />
                    <span className="min-w-0 flex-1">
                      <span className="block truncate text-sm font-medium">{isNil(head) || head.title === '' ? '未命名草稿' : head.title}</span>
                      <span className="block text-[11px] text-muted-foreground">{item.updateTime > 0 ? getDayjs(item.updateTime * 1000).format('YYYY-MM-DD HH:mm') : ''}</span>
                    </span>
                  </button>
                )
              })}
            </div>
          )}
        </DialogContent>
      </Dialog>

      <AlertDialog open={isShowSaveConfirm} onOpenChange={setIsShowSaveConfirm}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>重建这条草稿？</AlertDialogTitle>
            <AlertDialogDescription className="space-y-1.5">
              <span className="block">微信没有单篇增删、调序的接口：会新建一条草稿，再删掉现在这条，草稿 id 会变。写前的篇会留一份快照。</span>
              {mergedSourceIds.length > 0 && <span className="block">并入的 {mergedSourceIds.length} 条草稿保存后会被删除。</span>}
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>取消</AlertDialogCancel>
            <AlertDialogAction onClick={() => void box.savePush({ baseMediaId: mediaId })}>重建</AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </Section>
  )
}
