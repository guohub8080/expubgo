/** @jsxImportSource react */
/**
 * 翻页：上一页 / 下一页 + 页码（首尾常驻，中间是当前页附近三页，其余折成省略号）。
 * 素材库页顶部（紧凑，不带数字）与底部（带数字）各放一个，翻到哪一页两边同步。
 * 取数途中不禁用：连点几下以最后一次为准，路上的页不等。
 */
import { ChevronLeft, ChevronRight } from 'lucide-react'
import { cn } from '@shadcn/lib/utils.ts'
import { pagerItems } from '../utils'

interface I_MaterialPagerProps {
  page: number
  totalPages: number
  onPage: (page: number) => void
  /** 底部那个带页码数字；顶部那个只留前后翻与「当前 / 总数」 */
  isShowNumbers: boolean
}

const PAGER_BUTTON = 'inline-flex h-7 min-w-7 items-center justify-center rounded-md text-xs text-muted-foreground transition-colors duration-200 hover:bg-foreground/5 hover:text-foreground disabled:pointer-events-none disabled:opacity-40'

export default function MaterialPager({ page, totalPages, onPage, isShowNumbers }: I_MaterialPagerProps) {
  const goTo = (target: number) => {
    if (target !== page && target >= 1 && target <= totalPages) onPage(target)
  }

  return (
    <nav aria-label="素材分页" className="flex items-center gap-0.5">
      <button type="button" aria-label="上一页" title="上一页" disabled={page <= 1} onClick={() => goTo(page - 1)} className={PAGER_BUTTON}>
        <ChevronLeft className="size-4" />
      </button>
      {isShowNumbers
        ? pagerItems({ page, totalPages }).map((item, index) => (item === 'gap' ? (
            <span key={`gap-${index}`} aria-hidden className="px-1 text-xs text-muted-foreground">…</span>
          ) : (
            <button
              key={item}
              type="button"
              aria-current={item === page ? 'page' : undefined}
              onClick={() => goTo(item)}
              className={cn(PAGER_BUTTON, 'min-w-7 px-1.5 font-mono tabular-nums', item === page && 'bg-primary font-medium text-white hover:bg-primary hover:text-white')}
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
        <ChevronRight className="size-4" />
      </button>
    </nav>
  )
}
