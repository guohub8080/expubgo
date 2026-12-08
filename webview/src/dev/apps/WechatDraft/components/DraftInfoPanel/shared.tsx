/** @jsxImportSource react */
/**
 * 右栏的几个小零件：区块、字段行、开关行、未同步操作条、行内小钮。
 * 区块的写法与文章预览页的右栏（ActionPanel）是同一套：一整行可折叠的标题——名字在左、蓝色数值徽章和箭头在右，
 * 内容在下面；区块之间用分线隔开。标题行本身（SectionHead）两边共用一份，在文章预览页的右栏目录里。
 * 本文件只导出组件（热更新边界）；非组件的工具在 panelUtils.ts。
 */
import { Loader2 } from 'lucide-react'
import { Button } from '@shadcn/components/ui/button.tsx'
import { Label } from '@shadcn/components/ui/label.tsx'
import { Switch } from '@shadcn/components/ui/switch.tsx'
import { defaultTo } from 'es-toolkit/compat'
import SectionHead from '@apps/ArticleViewer/components/ActionPanel/SectionHead'
import { useWechatDraftStore } from '../../store/useWechatDraftStore'

/**
 * 区块：可折叠的标题行 + 内容。收起 / 展开记在 blockKey 名下（关了再开还在）。
 * 徽章平时是蓝色；isAttention 为真时转橙色（有还没同步到微信后台的东西）。
 * isDefaultCollapsed：没点过时一开始收不收起（缺省展开——这一栏是编辑用的，要改的东西先摆出来）
 */
export function PanelBlock({ blockKey, title, value, icon, isAttention = false, isDefaultCollapsed = false, children }: {
  blockKey: string
  title: string
  /** 标题行右侧徽章里的数值：篇数、字数、「未同步」这类一句话；不给就没有徽章 */
  value?: string | number
  icon?: React.ReactNode
  /** 徽章是否用橙色（有还没同步的修改） */
  isAttention?: boolean
  isDefaultCollapsed?: boolean
  children: React.ReactNode
}) {
  const { infoBlockCollapsed, toggleInfoBlock } = useWechatDraftStore()
  const isCollapsed = defaultTo(infoBlockCollapsed[blockKey], isDefaultCollapsed)
  return (
    <div className="space-y-4 border-b px-5 pb-3">
      <SectionHead
        title={title}
        value={value}
        isCollapsed={isCollapsed}
        onToggle={() => toggleInfoBlock({ blockKey, isDefaultCollapsed })}
        valueClassName={isAttention ? 'bg-orange-500 text-white hover:bg-orange-500' : undefined}
        icon={icon}
      />
      {!isCollapsed && <div className="space-y-3">{children}</div>}
    </div>
  )
}

/** 字段行：标签 + 可选的字数，控件在下（窄栏里标签放上面，控件才能拿满整行宽） */
export function Field({ label, count, children }: { label: string; count?: React.ReactNode; children: React.ReactNode }) {
  return (
    <label className="block space-y-1.5">
      <span className="flex items-center justify-between text-xs text-muted-foreground select-none">
        <span>{label}</span>
        {count !== undefined && (
          <span className="text-[11px] tabular-nums" style={{ fontFamily: 'var(--expub-code-font-family)' }}>{count}</span>
        )}
      </span>
      {children}
    </label>
  )
}

/** 开关行：一句说明 + 底下一行小字，右侧开关——与文章预览页右栏的开关行同款 */
export function SwitchRow({ id, name, label, hint, isChecked, onCheckedChange }: {
  id: string
  /** 读屏用的名字（说明文字跟着状态变，名字不变） */
  name: string
  /** 说明：随开关状态变的那一句 */
  label: string
  hint: string
  isChecked: boolean
  onCheckedChange: (isChecked: boolean) => void
}) {
  return (
    <div className="flex items-center justify-between gap-2">
      <Label htmlFor={id} className="cursor-pointer text-xs text-muted-foreground">
        {label}
        <span className="block text-[11px] text-muted-foreground/70">{hint}</span>
      </Label>
      <Switch id={id} aria-label={name} checked={isChecked} onCheckedChange={onCheckedChange} />
    </div>
  )
}

/** 未同步操作条：一句说明 + 放弃 / 同步。同步期间按钮转圈、不可重复点 */
export function DirtyBar(props: {
  message: string
  onSave: () => void
  onDiscard: () => void
  saveLabel: string
  isSaveDisabled: boolean
  isSaving: boolean
}) {
  return (
    <div className="space-y-2 rounded-md border border-orange-500/40 bg-orange-500/8 px-3 py-2.5">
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
