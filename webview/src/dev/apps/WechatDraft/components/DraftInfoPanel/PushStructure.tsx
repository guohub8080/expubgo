/** @jsxImportSource react */
/**
 * 「本次推送」：篇目按发送顺序排，可上移 / 下移 / 移除；可以并入别的单篇草稿，也可以把本地文章加进来。
 * 篇的信息改了（在「当前篇」里改的），同步按钮出在这里——改过的那一篇那一行上一个「同步到微信后台」，点一下把这条推送里改过的篇都写回去。
 * 这里一律叫「同步到微信后台」，不叫「保存」（2026-12-08 站长：「这个不应该用保存这个概念，而是用同步到微信后台」；
 * 按钮放在哪、哪一篇才出，也是站长定的：「保存按钮应该放在"本次推送"里；而且是哪个真的改了才显示，虽然点击保存是集体推送」）。
 * 微信没有单篇增删、调序的接口，这些调整先记在编排稿里（不动微信）；
 * 同步 = 新建一条草稿、再删掉被取代的旧草稿，草稿 id 会变，所以同步前要确认。
 * 新推送（草稿还没建）也从这里起步：篇目从零加起，保存只是新建。
 * 本地文章带不走封面素材：加进来后要从素材库选一张当封面（没选齐不让保存，微信要求图文必须带封面）。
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
import type { T_DraftBox } from '../../hooks/useDraftBox'
import { listLocalArticles } from '../../hooks/localArticles'
import {
  NEW_PUSH_KEY, articleEditKey, draftSlotKey, identityPushSlots, isPushDraftClean, useWechatDraftStore, type I_SlotCover, type T_DraftSlot,
} from '../../store/useWechatDraftStore'
import { DraftThumb } from '../DraftList'
import LocalArticlePicker from './LocalArticlePicker'
import CoverPickerDialog from './CoverPickerDialog'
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

export default function PushStructure({ box, baseMediaId, articleIndex, articleCount }: I_PushStructureProps) {
  const [isShowMergeDialog, setIsShowMergeDialog] = useState(false)
  const [isShowLocalPicker, setIsShowLocalPicker] = useState(false)
  const [isShowSaveConfirm, setIsShowSaveConfirm] = useState(false)
  /** 正在给它选封面的本地文章位置（第几篇）；没有在选就是 null */
  const [coverTarget, setCoverTarget] = useState<number | null>(null)
  const { setPushDraftMap } = useWechatDraftStore()

  const isNewPush = isNil(baseMediaId)
  const mediaId = defaultTo(baseMediaId, NEW_PUSH_KEY)
  const identity = isNewPush ? [] : identityPushSlots(mediaId, articleCount)
  const slots = defaultTo(box.pushDraftMap[mediaId], { slots: identity }).slots
  const isDirty = isNewPush ? slots.length > 0 : !isPushDraftClean(box.pushDraftMap[mediaId], mediaId, articleCount)
  /** 最少留一篇；新推送可以清空 */
  const minSlots = isNewPush ? 0 : 1
  /** 有本地文章还没选封面：微信要求图文必须带封面，没选齐不让保存 */
  const isMissingSlotCover = slots.some((slot) => slot.source === 'local' && isNil(slot.cover))
  /** 正在选封面的那个位置现在的封面 */
  const targetSlot = isNil(coverTarget) ? undefined : slots[coverTarget]
  const targetCover = targetSlot?.source === 'local' ? targetSlot.cover : undefined

  const setSlots = (next: T_DraftSlot[]) => setPushDraftMap((prev) => ({ ...prev, [mediaId]: { slots: next } }))

  /** 给某一篇本地文章配上封面 */
  const setSlotCover = (next: T_DraftSlot[], position: number, cover: I_SlotCover): T_DraftSlot[] =>
    next.map((slot, index) => (index === position && slot.source === 'local' ? { ...slot, cover } : slot))

  /** 某条草稿有没有没保存的篇信息修改 */
  const isHasFieldEdits = (targetMediaId: string): boolean => Object.keys(box.articleEditMap).some((key) => key.startsWith(`${targetMediaId}:`))
  /** 这条推送里改过、还没保存的篇（只看这条草稿自己的篇；并进来的别的草稿的修改仍归它们自己） */
  const fieldEditedSlots = slots.filter((slot) => slot.source === 'wechat' && slot.mediaId === baseMediaId && isNotNil(box.articleEditMap[articleEditKey(slot.mediaId, slot.index)]))
  const isFieldDirty = fieldEditedSlots.length > 0
  /** 改过的篇里有标题是空的：微信要求标题必填，空着不让保存 */
  const isEditedTitleEmpty = fieldEditedSlots.some((slot) => {
    if (slot.source !== 'wechat') return false
    const edited = box.draftList.items.find((item) => item.mediaId === slot.mediaId)?.articles[slot.index]
    const pendingTitle = box.articleEditMap[articleEditKey(slot.mediaId, slot.index)]?.fields?.title
    return defaultTo(pendingTitle, defaultTo(edited?.title, '')).trim() === ''
  })
  /** 保存这条推送里改过的篇（界面上的「同步到微信后台」）：微信只有按篇更新的接口，所以逐篇写回；点的是哪一篇都一样，一次把改过的都存了 */
  const saveFieldEdits = async () => {
    for (const slot of fieldEditedSlots) {
      if (slot.source !== 'wechat') continue
      await box.saveArticle({ targetMediaId: slot.mediaId, index: slot.index })
    }
  }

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
    // 本地文章只显示从素材库选进去的那张封面：文章自带的封面不会写进微信，摆出来会让人以为已经有了
    const thumbUrl = slot.source === 'local' ? defaultTo(slotCover?.previewUrl, '') : defaultTo(article?.thumbUrl, '')
    return (
      <div key={draftSlotKey(slot)} className={cn('flex select-none items-center gap-1.5 rounded-md py-1 pl-2 pr-1', isViewing ? 'bg-primary/10' : 'hover:bg-accent/60')}>
        <span className="w-3.5 shrink-0 text-right font-mono text-[11px] text-muted-foreground tabular-nums">{position + 1}</span>
        {thumbUrl !== '' ? (
          <DraftThumb url={thumbUrl} isSelected={false} size={32} />
        ) : slot.source === 'local' ? (
          <button
            type="button"
            onClick={() => setCoverTarget(position)}
            disabled={box.isWriting}
            aria-label="选封面"
            title="选封面"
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
              onClick={() => setCoverTarget(position)}
              disabled={box.isWriting}
              className={cn('text-[11px] leading-4 underline-offset-2 hover:underline disabled:pointer-events-none disabled:opacity-40', isNil(slotCover) ? 'text-amber-700' : 'text-muted-foreground')}
            >
              {isNil(slotCover) ? '选封面' : '封面已选 · 更换'}
            </button>
          </div>
        ) : (
          <div className="min-w-0 flex-1">
            <button
              type="button"
              onClick={() => box.openArticle(slot.mediaId, slot.index)}
              className="block w-full truncate text-left text-[13px] leading-5"
              title={title}
            >
              {title}
            </button>
            {/* 哪一篇真的改了，哪一篇才出「同步到微信后台」；点一下把这条推送里改过的篇都写回去 */}
            {slot.mediaId === baseMediaId && isNotNil(box.articleEditMap[articleEditKey(slot.mediaId, slot.index)]) && (
              <Button
                size="sm"
                variant="outline"
                className="mt-0.5 h-6 px-2 text-[11px]"
                onClick={() => void saveFieldEdits()}
                disabled={box.isWriting || isEditedTitleEmpty}
                title={isEditedTitleEmpty ? '有改过的篇标题是空的，同步前先填上' : '把这条推送里改过的篇同步到微信后台'}
              >
                同步到微信后台
              </Button>
            )}
          </div>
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
      status={isDirty || isFieldDirty ? '未同步' : `${slots.length} 篇`}
      isAttention={isDirty || isFieldDirty}
    >
      {slots.length === 0 && <p className="text-xs leading-relaxed text-muted-foreground select-none">还没有篇目。从草稿箱并入，或加一篇本地文章。</p>}
      <div className="space-y-0.5">{slots.map(renderSlot)}</div>
      {isEditedTitleEmpty && <p className="mt-1 text-xs leading-relaxed text-amber-700 select-none">有改过的篇标题是空的，同步前先填上。</p>}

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
          {isBlockedByFieldEdits && <p className="text-xs leading-relaxed text-amber-700 select-none">有篇的信息修改还没同步到微信后台，先同步或放弃它们，再重建草稿。</p>}
          {isMissingSlotCover && <p className="text-xs leading-relaxed text-amber-700 select-none">有本地文章还没选封面。</p>}
          <DirtyBar
            message={isNewPush ? '篇目还没写进微信。同步会在草稿箱里新建一条草稿。' : '篇目的调整还没同步到微信后台。同步会重建这条草稿（草稿 id 会变）。'}
            saveLabel={isNewPush ? '创建草稿' : '同步到微信后台（重建）'}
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

      {/* 本地文章：加进来的篇要从素材库选一张封面，保存时才写进微信 */}
      <LocalArticlePicker
        isOpen={isShowLocalPicker}
        onOpenChange={setIsShowLocalPicker}
        excludeViewKeys={slots.filter((slot) => slot.source === 'local').map((slot) => (slot.source === 'local' ? slot.viewKey : ''))}
        onPick={(viewKey) => setSlots([...slots, { source: 'local', viewKey }])}
      />

      {/* 给某一篇本地文章选封面：与右栏「配置封面图」是同一个弹窗（从素材库挑 + 两档裁切） */}
      <CoverPickerDialog
        isOpen={isNotNil(coverTarget)}
        onOpenChange={(isOpen) => { if (!isOpen) setCoverTarget(null) }}
        account={box.activeAccount}
        cover={targetCover}
        onConfirm={({ cover }) => {
          const position = coverTarget
          if (isNil(position)) return
          setSlots(setSlotCover(slots, position, cover))
          setCoverTarget(null)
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
              {mergedSourceIds.length > 0 && <span className="block">并入的 {mergedSourceIds.length} 条草稿同步后会被删除。</span>}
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
