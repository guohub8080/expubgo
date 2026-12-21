/**
 * 词云工作台可折叠分组容器（纯 shadcn Button + Badge）：
 * 折叠态右侧直接显示当前生效参数摘要，避免长列表视觉过载。
 */
import type { ReactNode } from 'react'
import { useState } from 'react'
import { ChevronDown } from 'lucide-react'
import { isNotNil } from 'es-toolkit/predicate'
import { Badge } from '@shadcn/components/ui/badge'
import { Button } from '@shadcn/components/ui/button'

interface CollapsibleSectionProps {
  title: string
  summary?: ReactNode
  defaultOpen?: boolean
  children: ReactNode
}

export function CollapsibleSection({
  title,
  summary,
  defaultOpen = true,
  children,
}: CollapsibleSectionProps) {
  const [isOpen, setIsOpen] = useState(defaultOpen)

  return (
    <div className="border-b border-border/60 last:border-b-0">
      <Button
        type="button"
        variant="ghost"
        onClick={() => setIsOpen((prev) => !prev)}
        className="w-full h-10 px-3.5 rounded-none justify-between font-medium hover:bg-muted/40"
      >
        <span className="text-xs font-semibold text-foreground">{title}</span>
        <span className="flex items-center gap-1.5 min-w-0">
          {isNotNil(summary) && (
            <Badge
              variant="secondary"
              className="h-5 px-1.5 text-[10px] font-normal text-muted-foreground max-w-36 truncate"
            >
              {summary}
            </Badge>
          )}
          <ChevronDown
            className={`size-3.5 text-muted-foreground transition-transform duration-150 ${
              isOpen ? 'rotate-180' : ''
            }`}
          />
        </span>
      </Button>
      {isOpen && <div className="px-3.5 pb-3.5 pt-1 space-y-3">{children}</div>}
    </div>
  )
}
