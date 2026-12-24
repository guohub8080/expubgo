"use client";

import * as React from "react";
import { Popover as PopoverPrimitive } from "@base-ui/react/popover";
import { isFunction, isNotNil } from "es-toolkit/predicate";
import { resolveAsChildRender } from "@shadcn/lib/render-as-child";
import { cn } from "@shadcn/lib/utils";

export const PopoverCreateHandle: typeof PopoverPrimitive.createHandle =
  PopoverPrimitive.createHandle;

export const Popover: typeof PopoverPrimitive.Root = PopoverPrimitive.Root;

export interface PopoverTriggerProps
  extends Omit<PopoverPrimitive.Trigger.Props, "ref"> {
  asChild?: boolean;
}

export const PopoverTrigger = React.forwardRef<
  HTMLButtonElement,
  PopoverTriggerProps
>(({ asChild = false, render, children, nativeButton, ...props }, ref) => {
  const resolved = resolveAsChildRender({ asChild, children, render });

  return (
    <PopoverPrimitive.Trigger
      ref={ref}
      data-slot="popover-trigger"
      nativeButton={
        isNotNil(nativeButton)
          ? nativeButton
          : resolved.isIntrinsicNonButton
            ? false
            : void 0
      }
      render={resolved.render}
      {...props}
    >
      {resolved.children}
    </PopoverPrimitive.Trigger>
  );
});
PopoverTrigger.displayName = "PopoverTrigger";

export interface PopoverContentProps
  extends PopoverPrimitive.Popup.Props,
    Pick<
      PopoverPrimitive.Positioner.Props,
      | "align"
      | "alignOffset"
      | "side"
      | "sideOffset"
      | "anchor"
      | "collisionPadding"
    > {
  portalProps?: PopoverPrimitive.Portal.Props;
  onOpenAutoFocus?: (event: Event) => void;
  onFocusOutside?: (event: Event) => void;
}

export const PopoverPopup = React.forwardRef<
  HTMLDivElement,
  PopoverContentProps
>(
  (
    {
      children,
      className,
      side = "bottom",
      align = "center",
      sideOffset = 6,
      alignOffset = 0,
      anchor,
      collisionPadding,
      portalProps,
      initialFocus,
      onOpenAutoFocus,
      onFocusOutside: _onFocusOutside,
      ...props
    },
    ref,
  ) => {
    const resolvedInitialFocus: PopoverPrimitive.Popup.Props["initialFocus"] =
      isNotNil(initialFocus)
        ? initialFocus
        : isFunction(onOpenAutoFocus)
          ? () => {
              const event = new Event("openAutoFocus", { cancelable: true });
              onOpenAutoFocus(event);
              return !event.defaultPrevented;
            }
          : void 0;

    return (
      <PopoverPrimitive.Portal {...portalProps}>
        <PopoverPrimitive.Positioner
          align={align}
          alignOffset={alignOffset}
          anchor={anchor}
          className="z-80 max-w-(--available-width) outline-none"
          collisionPadding={collisionPadding}
          data-slot="popover-positioner"
          side={side}
          sideOffset={sideOffset}
        >
          <PopoverPrimitive.Popup
            ref={ref}
            className={cn(
              "relative w-72 origin-(--transform-origin) rounded-xl border border-border bg-popover bg-clip-padding p-4 text-popover-foreground text-sm shadow-lg/12 outline-none transition-[transform,scale,opacity] duration-150 ease-out",
              "data-ending-style:scale-97 data-ending-style:opacity-0 data-starting-style:scale-97 data-starting-style:opacity-0 motion-reduce:transition-none",
              className,
            )}
            data-slot="popover-content"
            initialFocus={resolvedInitialFocus}
            {...props}
          >
            {children}
          </PopoverPrimitive.Popup>
        </PopoverPrimitive.Positioner>
      </PopoverPrimitive.Portal>
    );
  },
);
PopoverPopup.displayName = "PopoverContent";

export function PopoverTitle({
  className,
  ...props
}: PopoverPrimitive.Title.Props): React.ReactElement {
  return (
    <PopoverPrimitive.Title
      className={cn("font-heading font-semibold text-sm", className)}
      data-slot="popover-title"
      {...props}
    />
  );
}

export function PopoverDescription({
  className,
  ...props
}: PopoverPrimitive.Description.Props): React.ReactElement {
  return (
    <PopoverPrimitive.Description
      className={cn("text-muted-foreground text-xs leading-relaxed", className)}
      data-slot="popover-description"
      {...props}
    />
  );
}

export const PopoverArrow = React.forwardRef<
  HTMLDivElement,
  PopoverPrimitive.Arrow.Props
>(({ className, ...props }, ref) => (
  <PopoverPrimitive.Arrow
    ref={ref}
    className={cn("fill-border", className)}
    data-slot="popover-arrow"
    {...props}
  />
));
PopoverArrow.displayName = "PopoverArrow";

export const PopoverClose: typeof PopoverPrimitive.Close =
  PopoverPrimitive.Close;

export { PopoverPrimitive, PopoverPopup as PopoverContent };
