/** @jsxImportSource react */
/**
 * 「配置封面图」弹窗的壳子（文章预览页与草稿箱共用）：来源那一行、标题与宽高、底部那一排按钮。
 * 两页只换内容——图从哪来各管各的（预览页是图片地址与本文图片，草稿箱是素材库），
 * 行的样子、弹窗的大小、底部的「移除封面 / 取消 / 确认」是同一份，所以两页的弹窗一样宽、裁切窗格一样大。
 * 弹窗最宽 6xl、最高 92vh，放不下在里面滚；里面的改动点「确认」才生效。
 * 界面文字一律不可选中（按钮、标题、底部按钮条）；中间的内容区不加——里面可能有输入框，不可选中的祖先会让输入框里的字选不中。
 */
import type { ReactNode } from 'react'
import { Check, Loader2, X } from 'lucide-react'
import { isNotNil } from 'es-toolkit/predicate'
import { Button } from '@shadcn/components/ui/button.tsx'
import { Dialog, DialogContent, DialogHeader, DialogTitle } from '@shadcn/components/ui/dialog.tsx'
import { cn } from '@shadcn/lib/utils.ts'

interface I_CoverConfigDialogProps {
  isOpen: boolean
  onOpenChange: (isOpen: boolean) => void
  children: ReactNode
}

export function CoverConfigDialog({ isOpen, onOpenChange, children }: I_CoverConfigDialogProps) {
  return (
    <Dialog open={isOpen} onOpenChange={onOpenChange}>
      <DialogContent aria-describedby={undefined} className="max-h-[92vh] w-[96vw] max-w-6xl overflow-y-auto">
        <DialogHeader>
          <DialogTitle className="select-none">配置封面图</DialogTitle>
        </DialogHeader>
        <div className="space-y-5">{children}</div>
      </DialogContent>
    </Dialog>
  )
}

interface I_CoverConfigDialogFooterProps {
  /** 左下的「移除封面」；不给就没有这个按钮 */
  onRemove?: () => void
  isRemoveDisabled?: boolean
  onCancel: () => void
  onConfirm: () => void
  isConfirmDisabled?: boolean
}

/** 底部：左「移除封面」，右「取消」「确认」（等宽 min-w-24） */
export function CoverConfigDialogFooter({ onRemove, isRemoveDisabled, onCancel, onConfirm, isConfirmDisabled }: I_CoverConfigDialogFooterProps) {
  return (
    <div className="flex select-none items-center justify-between gap-2 pt-1">
      {isNotNil(onRemove)
        ? <Button variant="outline" className="min-w-24" onClick={onRemove} disabled={isRemoveDisabled}>移除封面</Button>
        : <span />}
      <div className="flex gap-2">
        <Button variant="outline" className="min-w-24" onClick={onCancel}>取消</Button>
        <Button className="min-w-24" onClick={onConfirm} disabled={isConfirmDisabled}>确认</Button>
      </div>
    </div>
  )
}

/** 来源那一行右端的状态：空闲、验证中、加载成功（带原图尺寸）、加载失败 */
export interface I_CoverSourceStatus {
  state: 'idle' | 'loading' | 'ok' | 'error'
  w?: number
  h?: number
}

interface I_CoverSourceRowProps {
  /** 左侧标签块里的话 */
  label: string
  /** 中间的输入区（无边框，跟着行高） */
  children: ReactNode
  status: I_CoverSourceStatus
  /** 标红并换一句提示（地址不合规时） */
  isInvalid?: boolean
  invalidText?: string
}

/** 来源那一行：左 muted 标签块 + 中间输入区 + 右侧状态块（与左标签块镜像对称） */
export function CoverSourceRow({ label, children, status, isInvalid, invalidText }: I_CoverSourceRowProps) {
  return (
    <div
      className={cn(
        'flex h-8 items-stretch overflow-hidden rounded-md border bg-background shadow-xs transition-[color,box-shadow] focus-within:border-ring focus-within:ring-[3px] focus-within:ring-ring/50 dark:bg-input/30',
        isInvalid ? 'border-destructive' : 'border-input',
      )}
    >
      <span className="flex w-20 shrink-0 items-center justify-center border-r border-input bg-muted text-xs text-muted-foreground select-none">
        {label}
      </span>
      {children}
      <div className="flex shrink-0 select-none items-center gap-1 border-l border-input bg-muted px-2.5 text-xs">
        {isInvalid ? (
          <><X className="size-3.5 text-destructive" /><span className="text-destructive">{invalidText}</span></>
        ) : status.state === 'loading' ? (
          <><Loader2 className="size-3.5 animate-spin" /><span className="text-muted-foreground">验证中</span></>
        ) : status.state === 'ok' ? (
          <><Check className="size-3.5 text-primary" /><span className="font-mono text-[11px] text-primary" style={{ fontFamily: 'var(--expub-code-font-family)' }}>{status.w} × {status.h}</span></>
        ) : status.state === 'error' ? (
          <><X className="size-3.5 text-destructive" /><span className="text-destructive">加载失败</span></>
        ) : (
          <span className="font-mono text-[11px] text-muted-foreground/50" style={{ fontFamily: 'var(--expub-code-font-family)' }}>— × —</span>
        )}
      </div>
    </div>
  )
}
