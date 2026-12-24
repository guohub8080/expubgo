/** @jsxImportSource react */
/**
 * 翻页：上一页 / 下一页 + 页码（首尾常驻，中间是当前页附近三页，其余折成省略号）+ 跳页。
 * 素材库页顶部（紧凑，不带数字）与底部（带数字、带跳页）各放一个，翻到哪一页两边同步。
 * 自动继承外层 ToolbarRow 的高度档位（默认 32px `sm`），保证与同行分类切换和搜索框像素级对齐。
 */
import { useEffect, useState } from 'react'
import { ChevronLeft, ChevronRight, CornerDownLeft } from 'lucide-react'
import { Button } from '@shadcn/components/ui/button.tsx'
import { Input } from '@shadcn/components/ui/input.tsx'
import { useResolvedControlSize } from '@shadcn/lib/control-size.tsx'
import { pagerItems } from '../utils'

interface I_MaterialPagerProps {
  page: number
  totalPages: number
  onPage: (page: number) => void
  /** 底部那个带页码数字与跳页；顶部那个只留前后翻与「当前 / 总数」 */
  isShowNumbers: boolean
}

export default function MaterialPager({ page, totalPages, onPage, isShowNumbers }: I_MaterialPagerProps) {
  const [jumpText, setJumpText] = useState(String(page))
  const controlSize = useResolvedControlSize(void 0, 'sm')
  const iconBtnSize = controlSize === 'xs' ? 'icon-xs' : 'icon-sm'
  const pageBtnSize = controlSize === 'xs' ? 'xs' : 'sm'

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
        <Button
          variant="outline"
          size={iconBtnSize}
          aria-label="上一页"
          title="上一页"
          disabled={page <= 1}
          onClick={() => goTo(page - 1)}
        >
          <ChevronLeft className="size-3.5" />
        </Button>
        {isShowNumbers
          ? pagerItems({ page, totalPages }).map((item, index) =>
              item === 'gap' ? (
                <span key={`gap-${index}`} aria-hidden className="px-1 text-xs text-muted-foreground">
                  …
                </span>
              ) : (
                <Button
                  key={item}
                  variant={item === page ? 'default' : 'outline'}
                  size={pageBtnSize}
                  aria-current={item === page ? 'page' : void 0}
                  onClick={() => goTo(item)}
                  className="min-w-8 px-2 font-mono tabular-nums"
                >
                  {item}
                </Button>
              ),
            )
          : (
            <span className="inline-flex h-8 items-center rounded-lg border border-input bg-control px-2.5 font-mono text-xs text-muted-foreground tabular-nums shadow-xs/5">
              <span className="font-medium text-foreground">{page}</span>
              <span className="mx-1 opacity-50">/</span>
              <span>{totalPages}</span>
            </span>
          )}
        <Button
          variant="outline"
          size={iconBtnSize}
          aria-label="下一页"
          title="下一页"
          disabled={page >= totalPages}
          onClick={() => goTo(page + 1)}
        >
          <ChevronRight className="size-3.5" />
        </Button>
      </div>

      {isShowNumbers && (
        <form
          className="flex items-center gap-1.5 text-xs text-muted-foreground"
          onSubmit={(event) => {
            event.preventDefault()
            submitJump()
          }}
        >
          <span className="select-none">跳至</span>
          <Input
            size={controlSize}
            value={jumpText}
            onChange={(event) => setJumpText(event.target.value.replace(/[^\d]/g, ''))}
            onBlur={submitJump}
            inputMode="numeric"
            aria-label="跳到的页码"
            className="w-12 px-1.5 text-center font-mono text-xs tabular-nums"
          />
          <Button
            type="submit"
            variant="outline"
            size={iconBtnSize}
            aria-label="跳到这一页"
            title="跳到这一页"
          >
            <CornerDownLeft className="size-3.5" />
          </Button>
        </form>
      )}
    </nav>
  )
}
