/** @jsxImportSource react */
/**
 * 弹簧滑块 tab 栏 —— 社区风格（Radix Tabs + Motion layoutId）
 * 激活项带白色圆角滑块，spring 动画在 tab 间滑移；容器细边框半透明底。
 * 受控组件：value/onValueChange 由父级 Tabs 状态驱动（TabsPrimitive.Root 在父级）。
 */
import type { ReactNode } from 'react'
import * as TabsPrimitive from '@radix-ui/react-tabs'
import { motion } from 'motion/react'
import { cn } from '@shadcn/lib/utils.ts'

export interface CoverTabItem {
  value: string
  label: string
  icon: ReactNode
}

interface CoverTabsBarProps {
  value: string
  onValueChange: (value: string) => void
  tabs: CoverTabItem[]
}

const SPRING = { type: 'spring', bounce: 0.25, duration: 0.5 } as const

export const CoverTabsBar = ({ value, onValueChange, tabs }: CoverTabsBarProps) => {
  return (
    <div className="flex justify-center">
      <TabsPrimitive.List className="inline-flex items-center gap-1 rounded-full border border-border/60 bg-muted/50 p-1">
        {tabs.map((tab) => {
          const active = tab.value === value
          return (
            <TabsPrimitive.Trigger
              key={tab.value}
              value={tab.value}
              onClick={() => onValueChange(tab.value)}
              className={cn(
                'relative inline-flex items-center justify-center rounded-full px-4 py-1.5 text-sm text-muted-foreground',
                'transition-colors duration-200 hover:text-foreground',
                active && 'text-foreground',
              )}
            >
              {active && (
                <motion.span
                  layoutId="cover-tabs-pill"
                  transition={SPRING}
                  className="absolute inset-0 rounded-full bg-background shadow-sm ring-1 ring-border/50"
                />
              )}
              <span className="relative z-10 inline-flex items-center gap-1.5">
                {tab.icon}
                {tab.label}
              </span>
            </TabsPrimitive.Trigger>
          )
        })}
      </TabsPrimitive.List>
    </div>
  )
}
