import * as React from "react"
import { Popover as PopoverPrimitive } from "@base-ui/react/popover"
import { isFunction, isNotNil } from "es-toolkit/predicate"

import { resolveAsChildRender } from "../../lib/render-as-child.ts"
import { cn } from "../../lib/utils.ts"

const Popover = PopoverPrimitive.Root

export interface PopoverTriggerProps
  extends Omit<PopoverPrimitive.Trigger.Props, "ref"> {
  asChild?: boolean
}

const PopoverTrigger = React.forwardRef<HTMLButtonElement, PopoverTriggerProps>(
  ({ asChild = false, render, children, nativeButton, ...props }, ref) => {
    const resolved = resolveAsChildRender({ asChild, render, children })

    return (
      <PopoverPrimitive.Trigger
        ref={ref}
        data-slot="popover-trigger"
        render={resolved.render}
        nativeButton={
          isNotNil(nativeButton)
            ? nativeButton
            : resolved.isIntrinsicNonButton
            ? false
            : void 0
        }
        {...props}
      >
        {resolved.children}
      </PopoverPrimitive.Trigger>
    )
  }
)
PopoverTrigger.displayName = "PopoverTrigger"

export interface PopoverContentProps
  extends PopoverPrimitive.Popup.Props,
    Pick<
      PopoverPrimitive.Positioner.Props,
      "align" | "alignOffset" | "side" | "sideOffset" | "collisionPadding"
    > {
  onOpenAutoFocus?: (event: Event) => void
  onFocusOutside?: (event: Event) => void
}

const PopoverContent = React.forwardRef<HTMLDivElement, PopoverContentProps>(
  (
    {
      className,
      align = "center",
      alignOffset = 0,
      side = "bottom",
      sideOffset = 4,
      collisionPadding,
      initialFocus,
      onOpenAutoFocus,
      onFocusOutside: _onFocusOutside,
      ...props
    },
    ref
  ) => {
    const resolvedInitialFocus: PopoverPrimitive.Popup.Props["initialFocus"] =
      isNotNil(initialFocus)
        ? initialFocus
        : isFunction(onOpenAutoFocus)
        ? () => {
            const event = new Event("openAutoFocus", { cancelable: true })
            onOpenAutoFocus(event)
            return !event.defaultPrevented
          }
        : void 0

    return (
      <PopoverPrimitive.Portal>
        <PopoverPrimitive.Positioner
          align={align}
          alignOffset={alignOffset}
          side={side}
          sideOffset={sideOffset}
          collisionPadding={collisionPadding}
          className="z-50 outline-none"
        >
          <PopoverPrimitive.Popup
            ref={ref}
            data-slot="popover-content"
            initialFocus={resolvedInitialFocus}
            className={cn(
              "z-50 w-72 origin-(--transform-origin) rounded-md border bg-popover p-4 text-popover-foreground shadow-md outline-none data-[open]:animate-in data-[closed]:animate-out data-[closed]:fade-out-0 data-[open]:fade-in-0 data-[closed]:zoom-out-95 data-[open]:zoom-in-95 data-[side=bottom]:slide-in-from-top-2 data-[side=left]:slide-in-from-right-2 data-[side=right]:slide-in-from-left-2 data-[side=top]:slide-in-from-bottom-2",
              className
            )}
            {...props}
          />
        </PopoverPrimitive.Positioner>
      </PopoverPrimitive.Portal>
    )
  }
)
PopoverContent.displayName = "PopoverContent"

const PopoverArrow = React.forwardRef<
  HTMLDivElement,
  PopoverPrimitive.Arrow.Props
>(({ className, ...props }, ref) => (
  <PopoverPrimitive.Arrow
    ref={ref}
    data-slot="popover-arrow"
    className={cn("fill-border", className)}
    {...props}
  />
))
PopoverArrow.displayName = "PopoverArrow"

export { Popover, PopoverTrigger, PopoverContent, PopoverArrow }
