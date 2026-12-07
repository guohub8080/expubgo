/** @jsxImportSource react */
/**
 * 翻页：上一页 / 下一页 + 页码（首尾常驻，中间是当前页附近三页，其余折成省略号）+ 跳页。
 * 素材库页顶部（紧凑，不带数字）与底部（带数字、带跳页）各放一个，翻到哪一页两边同步。
 * 每格都带边框、成一块实心按钮，不是浮在背景上的透明字；跳页那只在接受后按 1–总页数夹一次。
 * 取数途中不禁用：连点几下以最后一次为准，路上的页不等。
 */
import { useEffect, useState } from 'react'
import { ChevronLeft, ChevronRight, CornerDownLeft } from 'lucide-react'
import { Input } from '@shadcn/components/ui/input.tsx'
import { cn } from '@shadcn/lib/utils.ts'
import { pagerItems } from '../utils'

interface I_MaterialPagerProps {
  page: number
  totalPages: number
  onPage: (page: number) => void
  /** 底部那个带页码数字与跳页；顶部那个只留前后翻与「当前 / 总数」 */
  isShowNumbers: boolean
}

const PAGER_BUTTON = 'inline-flex h-7 min-w-7 items-center justify-center rounded-md border border-border/70 bg-background px-1.5 text-xs text-foreground/70 shadow-xs transition-colors duration-200 hover:border-border hover:bg-accent hover:text-foreground disabled:pointer-events-none disabled:opacity-40'

export default function MaterialPager({ page, totalPages, onPage, isShowNumbers }: I_MaterialPagerProps) {
  const [jumpText, setJumpText] = useState(String(page))

  // 翻页（不管从哪儿发起的）都把输入框里的值跟回来，免得停在上一页的旧数字
  useEffect(() => {
    setJumpText(String(page))
  }, [page])

  const goTo = (target: number) => {
    if (target !== page && target >= 1 && target <= totalPages) onPage(target)
  }

  /** 跳页：空着或不是数字就还原；超界按首尾夹住 */
  const submitJump = () => {
    const parsed = Number.parseInt(jumpText, 10)
    if (Number.isNaN(parsed)) {
      setJumpText(String(page))
      return
    }
    const target = Math.min(totalPages, Math.max(1, parsed))
    setJumpText(String(target))
    goTo(target)
  }

  return (
    <nav aria-label="素材分页" className="flex flex-wrap items-center gap-2">
      <div className="flex select-none items-center gap-1">
        <button type="button" aria-label="上一页" title="上一页" disabled={page <= 1} onClick={() => goTo(page - 1)} className={PAGER_BUTTON}>
          <ChevronLeft className="size-3.5" />
        </button>
        {isShowNumbers
          ? pagerItems({ page, totalPages }).map((item, index) => (item === 'gap' ? (
              <span key={`gap-${index}`} aria-hidden className="px-0.5 text-xs text-muted-foreground">…</span>
            ) : (
              <button
                key={item}
                type="button"
                aria-current={item === page ? 'page' : undefined}
                onClick={() => goTo(item)}
                className={cn(
                  PAGER_BUTTON,
                  'font-mono tabular-nums',
                  item === page && 'border-primary bg-primary font-medium text-white shadow-none hover:border-primary hover:bg-primary hover:text-white',
                )}
              >
                {item}
              </button>
            )))
          : (
            <span className="px-1.5 font-mono text-xs tabular-nums text-muted-foreground">
              <span className="font-medium text-foreground">{page}</span> / {totalPages}
            </span>
          )}
        <button type="button" aria-label="下一页" title="下一页" disabled={page >= totalPages} onClick={() => goTo(page + 1)} className={PAGER_BUTTON}>
          <ChevronRight className="size-3.5" />
        </button>
      </div>

      {isShowNumbers && (
        <form
          className="flex items-center gap-1 text-[11px] text-muted-foreground"
          onSubmit={(event) => {
            event.preventDefault()
            submitJump()
          }}
        >
          <span className="select-none">跳至</span>
          <Input
            value={jumpText}
            onChange={(event) => setJumpText(event.target.value.replace(/[^\d]/g, ''))}
            onBlur={submitJump}
            inputMode="numeric"
            aria-label="跳到的页码"
            className="h-7 w-11 px-1 text-center font-mono text-xs tabular-nums"
          />
          <button type="submit" aria-label="跳到这一页" title="跳到这一页" className={cn(PAGER_BUTTON, 'px-1')}>
            <CornerDownLeft className="size-3.5" />
          </button>
        </form>
      )}
    </nav>
  )
}
