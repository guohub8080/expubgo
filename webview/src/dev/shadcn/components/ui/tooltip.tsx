import * as React from "react"
import { Tooltip as TooltipPrimitive } from "@base-ui/react/tooltip"
import { defaultTo } from "es-toolkit/compat"

import { resolveAsChildRender } from "../../lib/render-as-child.ts"
import { cn } from "../../lib/utils.ts"

export interface TooltipProviderProps extends TooltipPrimitive.Provider.Props {
  delayDuration?: number
}

function TooltipProvider({
  delay,
  delayDuration = 0,
  ...props
}: TooltipProviderProps) {
  return (
    <TooltipPrimitive.Provider
      delay={defaultTo(delay, delayDuration)}
      {...props}
    />
  )
}

function Tooltip({ ...props }: TooltipPrimitive.Root.Props) {
  return (
    <TooltipProvider>
      <TooltipPrimitive.Root {...props} />
    </TooltipProvider>
  )
}

export interface TooltipTriggerProps extends TooltipPrimitive.Trigger.Props {
  asChild?: boolean
}

function TooltipTrigger({
  asChild = false,
  render,
  children,
  ...props
}: TooltipTriggerProps) {
  const resolved = resolveAsChildRender({ asChild, render, children })

  return (
    <TooltipPrimitive.Trigger
      data-slot="tooltip-trigger"
      render={resolved.render}
      {...props}
    >
      {resolved.children}
    </TooltipPrimitive.Trigger>
  )
}

export interface TooltipContentProps
  extends TooltipPrimitive.Popup.Props,
    Pick<
      TooltipPrimitive.Positioner.Props,
      "side" | "sideOffset" | "align" | "alignOffset"
    > {
  hidden?: boolean
}

function TooltipContent({
  className,
  side = "top",
  sideOffset = 6,
  align = "center",
  alignOffset = 0,
  hidden = false,
  children,
  ...props
}: TooltipContentProps) {
  if (hidden) return null

  return (
    <TooltipPrimitive.Portal>
      <TooltipPrimitive.Positioner
        side={side}
        sideOffset={sideOffset}
        align={align}
        alignOffset={alignOffset}
        className="z-50 outline-none"
      >
        <TooltipPrimitive.Popup
          data-slot="tooltip-content"
          className={cn(
            "bg-foreground text-background animate-in fade-in-0 zoom-in-95 data-[closed]:animate-out data-[closed]:fade-out-0 data-[closed]:zoom-out-95 data-[side=bottom]:slide-in-from-top-2 data-[side=left]:slide-in-from-right-2 data-[side=right]:slide-in-from-left-2 data-[side=top]:slide-in-from-bottom-2 z-50 w-fit origin-(--transform-origin) rounded-md px-3 py-1.5 text-xs text-balance",
            className
          )}
          {...props}
        >
          {children}
          <TooltipPrimitive.Arrow className="bg-foreground fill-foreground z-50 size-2.5 translate-y-[calc(-50%_-_2px)] rotate-45 rounded-[2px]" />
        </TooltipPrimitive.Popup>
      </TooltipPrimitive.Positioner>
    </TooltipPrimitive.Portal>
  )
}

export { Tooltip, TooltipTrigger, TooltipContent, TooltipProvider }
