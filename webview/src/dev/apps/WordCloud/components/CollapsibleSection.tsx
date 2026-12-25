/**
 * 词云工作台可折叠分组容器（基于 coss Base UI Accordion + Badge）：
 * 折叠态右侧直接显示当前生效参数摘要，避免长列表视觉过载。
 */
import type { ReactNode } from 'react'
import { isNotNil } from 'es-toolkit/predicate'
import {
  Accordion,
  AccordionItem,
  AccordionPanel,
  AccordionTrigger,
} from '@shadcn/components/ui/accordion.tsx'
import { Badge } from '@shadcn/components/ui/badge.tsx'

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
  return (
    <Accordion
      defaultValue={defaultOpen ? ['section'] : []}
      className="border-b border-border/60 last:border-b-0"
    >
      <AccordionItem value="section" className="border-b-0">
        <AccordionTrigger className="h-10 items-center px-3.5 py-0 text-xs font-semibold hover:bg-muted/40 hover:no-underline">
          <span>{title}</span>
          {isNotNil(summary) && (
            <Badge
              variant="secondary"
              size="sm"
              className="ml-auto mr-1.5 max-w-36 truncate font-normal text-muted-foreground"
            >
              {summary}
            </Badge>
          )}
        </AccordionTrigger>
        <AccordionPanel className="space-y-3 px-3.5 pt-1 pb-3.5 text-foreground">
          {children}
        </AccordionPanel>
      </AccordionItem>
    </Accordion>
  )
}
