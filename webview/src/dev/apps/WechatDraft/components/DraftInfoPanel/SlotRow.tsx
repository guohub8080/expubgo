/** @jsxImportSource react */
/**
 * 篇目里的一行：拖动把手 + 封面缩略图 + 标题，右边一个「更多」下拉。
 * 行是一张浮在浅灰槽上的小卡（与左栏「浅灰底槽 + 白卡」同一个做法）。排序只认把手上的拖动——点标题、点下拉都不受牵连；
 * 正在看的那一篇底色淡蓝，拖起来的那一张抬到最上层、带一圈蓝边。
 * 已提取的篇不排序：把手那一格换成一个图标，缩略图照旧对得齐。
 */
import type { CSSProperties, ReactNode } from 'react'
import { GripVertical } from 'lucide-react'
import { useSortable } from '@dnd-kit/sortable'
import { defaultTo } from 'es-toolkit/compat'
import { cn } from '@shadcn/lib/utils.ts'

interface I_SlotRowBaseProps {
  /** 排序用的键：编排稿里位置的签名 */
  slotKey: string
  /** 正在看的就是这一篇 */
  isViewing: boolean
  thumb: ReactNode
  /** 右侧的下拉；没有可做的操作就不给 */
  menu?: ReactNode
  children: ReactNode
}

interface I_SortableSlotRowProps extends I_SlotRowBaseProps {
  /** 正在往微信里写的时候不许拖 */
  isDragDisabled: boolean
}

interface I_StaticSlotRowProps extends I_SlotRowBaseProps {
  /** 把手那一格摆的图标 */
  leadingIcon: ReactNode
}

/** 把手那一格的宽：把手与图标共用，缩略图才对得齐 */
const LEADING_CLASS = 'flex size-7 shrink-0 items-center justify-center'

function SlotRowFrame({ isViewing, isPending = false, isDragging = false, leading, thumb, menu, children, rowRef, style }: {
  isViewing: boolean
  /** 这一行还没落定（已提取、还没同步）：虚线边 */
  isPending?: boolean
  isDragging?: boolean
  leading: ReactNode
  thumb: ReactNode
  menu?: ReactNode
  children: ReactNode
  rowRef?: (node: HTMLElement | null) => void
  style?: CSSProperties
}) {
  return (
    <div
      ref={rowRef}
      style={style}
      className={cn(
        'group flex min-h-11 select-none items-center gap-1 rounded-md bg-background pr-0.5 pl-0.5 shadow-[0_1px_2px_rgb(0_0_0/0.05)] transition-colors duration-150',
        isViewing ? 'bg-primary/10' : 'hover:bg-accent/70',
        isPending && 'border border-dashed border-border bg-background/60 shadow-none',
        isDragging && 'z-10 shadow-lg ring-2 ring-primary/40',
      )}
    >
      {leading}
      {thumb}
      <div className="min-w-0 flex-1 py-1">{children}</div>
      {menu}
    </div>
  )
}

/** 篇目里的一行：按住把手拖着排序 */
export default function SortableSlotRow({ slotKey, isDragDisabled, isViewing, thumb, menu, children }: I_SortableSlotRowProps) {
  const { attributes, listeners, setNodeRef, transform, transition, isDragging } = useSortable({ id: slotKey, disabled: isDragDisabled })
  // 只跟纵向走：横向的手抖不带偏
  const offsetY = defaultTo(transform?.y, 0)
  return (
    <SlotRowFrame
      isViewing={isViewing}
      isDragging={isDragging}
      rowRef={setNodeRef}
      style={{ transform: offsetY === 0 ? undefined : `translate3d(0, ${offsetY}px, 0)`, transition }}
      leading={
        <button
          type="button"
          {...attributes}
          {...listeners}
          aria-label="拖动排序"
          title="拖动排序"
          className={cn(
            LEADING_CLASS,
            'cursor-grab touch-none rounded text-muted-foreground/40 transition-colors hover:bg-foreground/8 hover:text-muted-foreground group-hover:text-muted-foreground/70 active:cursor-grabbing',
            isDragDisabled && 'cursor-not-allowed opacity-40',
          )}
        >
          <GripVertical className="size-4" />
        </button>
      }
      thumb={thumb}
      menu={menu}
    >
      {children}
    </SlotRowFrame>
  )
}

/** 不排序的一行（已提取的篇）：把手那一格换成一个图标 */
export function StaticSlotRow({ leadingIcon, isViewing, thumb, menu, children }: I_StaticSlotRowProps) {
  return (
    <SlotRowFrame
      isViewing={isViewing}
      isPending
      leading={<span aria-hidden="true" className={cn(LEADING_CLASS, 'text-muted-foreground/50')}>{leadingIcon}</span>}
      thumb={thumb}
      menu={menu}
    >
      {children}
    </SlotRowFrame>
  )
}
