"use client";

import * as React from "react";
import { Dialog as SheetPrimitive } from "@base-ui/react/dialog";
import { mergeProps } from "@base-ui/react/merge-props";
import { useRender } from "@base-ui/react/use-render";
import { isNotNil } from "es-toolkit/predicate";
import { XIcon } from "lucide-react";
import { resolveAsChildRender } from "@shadcn/lib/render-as-child";
import { cn } from "@shadcn/lib/utils";
import { Button } from "@shadcn/components/ui/button";
import { ScrollArea } from "@shadcn/components/ui/scroll-area";

export const Sheet: typeof SheetPrimitive.Root = SheetPrimitive.Root;
export const SheetPortal: typeof SheetPrimitive.Portal = SheetPrimitive.Portal;

export function SheetTrigger({
  asChild = false,
  render,
  children,
  nativeButton,
  ...props
}: SheetPrimitive.Trigger.Props & { asChild?: boolean }): React.ReactElement {
  const resolved = resolveAsChildRender({ asChild, children, render });

  return (
    <SheetPrimitive.Trigger
      data-slot="sheet-trigger"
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
    </SheetPrimitive.Trigger>
  );
}

export function SheetClose({
  asChild = false,
  render,
  children,
  nativeButton,
  ...props
}: SheetPrimitive.Close.Props & { asChild?: boolean }): React.ReactElement {
  const resolved = resolveAsChildRender({ asChild, children, render });

  return (
    <SheetPrimitive.Close
      data-slot="sheet-close"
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
    </SheetPrimitive.Close>
  );
}

export const SheetBackdrop = React.forwardRef<
  HTMLDivElement,
  SheetPrimitive.Backdrop.Props
>(({ className, ...props }, ref) => (
  <SheetPrimitive.Backdrop
    ref={ref}
    className={cn(
      "fixed inset-0 z-70 bg-black/40 backdrop-blur-[2px] transition-opacity duration-200 data-ending-style:opacity-0 data-starting-style:opacity-0 motion-reduce:transition-none",
      className,
    )}
    data-slot="sheet-overlay"
    {...props}
  />
));
SheetBackdrop.displayName = "SheetOverlay";

export function SheetViewport({
  className,
  side = "right",
  variant = "default",
  ...props
}: SheetPrimitive.Viewport.Props & {
  side?: "right" | "left" | "top" | "bottom";
  variant?: "default" | "inset";
}): React.ReactElement {
  return (
    <SheetPrimitive.Viewport
      className={cn(
        "fixed inset-0 z-70 grid",
        side === "bottom" && "grid-rows-[1fr_auto] pt-12",
        side === "top" && "grid-rows-[auto_1fr] pb-12",
        side === "left" && "flex justify-start",
        side === "right" && "flex justify-end",
        variant === "inset" && "sm:p-3",
        className,
      )}
      data-slot="sheet-viewport"
      {...props}
    />
  );
}

export function SheetPopup({
  className,
  children,
  showCloseButton = true,
  hideClose,
  side = "right",
  variant = "default",
  closeProps,
  portalProps,
  ...props
}: SheetPrimitive.Popup.Props & {
  showCloseButton?: boolean;
  hideClose?: boolean;
  side?: "right" | "left" | "top" | "bottom";
  variant?: "default" | "inset";
  closeProps?: SheetPrimitive.Close.Props;
  portalProps?: SheetPrimitive.Portal.Props;
}): React.ReactElement {
  const isShowClose = isNotNil(hideClose) ? !hideClose : showCloseButton;

  return (
    <SheetPortal {...portalProps}>
      <SheetBackdrop />
      <SheetViewport side={side} variant={variant}>
        <SheetPrimitive.Popup
          className={cn(
            "relative flex max-h-full min-h-0 w-full min-w-0 flex-col bg-popover bg-clip-padding text-popover-foreground shadow-xl/15 outline-none transition-[opacity,translate] duration-200 ease-out data-ending-style:opacity-0 data-starting-style:opacity-0 motion-reduce:transition-none",
            side === "bottom" &&
              "row-start-2 border-border border-t data-ending-style:translate-y-8 data-starting-style:translate-y-8",
            side === "top" &&
              "border-border border-b data-ending-style:-translate-y-8 data-starting-style:-translate-y-8",
            side === "left" &&
              "h-full w-[calc(100%-3rem)] max-w-md border-border border-e data-ending-style:-translate-x-8 data-starting-style:-translate-x-8",
            side === "right" &&
              "col-start-2 h-full w-[calc(100%-3rem)] max-w-md border-border border-s data-ending-style:translate-x-8 data-starting-style:translate-x-8",
            variant === "inset" && "sm:rounded-2xl sm:border",
            className,
          )}
          data-side={side}
          data-slot="sheet-content"
          {...props}
        >
          {children}
          {isShowClose && (
            <SheetPrimitive.Close
              aria-label="关闭"
              className="absolute end-3 top-3"
              render={<Button size="icon-xs" variant="ghost" />}
              {...closeProps}
            >
              <XIcon />
            </SheetPrimitive.Close>
          )}
        </SheetPrimitive.Popup>
      </SheetViewport>
    </SheetPortal>
  );
}

export function SheetHeader({
  className,
  render,
  ...props
}: useRender.ComponentProps<"div">): React.ReactElement {
  const defaultProps = {
    className: cn("flex flex-col gap-1.5 px-5 pt-5 pb-3", className),
    "data-slot": "sheet-header",
  };

  return useRender({
    defaultTagName: "div",
    props: mergeProps<"div">(defaultProps, props),
    render,
  });
}

export function SheetTitle({
  className,
  ...props
}: SheetPrimitive.Title.Props): React.ReactElement {
  return (
    <SheetPrimitive.Title
      className={cn(
        "pe-6 font-heading font-semibold text-base text-foreground leading-snug tracking-tight",
        className,
      )}
      data-slot="sheet-title"
      {...props}
    />
  );
}

export function SheetDescription({
  className,
  ...props
}: SheetPrimitive.Description.Props): React.ReactElement {
  return (
    <SheetPrimitive.Description
      className={cn("text-muted-foreground text-xs leading-relaxed", className)}
      data-slot="sheet-description"
      {...props}
    />
  );
}

export function SheetPanel({
  className,
  scrollFade = true,
  render,
  ...props
}: useRender.ComponentProps<"div"> & {
  scrollFade?: boolean;
}): React.ReactElement {
  const defaultProps = {
    className: cn("px-5 py-3", className),
    "data-slot": "sheet-panel",
  };

  return (
    <ScrollArea overscrollContain scrollFade={scrollFade}>
      {useRender({
        defaultTagName: "div",
        props: mergeProps<"div">(defaultProps, props),
        render,
      })}
    </ScrollArea>
  );
}

export function SheetFooter({
  className,
  render,
  ...props
}: useRender.ComponentProps<"div">): React.ReactElement {
  const defaultProps = {
    className: cn(
      "mt-auto flex flex-col-reverse gap-2 border-border/70 border-t bg-muted/40 px-5 py-3.5 sm:flex-row sm:justify-end",
      className,
    ),
    "data-slot": "sheet-footer",
  };

  return useRender({
    defaultTagName: "div",
    props: mergeProps<"div">(defaultProps, props),
    render,
  });
}

export {
  SheetPrimitive,
  SheetBackdrop as SheetOverlay,
  SheetPopup as SheetContent,
};
