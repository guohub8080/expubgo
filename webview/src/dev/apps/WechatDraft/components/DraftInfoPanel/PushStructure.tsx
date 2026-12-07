/** @jsxImportSource react */
/**
 * 「本次推送」：篇目按发送顺序排，可上移 / 下移 / 移除；可以并入别的单篇草稿，也可以把本地文章加进来。
 * 微信没有单篇增删、调序的接口，这些调整先记在编排稿里（不动微信）；
 * 保存 = 新建一条草稿、再删掉被取代的旧草稿，草稿 id 会变，所以保存前要确认。
 * 新推送（草稿还没建）也从这里起步：篇目从零加起，保存只是新建。
 * 本地文章带不走封面素材：加进来后要从素材库贴一个素材 id 当封面，没贴齐不让保存（微信要求图文必须带封面）。
 */
import { useState } from 'react'
import { ArrowDown, ArrowUp, FileStack, ImagePlus, Plus, X } from 'lucide-react'
import { Dialog, DialogContent, DialogTitle } from '@shadcn/components/ui/dialog.tsx'
import {
  AlertDialog, AlertDialogAction, AlertDialogCancel, AlertDialogContent, AlertDialogDescription, AlertDialogFooter, AlertDialogHeader, AlertDialogTitle,
} from '@shadcn/components/ui/alert-dialog.tsx'
import { Button } from '@shadcn/components/ui/button.tsx'
import { cn } from '@shadcn/lib/utils.ts'
import { defaultTo, omit } from 'es-toolkit/compat'
import { isNil, isNotNil } from 'es-toolkit/predicate'
import { getDayjs } from '@dev/utils/utDateTime/exDayjs'
import type { I_DraftArticle } from '@dev/wechatApi'
import type { I_WechatApiAccount } from '@apps/WechatSettings/store/configStore'
import type { T_DraftBox } from '../../hooks/useDraftBox'
import { listLocalArticles } from '../../hooks/localArticles'
import { useMaterialImage } from '../../hooks/materialImage'
import {
  NEW_PUSH_KEY, draftSlotKey, identityPushSlots, isPushDraftClean, useWechatDraftStore, type I_SlotCover, type T_DraftSlot,
} from '../../store/useWechatDraftStore'
import { DraftThumb } from '../DraftList'
import LocalArticlePicker from './LocalArticlePicker'
import PasteCoverDialog from './PasteCoverDialog'
import { DirtyBar, IconButton, PanelSection } from './shared'
import { moveItem } from './panelUtils'

interface I_PushStructureProps {
  box: T_DraftBox
  /** 被编排的草稿 id；null = 新推送（草稿还没建） */
  baseMediaId: string | null
  /** 正在看第几篇（第一篇为 0）；新推送没有在看的篇 */
  articleIndex: number
  /** 这条草稿现有的篇数；新推送为 0 */
  articleCount: number
}

/** 本地文章位置贴的封面缩略图：只贴了素材 id 的，按 id 把原图取回来显示 */
function SlotCoverThumb({ account, cover }: { account: I_WechatApiAccount | undefined; cover: I_SlotCover }) {
  const original = useMaterialImage({ account, mediaId: cover.previewUrl === '' ? cover.thumbMediaId : '' })
  return <DraftThumb url={cover.previewUrl !== '' ? cover.previewUrl : original.status === 'ready' ? original.url : ''} isSelected={false} size={32} />
}

export default function PushStructure({ box, baseMediaId, articleIndex, articleCount }: I_PushStructureProps) {
  const [isShowMergeDialog, setIsShowMergeDialog] = useState(false)
  const [isShowLocalPicker, setIsShowLocalPicker] = useState(false)
  const [isShowSaveConfirm, setIsShowSaveConfirm] = useState(false)
  /** 正在给它贴封面的本地文章位置（第几篇）；没有在贴就是 null */
  const [pasteTarget, setPasteTarget] = useState<number | null>(null)
  const { setPushDraftMap } = useWechatDraftStore()

  const isNewPush = isNil(baseMediaId)
  const mediaId = defaultTo(baseMediaId, NEW_PUSH_KEY)
  const identity = isNewPush ? [] : identityPushSlots(mediaId, articleCount)
  const slots = defaultTo(box.pushDraftMap[mediaId], { slots: identity }).slots
  const isDirty = isNewPush ? slots.length > 0 : !isPushDraftClean(box.pushDraftMap[mediaId], mediaId, articleCount)
  /** 最少留一篇；新推送可以清空 */
  const minSlots = isNewPush ? 0 : 1
  /** 有本地文章还没贴封面：微信要求图文必须带封面，没贴齐不让保存 */
  const isMissingSlotCover = slots.some((slot) => slot.source === 'local' && isNil(slot.cover))

  const setSlots = (next: T_DraftSlot[]) => setPushDraftMap((prev) => ({ ...prev, [mediaId]: { slots: next } }))

  /** 给某一篇本地文章配上封面 */
  const setSlotCover = (next: T_DraftSlot[], position: number, cover: I_SlotCover): T_DraftSlot[] =>
    next.map((slot, index) => (index === position && slot.source === 'local' ? { ...slot, cover } : slot))

  /** 某条草稿有没有没保存的篇信息修改 */
  const isHasFieldEdits = (targetMediaId: string): boolean => Object.keys(box.articleEditMap).some((key) => key.startsWith(`${targetMediaId}:`))

  // 编排稿里并进来的其他草稿（保存后它们整条被删）
  const mergedSourceIds = Array.from(new Set(
    slots.filter((slot) => slot.source === 'wechat' && slot.mediaId !== baseMediaId).map((slot) => (slot.source === 'wechat' ? slot.mediaId : '')),
  )).filter((id) => id !== '')
  const isBlockedByFieldEdits = (!isNewPush && isHasFieldEdits(mediaId)) || mergedSourceIds.some(isHasFieldEdits)

  /** 可并入的：其他单篇草稿（还没并进来的） */
  const mergeable = box.draftList.items.filter((item) => item.mediaId !== baseMediaId && item.articles.length === 1 && !mergedSourceIds.includes(item.mediaId))

  /** 本地文章的显示信息（标题） */
  const localItemOf = (viewKey: string) => listLocalArticles().find((item) => item.viewKey === viewKey)

  const discard = () => setPushDraftMap((prev) => omit(prev, [mediaId]))

  const renderSlot = (slot: T_DraftSlot, position: number) => {
    const article: I_DraftArticle | undefined = slot.source === 'wechat'
      ? box.draftList.items.find((item) => item.mediaId === slot.mediaId)?.articles[slot.index]
      : undefined
    const local = slot.source === 'local' ? localItemOf(slot.viewKey) : undefined
    const slotCover = slot.source === 'local' ? slot.cover : undefined
    const isViewing = slot.source === 'wechat' && slot.mediaId === baseMediaId && slot.index === articleIndex
    const title = slot.source === 'local'
      ? defaultTo(local?.title, '本地文章')
      : isNil(article) || article.title === '' ? '未命名' : article.title
    // 本地文章只显示贴进去的那张封面：文章自带的封面不会写进微信，摆出来会让人以为已经有了
    const thumbUrl = slot.source === 'local' ? defaultTo(slotCover?.previewUrl, '') : defaultTo(article?.thumbUrl, '')
    return (
      <div key={draftSlotKey(slot)} className={cn('flex items-center gap-1.5 rounded-md py-1 pl-2 pr-1', isViewing ? 'bg-primary/10' : 'hover:bg-accent/60')}>
        <span className="w-3.5 shrink-0 text-right font-mono text-[11px] text-muted-foreground tabular-nums">{position + 1}</span>
        {slot.source === 'local' && isNotNil(slotCover) ? (
          <SlotCoverThumb account={box.activeAccount} cover={slotCover} />
        ) : thumbUrl !== '' ? (
          <DraftThumb url={thumbUrl} isSelected={false} size={32} />
        ) : slot.source === 'local' ? (
          <button
            type="button"
            onClick={() => setPasteTarget(position)}
            disabled={box.isWriting}
            aria-label="贴封面 ID"
            title="贴封面 ID"
            className="flex size-8 shrink-0 items-center justify-center rounded-md border border-dashed border-amber-500/70 text-amber-700 transition-colors hover:bg-amber-500/10 disabled:pointer-events-none disabled:opacity-40"
          >
            <ImagePlus className="size-4" />
          </button>
        ) : (
          <div className="flex size-8 shrink-0 items-center justify-center rounded-md bg-black/5 text-muted-foreground/50"><FileStack className="size-4" /></div>
        )}
        {slot.source === 'local' ? (
          <div className="min-w-0 flex-1">
            <p className="truncate text-[13px] leading-5" title={title}>
              {title}
              <span className="ml-1.5 rounded bg-black/5 px-1 py-px align-middle text-[10px] text-muted-foreground">本地</span>
            </p>
            <button
              type="button"
              onClick={() => setPasteTarget(position)}
              disabled={box.isWriting}
              className={cn('text-[11px] leading-4 underline-offset-2 hover:underline disabled:pointer-events-none disabled:opacity-40', isNil(slotCover) ? 'text-amber-700' : 'text-muted-foreground')}
            >
              {isNil(slotCover) ? '贴封面 ID' : '封面已贴 · 更换'}
            </button>
          </div>
        ) : (
          <button
            type="button"
            onClick={() => box.openArticle(slot.mediaId, slot.index)}
            className="min-w-0 flex-1 truncate text-left text-[13px] leading-5"
            title={title}
          >
            {title}
          </button>
        )}
        <IconButton label="上移" isDisabled={position === 0} onClick={() => setSlots(moveItem(slots, position, position - 1))}><ArrowUp className="size-3.5" /></IconButton>
        <IconButton label="下移" isDisabled={position === slots.length - 1} onClick={() => setSlots(moveItem(slots, position, position + 1))}><ArrowDown className="size-3.5" /></IconButton>
        <IconButton label="移除" isDisabled={slots.length <= minSlots} onClick={() => setSlots(slots.filter((_slot, index) => index !== position))}><X className="size-3.5" /></IconButton>
      </div>
    )
  }

  return (
    <PanelSection
      title={isNewPush ? '新推送' : '本次推送'}
      status={isDirty ? '未保存' : `${slots.length} 篇`}
      isAttention={isDirty}
    >
      {slots.length === 0 && <p className="text-xs leading-relaxed text-muted-foreground">还没有篇目。从草稿箱并入，或加一篇本地文章。</p>}
      <div className="space-y-0.5">{slots.map(renderSlot)}</div>

      <div className="flex gap-2">
        <Button size="sm" variant="outline" className="h-8 flex-1 gap-1.5 text-xs" onClick={() => setIsShowMergeDialog(true)} disabled={box.isWriting}>
          <Plus className="size-3.5" />
          并入草稿
        </Button>
        <Button size="sm" variant="outline" className="h-8 flex-1 gap-1.5 text-xs" onClick={() => setIsShowLocalPicker(true)} disabled={box.isWriting}>
          <Plus className="size-3.5" />
          本地文章
        </Button>
      </div>

      {isDirty && (
        <>
          {isBlockedByFieldEdits && <p className="text-xs leading-relaxed text-amber-700">有篇的信息修改还没保存，先保存或放弃它们，再重建草稿。</p>}
          {isMissingSlotCover && <p className="text-xs leading-relaxed text-amber-700">有本地文章还没贴封面。</p>}
          <DirtyBar
            message={isNewPush ? '篇目还没写进微信。保存会在草稿箱里新建一条草稿。' : '篇目的调整还没写入微信。保存会重建这条草稿（草稿 id 会变）。'}
            saveLabel={isNewPush ? '创建草稿' : '保存（重建）'}
            isSaveDisabled={isBlockedByFieldEdits || isMissingSlotCover}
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

      {/* 本地文章：加进来的篇要贴一个素材库的封面 id，保存时才写进微信 */}
      <LocalArticlePicker
        isOpen={isShowLocalPicker}
        onOpenChange={setIsShowLocalPicker}
        excludeViewKeys={slots.filter((slot) => slot.source === 'local').map((slot) => (slot.source === 'local' ? slot.viewKey : ''))}
        onPick={(viewKey) => setSlots([...slots, { source: 'local', viewKey }])}
      />

      {/* 给某一篇本地文章配封面：贴素材库的素材 id */}
      <PasteCoverDialog
        isOpen={isNotNil(pasteTarget)}
        onOpenChange={(isOpen) => { if (!isOpen) setPasteTarget(null) }}
        onApply={(cover) => {
          const position = pasteTarget
          if (isNil(position)) return
          setSlots(setSlotCover(slots, position, { thumbMediaId: cover.mediaId, previewUrl: cover.url }))
        }}
      />

      <AlertDialog open={isShowSaveConfirm} onOpenChange={setIsShowSaveConfirm}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>{isNewPush ? '创建这条推送？' : '重建这条草稿？'}</AlertDialogTitle>
            <AlertDialogDescription className="space-y-1.5">
              {isNewPush ? (
                <span className="block">会在草稿箱里新建一条草稿，共 {slots.length} 篇。</span>
              ) : (
                <span className="block">微信没有单篇增删、调序的接口：会新建一条草稿，再删掉现在这条，草稿 id 会变。写前的篇会留一份快照。</span>
              )}
              {mergedSourceIds.length > 0 && <span className="block">并入的 {mergedSourceIds.length} 条草稿保存后会被删除。</span>}
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>取消</AlertDialogCancel>
            <AlertDialogAction onClick={() => void box.savePush({ baseMediaId })}>{isNewPush ? '创建' : '重建'}</AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </PanelSection>
  )
}
