/** @jsxImportSource react */
/**
 * 「贴封面」弹窗：封面只能用素材库里的图，这里贴的是从素材库复制出来的素材 id（可以连地址一起）。
 * 当前篇换封面、编排稿里的本地文章配封面，用的都是这一个。
 * 内容只在弹窗里活着：关掉就清空，下次打开重新贴。
 */
import { useEffect, useRef, useState } from 'react'
import { Link } from 'react-router'
import { Link2 } from 'lucide-react'
import { Button } from '@shadcn/components/ui/button.tsx'
import { Textarea } from '@shadcn/components/ui/textarea.tsx'
import {
  Dialog, DialogClose, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle,
} from '@shadcn/components/ui/dialog.tsx'
import { isNil } from 'es-toolkit/predicate'
import routerPaths from '@dev/router/paths.ts'
import { parseCoverPaste, type I_PastedCover } from './coverPaste'

interface I_PasteCoverDialogProps {
  isOpen: boolean
  onOpenChange: (isOpen: boolean) => void
  /** 用上了：素材 id 一定有；地址可能是空串（没给就只是看不到预览） */
  onApply: (cover: I_PastedCover) => void
}

export default function PasteCoverDialog({ isOpen, onOpenChange, onApply }: I_PasteCoverDialogProps) {
  return (
    <Dialog open={isOpen} onOpenChange={onOpenChange}>
      <DialogContent aria-describedby={undefined} className="max-w-lg">
        <PasteCoverForm
          onApply={(cover) => {
            onApply(cover)
            onOpenChange(false)
          }}
        />
      </DialogContent>
    </Dialog>
  )
}

/** 弹窗内容：贴进来 → 认出 id 与地址 → 用上 */
function PasteCoverForm({ onApply }: { onApply: (cover: I_PastedCover) => void }) {
  const [pasteDraft, setPasteDraft] = useState('')
  const pasteRef = useRef<HTMLTextAreaElement>(null)
  const parsed = parseCoverPaste(pasteDraft)

  // 输入框跟着内容长高，不出内部滚动条
  useEffect(() => {
    const element = pasteRef.current
    if (isNil(element)) return
    element.style.height = 'auto'
    element.style.height = `${element.scrollHeight}px`
  }, [pasteDraft])

  return (
    <>
      <DialogHeader>
        <DialogTitle className="flex items-center gap-1.5"><Link2 className="size-4" />贴封面</DialogTitle>
        <DialogDescription>
          封面只能用素材库里的图。去素材库点「复制地址 + ID」，贴到这里。
        </DialogDescription>
      </DialogHeader>
      <Textarea
        ref={pasteRef}
        autoFocus
        rows={2}
        value={pasteDraft}
        onChange={(event) => setPasteDraft(event.target.value)}
        placeholder={'ID: mORJhF8J2CCunpr…\nURL: https://mmbiz.qpic.cn/…'}
        aria-label="素材 ID"
        className="block w-full max-w-full min-h-0 resize-none py-1.5 font-mono text-xs leading-5 field-sizing-fixed"
      />
      <p className="text-[11px] leading-4 text-muted-foreground">
        {parsed.mediaId === ''
          ? '还没认出素材 ID。'
          : parsed.url === ''
            ? '认出了 ID。没给地址，看不到预览。'
            : '认出了 ID 和地址。'}
        <Link to={`/${routerPaths.wechatMaterial}`} className="ml-1 text-primary underline-offset-2 hover:underline">去素材库</Link>
      </p>
      <DialogFooter>
        <DialogClose asChild>
          <Button variant="outline">取消</Button>
        </DialogClose>
        <Button onClick={() => onApply(parsed)} disabled={parsed.mediaId === ''}>用这张图</Button>
      </DialogFooter>
    </>
  )
}
