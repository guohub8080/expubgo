"use client";

import * as React from "react";
import { Tooltip as TooltipPrimitive } from "@base-ui/react/tooltip";
import { defaultTo } from "es-toolkit/compat";
import { resolveAsChildRender } from "@shadcn/lib/render-as-child";
import { cn } from "@shadcn/lib/utils";

export const TooltipCreateHandle: typeof TooltipPrimitive.createHandle =
  TooltipPrimitive.createHandle;

export interface TooltipProviderProps extends TooltipPrimitive.Provider.Props {
  delayDuration?: number;
}

export function TooltipProvider({
  delay,
  delayDuration = 0,
  ...props
}: TooltipProviderProps): React.ReactElement {
  return (
    <TooltipPrimitive.Provider
      delay={defaultTo(delay, delayDuration)}
      {...props}
    />
  );
}

export function Tooltip(props: TooltipPrimitive.Root.Props): React.ReactElement {
  return (
    <TooltipProvider>
      <TooltipPrimitive.Root {...props} />
    </TooltipProvider>
  );
}

export interface TooltipTriggerProps extends TooltipPrimitive.Trigger.Props {
  asChild?: boolean;
}

export function TooltipTrigger({
  asChild = false,
  render,
  children,
  ...props
}: TooltipTriggerProps): React.ReactElement {
  const resolved = resolveAsChildRender({ asChild, children, render });

  return (
    <TooltipPrimitive.Trigger
      data-slot="tooltip-trigger"
      render={resolved.render}
      {...props}
    >
      {resolved.children}
    </TooltipPrimitive.Trigger>
  );
}

export interface TooltipContentProps
  extends TooltipPrimitive.Popup.Props,
    Pick<
      TooltipPrimitive.Positioner.Props,
      "side" | "sideOffset" | "align" | "alignOffset" | "anchor"
    > {
  hidden?: boolean;
  portalProps?: TooltipPrimitive.Portal.Props;
}

export function TooltipPopup({
  className,
  align = "center",
  alignOffset = 0,
  sideOffset = 6,
  side = "top",
  anchor,
  hidden = false,
  children,
  portalProps,
  ...props
}: TooltipContentProps): React.ReactElement | null {
  if (hidden) return null;

  return (
    <TooltipPrimitive.Portal {...portalProps}>
      <TooltipPrimitive.Positioner
        align={align}
        alignOffset={alignOffset}
        anchor={anchor}
        className="z-90 max-w-(--available-width) outline-none data-instant:transition-none"
        data-slot="tooltip-positioner"
        side={side}
        sideOffset={sideOffset}
      >
        <TooltipPrimitive.Popup
          className={cn(
            "relative flex w-fit max-w-xs origin-(--transform-origin) items-center gap-1.5 text-balance rounded-md border border-border bg-popover px-2.5 py-1 text-popover-foreground text-xs shadow-md/10 outline-none transition-[transform,scale,opacity] duration-150 ease-out",
            "data-ending-style:scale-96 data-ending-style:opacity-0 data-starting-style:scale-96 data-starting-style:opacity-0 data-instant:transition-none motion-reduce:transition-none",
            className,
          )}
          data-slot="tooltip-content"
          {...props}
        >
          {children}
        </TooltipPrimitive.Popup>
      </TooltipPrimitive.Positioner>
    </TooltipPrimitive.Portal>
  );
}

export { TooltipPrimitive, TooltipPopup as TooltipContent };
