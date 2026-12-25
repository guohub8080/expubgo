/** @jsxImportSource react */
/**
 * 「草稿」Tab 的「篇目」区块（「草稿」是 2026-12-08 站长改的名，原先叫「本次推送」）：这条草稿里的篇目按发送顺序排；
 * 可以并入别的单篇草稿，也可以把本地文章加进来。
 * 篇目的样子与操作（2026-12-09 站长：「篇目那个设计好看一点，可以用把手直接拖拽排序，然后每个操作都是下拉加确认的，一个是提取，一个是删除」）：
 * 每一行是一张浮在浅灰槽上的小卡，左边把手按住拖着排序；右边「更多」下拉里两项——提取、删除，点了都先问一句再动。
 * 提取与删除都是先记在编排稿里、同步时才动微信（站长 2026-12-08：「都要，删除和移出都做」）：
 * - 提取（界面上原先叫「移出」；并入的反向——站长：「既然有并入，也有单独移出吧？」）：这一篇不在这次推送里了，同步后单独成为一条草稿。
 *   提取的篇列在篇目下面，同步前可以放回（落回提取时的位置），也可以改成删除。
 * - 删除：同步后这一篇不写进新草稿，微信草稿箱里就没有它了（写前留了快照）。
 * 篇的信息改了（在「文章」Tab 里改的），同步按钮出在这里——改过的那一篇那一行上一个「同步到微信后台」，点一下把这条草稿里改过的篇都写回去。
 * 这里一律叫「同步到微信后台」，不叫「保存」（2026-12-08 站长：「这个不应该用保存这个概念，而是用同步到微信后台」；
 * 按钮放在哪、哪一篇才出，也是站长定的：「保存按钮应该放在"本次推送"里；而且是哪个真的改了才显示，虽然点击保存是集体推送」）。
 * 微信没有单篇增删、调序的接口，同步 = 新建草稿、再删掉被取代的旧草稿，草稿 id 会变，所以同步前要确认。
 * 新推送（草稿还没建）也从这里起步：篇目从零加起，同步只是新建；新推送里没有「提取」——草稿都还没建，拿掉就够了。
 * 本地文章带不走封面素材：加进来后要从素材库选一张当封面（没选齐不让同步，微信要求图文必须带封面）。
 */
import { useState } from 'react'
import { EllipsisVertical, ImagePlus, Plus, SquareArrowOutUpRight, Trash2, Undo2 } from 'lucide-react'
import { DndContext, KeyboardSensor, PointerSensor, closestCenter, useSensor, useSensors, type DragEndEvent } from '@dnd-kit/core'
import { SortableContext, sortableKeyboardCoordinates, verticalListSortingStrategy } from '@dnd-kit/sortable'
import { Badge } from '@shadcn/components/ui/badge.tsx'
import { Dialog, DialogContent, DialogHeader, DialogPanel, DialogTitle } from '@shadcn/components/ui/dialog.tsx'
import {
  AlertDialog, AlertDialogAction, AlertDialogCancel, AlertDialogContent, AlertDialogDescription, AlertDialogFooter, AlertDialogHeader, AlertDialogTitle,
} from '@shadcn/components/ui/alert-dialog.tsx'
import {
  DropdownMenu, DropdownMenuContent, DropdownMenuGroup, DropdownMenuItem, DropdownMenuSeparator, DropdownMenuTrigger,
} from '@shadcn/components/ui/dropdown-menu.tsx'
import { Button } from '@shadcn/components/ui/button.tsx'
import { ButtonGroup, ButtonGroupItem } from '@shadcn/components/ui/button-group.tsx'
import { cn } from '@shadcn/lib/utils.ts'
import { defaultTo, omit } from 'es-toolkit/compat'
import { isNil, isNotNil } from 'es-toolkit/predicate'
import { getDayjs } from '@dev/utils/utDateTime/exDayjs'
import type { I_DraftArticle } from '@dev/wechatApi'
import type { T_DraftBox } from '../../hooks/useDraftBox'
import { listLocalArticles } from '../../hooks/localArticles'
import {
  NEW_PUSH_KEY, articleEditKey, draftSlotKey, identityPushSlots, isPushDraftClean, movedOutSlotsOf, useWechatDraftStore,
  type I_MovedOutSlot, type I_PushDraft, type I_SlotCover, type T_DraftSlot,
} from '../../store/useWechatDraftStore'
import { DraftThumb } from '../DraftList'
import LocalArticlePicker from './LocalArticlePicker'
import CoverPickerDialog from './CoverPickerDialog'
import SortableSlotRow, { StaticSlotRow } from './SlotRow'
import { DirtyBar, PanelBlock } from './shared'
import { moveItem } from './panelUtils'

/** 下拉里的操作：提取、删除（篇目里的），forget = 删除已提取的篇（不再为它单独建草稿） */
type T_SlotActionType = 'extract' | 'delete' | 'forget'

interface I_PendingSlotAction {
  type: T_SlotActionType
  /** 篇目里的第几篇；forget 是已提取列表里的第几篇 */
  position: number
}

interface I_PendingActionCopy {
  title: string
  description: string
  confirm: string
  /** 是不是不可挽回的那一种：确认钮用红色 */
  isDanger: boolean
}

/** 点了下拉里的操作之后先问的那一句 */
const PENDING_ACTION_COPY: Record<T_SlotActionType, I_PendingActionCopy> = {
  extract: {
    title: '提取这一篇？',
    description: '这一篇会从这次推送里提出来，同步到微信后台后单独成为一条草稿。',
    confirm: '提取',
    isDanger: false,
  },
  delete: {
    title: '删除这一篇？',
    description: '同步到微信后台后，草稿箱里就没有这一篇了（写前会留一份快照）。',
    confirm: '删除',
    isDanger: true,
  },
  forget: {
    title: '删除这一篇？',
    description: '不再为它单独建草稿：同步到微信后台后，草稿箱里就没有这一篇了（写前会留一份快照）。',
    confirm: '删除',
    isDanger: true,
  },
}

/** 行右端的「更多」钮：它是下拉的触发器，触发器的事件要原样传到按钮上 */
function MoreButton(props: React.ComponentProps<typeof Button>) {
  return (
    <Button variant="ghost" size="icon-sm" aria-label="篇目操作" title="更多操作" className="shrink-0 text-muted-foreground/50 hover:text-foreground" {...props}>
      <EllipsisVertical />
    </Button>
  )
}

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
  /** 正在给它选封面的位置的签名（篇目里的或已提取的都算）；没有在选就是 null */
  const [coverTargetKey, setCoverTargetKey] = useState<string | null>(null)
  /** 下拉里点了、还在等确认的那一个操作 */
  const [pendingAction, setPendingAction] = useState<I_PendingSlotAction | null>(null)
  const { setPushDraftMap, setArticleEditMap } = useWechatDraftStore()

  const isNewPush = isNil(baseMediaId)
  const mediaId = defaultTo(baseMediaId, NEW_PUSH_KEY)
  const identity = isNewPush ? [] : identityPushSlots(mediaId, articleCount)
  const draft = defaultTo(box.pushDraftMap[mediaId], { slots: identity })
  const slots = draft.slots
  const movedOut = movedOutSlotsOf(draft)
  const isDirty = isNewPush ? slots.length > 0 : !isPushDraftClean(draft, mediaId, articleCount)
  /** 最少留一篇；新推送可以清空 */
  const minSlots = isNewPush ? 0 : 1
  /** 还在编排里的位置：篇目里的 + 已提取的。选封面、查封面选没选齐都看这一份 */
  const allSlots = [...slots, ...movedOut.map((item) => item.slot)]
  const isMissingSlotCover = allSlots.some((slot) => slot.source === 'local' && isNil(slot.cover))
  const targetSlot = allSlots.find((slot) => draftSlotKey(slot) === coverTargetKey)
  const targetCover = targetSlot?.source === 'local' ? targetSlot.cover : undefined

  /** 改编排稿：以现有的为底（还没有就是原样） */
  const updateDraft = (update: (current: I_PushDraft) => I_PushDraft) =>
    setPushDraftMap((prev) => ({ ...prev, [mediaId]: update(defaultTo(prev[mediaId], { slots: identity })) }))
  const setSlots = (next: T_DraftSlot[]) => updateDraft((current) => ({ ...current, slots: next }))

  /** 给某一篇本地文章配上封面（篇目里的或已提取的，都按位置的签名找） */
  const setCover = (targetKey: string, cover: I_SlotCover) => updateDraft((current) => {
    const withCover = (slot: T_DraftSlot): T_DraftSlot => (draftSlotKey(slot) === targetKey && slot.source === 'local' ? { ...slot, cover } : slot)
    return { slots: current.slots.map(withCover), movedOut: movedOutSlotsOf(current).map((item) => ({ ...item, slot: withCover(item.slot) })) }
  })

  /**
   * 提取：这一篇不在这次推送里了，同步后单独成为一条草稿。
   * 并进来还没同步的篇不用另建——它的原草稿还原封不动留着，从这里拿掉就够了
   */
  const moveOut = (position: number) => updateDraft((current) => {
    const slot = current.slots[position]
    if (isNil(slot)) return current
    const slotsNext = current.slots.filter((_slot, index) => index !== position)
    if (slot.source === 'wechat' && slot.mediaId !== baseMediaId) return { ...current, slots: slotsNext }
    return { slots: slotsNext, movedOut: [...movedOutSlotsOf(current), { slot, fromIndex: position }] }
  })

  /** 放回：提取的篇回到篇目里，落回提取时的位置（这期间后面又少了篇的话，就接在末尾） */
  const putBack = (position: number) => updateDraft((current) => {
    const moved = movedOutSlotsOf(current)
    const entry = moved[position]
    if (isNil(entry)) return current
    const at = Math.min(entry.fromIndex, current.slots.length)
    return {
      slots: [...current.slots.slice(0, at), entry.slot, ...current.slots.slice(at)],
      movedOut: moved.filter((_item, index) => index !== position),
    }
  })

  /** 删除篇目里的一篇。它自己的信息修改一并作废：篇都不要了，留着修改只会拦住同步，而它的那一行已经不在了 */
  const removeSlot = (position: number) => {
    const slot = slots[position]
    if (isNil(slot)) return
    if (slot.source === 'wechat' && slot.mediaId === baseMediaId) setArticleEditMap((prev) => omit(prev, [articleEditKey(slot.mediaId, slot.index)]))
    setSlots(slots.filter((_item, index) => index !== position))
  }

  /** 删除已提取列表里的一篇：不再给它单独建草稿 */
  const removeMovedOut = (position: number) =>
    updateDraft((current) => ({ ...current, movedOut: movedOutSlotsOf(current).filter((_item, index) => index !== position) }))

  /** 确认框里点了确认：照等着的那个操作办 */
  const confirmPendingAction = () => {
    if (isNil(pendingAction)) return
    const { type, position } = pendingAction
    setPendingAction(null)
    if (type === 'extract') moveOut(position)
    else if (type === 'delete') removeSlot(position)
    else removeMovedOut(position)
  }

  /** 同步后会被删掉的篇：这条草稿原有的篇里，既不在篇目里、也不在已提取里的 */
  const keptKeys = new Set(allSlots.map(draftSlotKey))
  const deletedCount = identity.filter((slot) => !keptKeys.has(draftSlotKey(slot))).length

  /** 某条草稿有没有没保存的篇信息修改 */
  const isHasFieldEdits = (targetMediaId: string): boolean => Object.keys(box.articleEditMap).some((key) => key.startsWith(`${targetMediaId}:`))
  /** 这条草稿里改过、还没保存的篇（只看这条草稿自己的篇，已提取的也算；并进来还没同步的别的草稿的修改仍归它们自己） */
  const fieldEditedSlots = allSlots.filter((slot) => slot.source === 'wechat' && slot.mediaId === baseMediaId && isNotNil(box.articleEditMap[articleEditKey(slot.mediaId, slot.index)]))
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

  /** 一个位置的标题与缩略图 */
  const metaOf = (slot: T_DraftSlot) => {
    const article: I_DraftArticle | undefined = slot.source === 'wechat'
      ? box.draftList.items.find((item) => item.mediaId === slot.mediaId)?.articles[slot.index]
      : undefined
    const local = slot.source === 'local' ? localItemOf(slot.viewKey) : undefined
    const slotCover = slot.source === 'local' ? slot.cover : undefined
    return {
      title: slot.source === 'local'
        ? defaultTo(local?.title, '本地文章')
        : isNil(article) || article.title === '' ? '未命名' : article.title,
      // 本地文章只显示从素材库选进去的那张封面：文章自带的封面不会写进微信，摆出来会让人以为已经有了
      thumbUrl: slot.source === 'local' ? defaultTo(slotCover?.previewUrl, '') : defaultTo(article?.thumbUrl, ''),
    }
  }

  /** 拖完：把拖着的那一篇落到它停下的位置 */
  const slotKeys = slots.map(draftSlotKey)
  const sensors = useSensors(
    useSensor(PointerSensor, { activationConstraint: { distance: 4 } }),
    useSensor(KeyboardSensor, { coordinateGetter: sortableKeyboardCoordinates }),
  )
  const handleDragEnd = ({ active, over }: DragEndEvent) => {
    if (isNil(over) || active.id === over.id) return
    const from = slotKeys.indexOf(String(active.id))
    const to = slotKeys.indexOf(String(over.id))
    if (from < 0 || to < 0) return
    setSlots(moveItem(slots, from, to))
  }

  /** 一个位置的缩略图（篇目里的与已提取的共用）：本地文章还没选封面时是一个虚线框，点了去选 */
  const renderThumb = (slot: T_DraftSlot) => {
    const { thumbUrl } = metaOf(slot)
    return slot.source === 'local' && thumbUrl === '' ? (
      <button
        type="button"
        onClick={() => setCoverTargetKey(draftSlotKey(slot))}
        disabled={box.isWriting}
        aria-label="选封面"
        title="选封面"
        className="flex size-9 shrink-0 cursor-pointer items-center justify-center rounded-md border border-dashed border-orange-500/70 text-orange-600 transition-colors hover:bg-orange-500/10 disabled:pointer-events-none disabled:opacity-40"
      >
        <ImagePlus className="size-4" />
      </button>
    ) : (
      <DraftThumb url={thumbUrl} isSelected={false} size={36} />
    )
  }

  /** 一个位置的标题（篇目里的与已提取的共用） */
  const renderBody = (slot: T_DraftSlot) => {
    const { title } = metaOf(slot)
    if (slot.source === 'local') {
      return (
        <>
          <p className="truncate text-[13px] leading-5 font-medium" title={title}>
            {title}
            <Badge variant="secondary" size="sm" className="ml-1.5 align-middle font-normal">
              本地
            </Badge>
          </p>
          <button
            type="button"
            onClick={() => setCoverTargetKey(draftSlotKey(slot))}
            disabled={box.isWriting}
            className={cn('cursor-pointer text-[11px] leading-4 underline-offset-2 hover:underline disabled:pointer-events-none disabled:opacity-40', isNil(slot.cover) ? 'text-warning-foreground' : 'text-muted-foreground')}
          >
            {isNil(slot.cover) ? '选封面' : '封面已选 · 更换'}
          </button>
        </>
      )
    }
    return (
      <>
        <button
          type="button"
          onClick={() => box.openArticle(slot.mediaId, slot.index)}
          className="block w-full cursor-pointer truncate text-left text-[13px] leading-5 font-medium"
          title={title}
        >
          {title}
        </button>
        {/* 哪一篇真的改了，哪一篇才出「同步到微信后台」；点一下把这条推送里改过的篇都写回去 */}
        {slot.mediaId === baseMediaId && isNotNil(box.articleEditMap[articleEditKey(slot.mediaId, slot.index)]) && (
          <Button
            size="xs"
            className="mt-0.5 gap-1 rounded-full px-2.5 text-[11px]"
            onClick={() => void saveFieldEdits()}
            disabled={box.isWriting || isEditedTitleEmpty}
            title={isEditedTitleEmpty ? '有改过的篇标题是空的，同步前先填上' : '把这条推送里改过的篇同步到微信后台'}
          >
            同步到微信后台
          </Button>
        )}
      </>
    )
  }

  /** 篇目里一行右端的下拉：提取 / 删除，点了先问一句。
   *  提取是并入的反向：只剩一篇时不给（它本来就是一条单独的草稿），新推送里也没有 */
  const renderSlotMenu = (position: number) => {
    const isCanExtract = !isNewPush && slots.length > 1
    const isCanDelete = slots.length > minSlots
    if (!isCanExtract && !isCanDelete) return undefined
    return (
      <DropdownMenu>
        <DropdownMenuTrigger asChild>
          <MoreButton />
        </DropdownMenuTrigger>
        <DropdownMenuContent align="end" sideOffset={4}>
          {isCanExtract && (
            <DropdownMenuGroup>
              <DropdownMenuItem onSelect={() => setPendingAction({ type: 'extract', position })}>
                <SquareArrowOutUpRight />
                提取
              </DropdownMenuItem>
            </DropdownMenuGroup>
          )}
          {isCanExtract && isCanDelete && <DropdownMenuSeparator />}
          {isCanDelete && (
            <DropdownMenuGroup>
              <DropdownMenuItem variant="destructive" onSelect={() => setPendingAction({ type: 'delete', position })}>
                <Trash2 />
                删除
              </DropdownMenuItem>
            </DropdownMenuGroup>
          )}
        </DropdownMenuContent>
      </DropdownMenu>
    )
  }

  /** 已提取的一行右端的下拉：放回（不用问）/ 删除（先问一句） */
  const renderMovedOutMenu = (position: number) => (
    <DropdownMenu>
      <DropdownMenuTrigger asChild>
        <MoreButton />
      </DropdownMenuTrigger>
      <DropdownMenuContent align="end" sideOffset={4}>
        <DropdownMenuGroup>
          <DropdownMenuItem onSelect={() => putBack(position)}>
            <Undo2 />
            放回
          </DropdownMenuItem>
        </DropdownMenuGroup>
        <DropdownMenuSeparator />
        <DropdownMenuGroup>
          <DropdownMenuItem variant="destructive" onSelect={() => setPendingAction({ type: 'forget', position })}>
            <Trash2 />
            删除
          </DropdownMenuItem>
        </DropdownMenuGroup>
      </DropdownMenuContent>
    </DropdownMenu>
  )

  const renderSlot = (slot: T_DraftSlot, position: number) => {
    const isViewing = slot.source === 'wechat' && slot.mediaId === baseMediaId && slot.index === articleIndex
    return (
      <SortableSlotRow
        key={draftSlotKey(slot)}
        slotKey={draftSlotKey(slot)}
        isViewing={isViewing}
        isDragDisabled={box.isWriting}
        thumb={renderThumb(slot)}
        menu={renderSlotMenu(position)}
      >
        {renderBody(slot)}
      </SortableSlotRow>
    )
  }

  /** 已提取的一行：与篇目同形（虚线卡、不排序） */
  const renderMovedOut = (entry: I_MovedOutSlot, position: number) => (
    <StaticSlotRow
      key={draftSlotKey(entry.slot)}
      slotKey={draftSlotKey(entry.slot)}
      isViewing={false}
      leadingIcon={<SquareArrowOutUpRight className="size-3.5" />}
      thumb={renderThumb(entry.slot)}
      menu={renderMovedOutMenu(position)}
    >
      {renderBody(entry.slot)}
    </StaticSlotRow>
  )

  const pendingCopy = isNil(pendingAction) ? PENDING_ACTION_COPY.delete : PENDING_ACTION_COPY[pendingAction.type]
  const pendingDescription = isNotNil(pendingAction) && pendingAction.type === 'delete' && isNewPush
    ? '还没写进微信：从新推送里拿掉，这一篇就不在这次推送里了。'
    : pendingCopy.description

  return (
    <>
      <PanelBlock
        blockKey="slots"
        title="篇目"
        value={(isDirty || isFieldDirty) ? '未同步' : `${slots.length} 篇`}
        isAttention={isDirty || isFieldDirty}
      >
        {slots.length === 0 && (
          <div className="rounded-lg border border-dashed px-3 py-5 text-center text-xs leading-relaxed text-muted-foreground select-none">
            还没有篇目。从草稿箱并入，或加一篇本地文章。
          </div>
        )}
        {slots.length > 0 && (
          <div className="rounded-lg bg-muted/70 p-1">
            <DndContext
              sensors={sensors}
              collisionDetection={closestCenter}
              accessibility={{ screenReaderInstructions: { draggable: '按空格或回车拿起这一篇，上下方向键换位置，再按一次放下。' } }}
              onDragEnd={handleDragEnd}
            >
              <SortableContext items={slotKeys} strategy={verticalListSortingStrategy}>
                <div className="flex flex-col gap-1">{slots.map(renderSlot)}</div>
              </SortableContext>
            </DndContext>
          </div>
        )}
        {movedOut.length > 0 && (
          <div className="space-y-1.5">
            <p className="text-[11px] leading-4 text-muted-foreground select-none">已提取 · 同步后各自成为一条草稿</p>
            <div className="rounded-lg bg-muted/70 p-1">
              <div className="flex flex-col gap-1">{movedOut.map(renderMovedOut)}</div>
            </div>
          </div>
        )}
        {isEditedTitleEmpty && <p className="text-xs leading-relaxed text-warning-foreground select-none">有改过的篇标题是空的，同步前先填上。</p>}

        {/* 加篇的两条路：连体横排 */}
        <ButtonGroup>
          <ButtonGroupItem className="h-9" onClick={() => setIsShowMergeDialog(true)} disabled={box.isWriting}>
            <Plus className="size-4" />
            并入草稿
          </ButtonGroupItem>
          <ButtonGroupItem className="h-9" onClick={() => setIsShowLocalPicker(true)} disabled={box.isWriting}>
            <Plus className="size-4" />
            本地文章
          </ButtonGroupItem>
        </ButtonGroup>

        {isDirty && (
          <>
            {isBlockedByFieldEdits && <p className="text-xs leading-relaxed text-warning-foreground select-none">有篇的信息修改还没同步到微信后台，先同步或放弃它们，再重建草稿。</p>}
            {isMissingSlotCover && <p className="text-xs leading-relaxed text-warning-foreground select-none">有本地文章还没选封面。</p>}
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
      </PanelBlock>

      {/* 下拉里点了操作之后的确认 */}
      <AlertDialog open={isNotNil(pendingAction)} onOpenChange={(isOpen) => { if (!isOpen) setPendingAction(null) }}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>{pendingCopy.title}</AlertDialogTitle>
            <AlertDialogDescription>{pendingDescription}</AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>取消</AlertDialogCancel>
            <AlertDialogAction
              variant={pendingCopy.isDanger ? 'destructive' : 'default'}
              onClick={confirmPendingAction}
            >
              {pendingCopy.confirm}
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>

      {/* 并入：从其他单篇草稿里挑。保存后被并入的那条整条删除 */}
      <Dialog open={isShowMergeDialog} onOpenChange={setIsShowMergeDialog}>
        <DialogContent aria-describedby={undefined} className="max-w-sm">
          <DialogHeader>
            <DialogTitle>并入其他草稿</DialogTitle>
          </DialogHeader>
          <DialogPanel>
            {mergeable.length === 0 ? (
              <p className="py-4 text-center text-sm text-muted-foreground">草稿箱里没有别的单篇草稿可并入</p>
            ) : (
              <div className="flex flex-col gap-1">
                {mergeable.map((item) => {
                  const head = item.articles[0]
                  return (
                    <button
                      key={item.mediaId}
                      type="button"
                      onClick={() => { setSlots([...slots, { source: 'wechat', mediaId: item.mediaId, index: 0 }]); setIsShowMergeDialog(false) }}
                      className="flex w-full cursor-pointer items-center gap-3 rounded-lg px-3 py-2 text-left transition-colors hover:bg-accent"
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
          </DialogPanel>
        </DialogContent>
      </Dialog>

      {/* 本地文章：加进来的篇要从素材库选一张封面，保存时才写进微信 */}
      <LocalArticlePicker
        isOpen={isShowLocalPicker}
        onOpenChange={setIsShowLocalPicker}
        excludeViewKeys={allSlots.filter((slot) => slot.source === 'local').map((slot) => (slot.source === 'local' ? slot.viewKey : ''))}
        onPick={(viewKey) => setSlots([...slots, { source: 'local', viewKey }])}
      />

      {/* 给某一篇本地文章选封面：与「文章」里的「配置封面图」是同一个弹窗（从素材库挑 + 两档裁切） */}
      <CoverPickerDialog
        isOpen={isNotNil(coverTargetKey)}
        onOpenChange={(isOpen) => { if (!isOpen) setCoverTargetKey(null) }}
        account={box.activeAccount}
        cover={targetCover}
        onConfirm={({ cover }) => {
          if (isNil(coverTargetKey)) return
          setCover(coverTargetKey, cover)
          setCoverTargetKey(null)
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
              {movedOut.length > 0 && <span className="block">提取的 {movedOut.length} 篇会各自新建一条草稿。</span>}
              {!isNewPush && deletedCount > 0 && <span className="block">删除的 {deletedCount} 篇不会写进新草稿，只能从快照里找回。</span>}
              {mergedSourceIds.length > 0 && <span className="block">并入的 {mergedSourceIds.length} 条草稿同步后会被删除。</span>}
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>取消</AlertDialogCancel>
            <AlertDialogAction onClick={() => void box.savePush({ baseMediaId })}>{isNewPush ? '创建' : '重建'}</AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </>
  )
}
