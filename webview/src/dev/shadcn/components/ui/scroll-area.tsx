"use client";

import * as React from "react";
import { ScrollArea as ScrollAreaPrimitive } from "@base-ui/react/scroll-area";
import { cn } from "@shadcn/lib/utils";

export interface ScrollAreaProps extends ScrollAreaPrimitive.Root.Props {
  scrollFade?: boolean;
  scrollbarGutter?: boolean;
  fill?: boolean;
  clampContentMinWidth?: boolean;
  overscrollContain?: boolean;
}

export const ScrollArea = React.forwardRef<HTMLDivElement, ScrollAreaProps>(
  (
    {
      className,
      children,
      scrollFade = false,
      scrollbarGutter = false,
      fill = false,
      clampContentMinWidth = true,
      overscrollContain = false,
      ...props
    },
    ref,
  ) => {
    return (
      <ScrollAreaPrimitive.Root
        ref={ref}
        className={cn("relative size-full min-h-0 overflow-hidden", className)}
        data-slot="scroll-area"
        {...props}
      >
        <ScrollAreaPrimitive.Viewport
          className={cn(
            "h-full w-full rounded-[inherit] outline-none transition-shadow focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-1 focus-visible:ring-offset-background",
            overscrollContain &&
              "data-has-overflow-x:overscroll-x-contain data-has-overflow-y:overscroll-y-contain",
            scrollFade &&
              "mask-t-from-[calc(100%-min(var(--fade-size),var(--scroll-area-overflow-y-start)))] mask-b-from-[calc(100%-min(var(--fade-size),var(--scroll-area-overflow-y-end)))] mask-l-from-[calc(100%-min(var(--fade-size),var(--scroll-area-overflow-x-start)))] mask-r-from-[calc(100%-min(var(--fade-size),var(--scroll-area-overflow-x-end)))] [--fade-size:1.5rem]",
            scrollbarGutter &&
              "data-has-overflow-x:pb-2.5 data-has-overflow-y:pe-2.5",
          )}
          data-slot="scroll-area-viewport"
        >
          <ScrollAreaPrimitive.Content
            className={cn(fill && "size-full")}
            data-slot="scroll-area-content"
            style={clampContentMinWidth ? { minWidth: 0 } : void 0}
          >
            {children}
          </ScrollAreaPrimitive.Content>
        </ScrollAreaPrimitive.Viewport>
        <ScrollBar orientation="vertical" />
        <ScrollBar orientation="horizontal" />
        <ScrollAreaPrimitive.Corner data-slot="scroll-area-corner" />
      </ScrollAreaPrimitive.Root>
    );
  },
);
ScrollArea.displayName = "ScrollArea";

export const ScrollBar = React.forwardRef<
  HTMLDivElement,
  ScrollAreaPrimitive.Scrollbar.Props
>(({ className, orientation = "vertical", ...props }, ref) => {
  return (
    <ScrollAreaPrimitive.Scrollbar
      ref={ref}
      className={cn(
        "m-1 flex touch-none select-none opacity-0 transition-opacity delay-300 data-[orientation=horizontal]:h-1.5 data-[orientation=vertical]:w-1.5 data-[orientation=horizontal]:flex-col data-hovering:opacity-100 data-scrolling:opacity-100 data-hovering:delay-0 data-scrolling:delay-0 data-hovering:duration-100 data-scrolling:duration-100",
        className,
      )}
      data-slot="scroll-area-scrollbar"
      orientation={orientation}
      {...props}
    >
      <ScrollAreaPrimitive.Thumb
        className="relative flex-1 rounded-full bg-foreground/22"
        data-slot="scroll-area-thumb"
      />
    </ScrollAreaPrimitive.Scrollbar>
  );
});
ScrollBar.displayName = "ScrollBar";

export { ScrollAreaPrimitive };
