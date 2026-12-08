/** @jsxImportSource react */
/**
 * 右栏的几个小零件：分节、字段行、未保存操作条、行内小钮。
 * 分节的写法对齐文章预览页的右栏（ActionPanel）：标题 14px 中等字重、右侧一枚状态徽章、上下用分线隔开，
 * 所以整栏自上而下是一条条对齐的横带，不会因为各块自带 padding 而左右参差。
 * 本文件只导出组件（热更新边界）；非组件的工具在 panelUtils.ts。
 */
import { Loader2 } from 'lucide-react'
import { Button } from '@shadcn/components/ui/button.tsx'
import { defaultTo } from 'es-toolkit/compat'
import { cn } from '@shadcn/lib/utils.ts'

/**
 * 分节：标题（可带图标）+ 右侧状态徽章 + 内容。
 * 分线画在节的上下边界上，内容不额外缩进——320px 宽的栏里，左右能对齐到同一根线。
 */
export function PanelSection({ title, icon, status, isAttention = false, children }: {
  title: React.ReactNode
  icon?: React.ReactNode
  /** 右侧徽章：字数、篇数、「未保存」这类一句话状态 */
  status?: React.ReactNode
  /** 徽章是否用琥珀色（有没保存的东西时） */
  isAttention?: boolean
  children: React.ReactNode
}) {
  return (
    <section className="border-b px-4 py-3">
      <div className="mb-2.5 flex min-h-5 items-center justify-between gap-2">
        <h3 className="flex min-w-0 items-center gap-1.5 text-sm font-medium select-none">
          {icon}
          <span className="truncate">{title}</span>
        </h3>
        {status !== undefined && (
          <span className={cn('shrink-0 rounded-full px-1.5 py-px text-[11px] font-medium tabular-nums select-none', isAttention ? 'bg-amber-500 text-white' : 'bg-muted text-muted-foreground')}>
            {status}
          </span>
        )}
      </div>
      <div className="space-y-2.5">{children}</div>
    </section>
  )
}

/** 字段行：标签 + 可选的字数，控件在下（窄栏里标签放上面，控件才能拿满整行宽） */
export function Field({ label, count, children }: { label: string; count?: React.ReactNode; children: React.ReactNode }) {
  return (
    <label className="block space-y-1">
      <span className="flex items-center justify-between text-xs text-muted-foreground select-none">
        <span>{label}</span>
        {count !== undefined && <span className="font-mono text-[11px] tabular-nums">{count}</span>}
      </span>
      {children}
    </label>
  )
}

/** 未保存操作条：一句说明 + 放弃 / 保存。保存期间按钮转圈、不可重复点 */
export function DirtyBar(props: {
  message: string
  onSave: () => void
  onDiscard: () => void
  saveLabel: string
  isSaveDisabled: boolean
  isSaving: boolean
}) {
  return (
    <div className="space-y-2 rounded-lg border border-amber-500/40 bg-amber-500/8 px-3 py-2.5">
      <p className="text-xs leading-relaxed select-none">{props.message}</p>
      <div className="flex items-center justify-end gap-2">
        <Button size="xs" variant="ghost" className="text-muted-foreground" onClick={props.onDiscard} disabled={props.isSaving}>放弃</Button>
        <Button size="sm" className="h-7 gap-1.5 px-3 text-xs" onClick={props.onSave} disabled={props.isSaveDisabled || props.isSaving}>
          {props.isSaving && <Loader2 className="size-3.5 animate-spin" />}
          {props.saveLabel}
        </Button>
      </div>
    </div>
  )
}

/** 行内小图标钮（上移 / 下移 / 移出 / 删除）。`label` 是读屏用的名字；悬停提示缺省与它相同，另有交代才给 `hint` */
export function IconButton({ label, hint, isDisabled, onClick, children }: {
  label: string
  hint?: string
  isDisabled?: boolean
  onClick: () => void
  children: React.ReactNode
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      aria-label={label}
      title={defaultTo(hint, label)}
      disabled={isDisabled === true}
      className="flex size-6 shrink-0 items-center justify-center rounded text-muted-foreground transition-colors hover:bg-foreground/10 hover:text-foreground disabled:pointer-events-none disabled:opacity-30"
    >
      {children}
    </button>
  )
}
