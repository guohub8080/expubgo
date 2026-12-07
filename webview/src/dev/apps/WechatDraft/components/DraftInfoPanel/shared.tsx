/** @jsxImportSource react */
/**
 * 右栏的几个小零件：分节标题、字段行、未保存操作条。右栏只有 320px 宽，字段一律「标签在上、控件在下」。
 * 本文件只导出组件（热更新边界）；非组件的工具在 panelUtils.ts。
 */
import { Loader2 } from 'lucide-react'
import { Button } from '@shadcn/components/ui/button.tsx'

/** 分节：小标题（右侧可带一个补充说明或动作）+ 内容 */
export function Section({ title, extra, children }: { title: string; extra?: React.ReactNode; children: React.ReactNode }) {
  return (
    <section className="space-y-2">
      <div className="flex min-h-5 items-center justify-between gap-2">
        <h3 className="text-xs font-medium text-muted-foreground select-none">{title}</h3>
        {extra}
      </div>
      {children}
    </section>
  )
}

/** 字段行：标签 + 可选的字数，控件在下 */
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
    <div className="space-y-2 rounded-lg border border-amber-500/40 bg-amber-500/8 p-2.5">
      <p className="text-xs leading-relaxed">{props.message}</p>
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

/** 行内小图标钮（上移 / 下移 / 移除） */
export function IconButton({ label, isDisabled, onClick, children }: { label: string; isDisabled?: boolean; onClick: () => void; children: React.ReactNode }) {
  return (
    <button
      type="button"
      onClick={onClick}
      aria-label={label}
      title={label}
      disabled={isDisabled === true}
      className="flex size-6 shrink-0 items-center justify-center rounded text-muted-foreground transition-colors hover:bg-foreground/10 hover:text-foreground disabled:pointer-events-none disabled:opacity-30"
    >
      {children}
    </button>
  )
}
