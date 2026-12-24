"use client";

import * as React from "react";
import { Dialog as DialogPrimitive } from "@base-ui/react/dialog";
import { mergeProps } from "@base-ui/react/merge-props";
import { useRender } from "@base-ui/react/use-render";
import { isFunction, isNotNil } from "es-toolkit/predicate";
import { XIcon } from "lucide-react";
import { resolveAsChildRender } from "@shadcn/lib/render-as-child";
import { cn } from "@shadcn/lib/utils";
import { Button } from "@shadcn/components/ui/button";
import { ScrollArea } from "@shadcn/components/ui/scroll-area";

export const DialogCreateHandle: typeof DialogPrimitive.createHandle =
  DialogPrimitive.createHandle;

export const Dialog: typeof DialogPrimitive.Root = DialogPrimitive.Root;
export const DialogPortal: typeof DialogPrimitive.Portal =
  DialogPrimitive.Portal;

export interface DialogTriggerProps
  extends Omit<DialogPrimitive.Trigger.Props, "ref"> {
  asChild?: boolean;
}

export const DialogTrigger = React.forwardRef<
  HTMLButtonElement,
  DialogTriggerProps
>(({ asChild = false, render, children, nativeButton, ...props }, ref) => {
  const resolved = resolveAsChildRender({ asChild, children, render });

  return (
    <DialogPrimitive.Trigger
      ref={ref}
      data-slot="dialog-trigger"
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
    </DialogPrimitive.Trigger>
  );
});
DialogTrigger.displayName = "DialogTrigger";

export interface DialogCloseProps extends DialogPrimitive.Close.Props {
  asChild?: boolean;
}

export const DialogClose = React.forwardRef<
  HTMLButtonElement,
  DialogCloseProps
>(({ asChild = false, render, children, nativeButton, ...props }, ref) => {
  const resolved = resolveAsChildRender({ asChild, children, render });

  return (
    <DialogPrimitive.Close
      ref={ref}
      data-slot="dialog-close"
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
    </DialogPrimitive.Close>
  );
});
DialogClose.displayName = "DialogClose";

export const DialogBackdrop = React.forwardRef<
  HTMLDivElement,
  DialogPrimitive.Backdrop.Props
>(({ className, ...props }, ref) => (
  <DialogPrimitive.Backdrop
    ref={ref}
    className={cn(
      "fixed inset-0 z-70 bg-black/40 backdrop-blur-[2px] transition-opacity duration-200 data-ending-style:opacity-0 data-starting-style:opacity-0 motion-reduce:transition-none",
      className,
    )}
    data-slot="dialog-overlay"
    {...props}
  />
));
DialogBackdrop.displayName = "DialogOverlay";

export function DialogViewport({
  className,
  ...props
}: DialogPrimitive.Viewport.Props): React.ReactElement {
  return (
    <DialogPrimitive.Viewport
      className={cn(
        "fixed inset-0 z-70 grid grid-rows-[1fr_auto_3fr] justify-items-center overflow-y-auto p-4",
        className,
      )}
      data-slot="dialog-viewport"
      {...props}
    />
  );
}

export interface DialogContentProps extends DialogPrimitive.Popup.Props {
  showClose?: boolean;
  showCloseButton?: boolean;
  onOpenAutoFocus?: (event: Event) => void;
  closeProps?: DialogPrimitive.Close.Props;
  portalProps?: DialogPrimitive.Portal.Props;
}

export const DialogPopup = React.forwardRef<HTMLDivElement, DialogContentProps>(
  (
    {
      className,
      children,
      showClose,
      showCloseButton = true,
      initialFocus,
      onOpenAutoFocus,
      closeProps,
      portalProps,
      ...props
    },
    ref,
  ) => {
    const isShowClose = isNotNil(showClose) ? showClose : showCloseButton;

    const resolvedInitialFocus: DialogPrimitive.Popup.Props["initialFocus"] =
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
      <DialogPortal {...portalProps}>
        <DialogBackdrop />
        <DialogViewport>
          <DialogPrimitive.Popup
            ref={ref}
            className={cn(
              "relative row-start-2 flex max-h-[min(88dvh,46rem)] min-h-0 w-full max-w-lg flex-col gap-4 overflow-y-auto rounded-2xl border border-border bg-popover bg-clip-padding p-5 text-popover-foreground shadow-xl/15 outline-none transition-[scale,opacity,translate] duration-200 ease-out",
              "has-[[data-slot=dialog-panel]]:gap-0 has-[[data-slot=dialog-panel]]:overflow-hidden has-[[data-slot=dialog-panel]]:p-0",
              "scale-[calc(1-0.04*var(--nested-dialogs,0))] data-nested-dialog-open:after:absolute data-nested-dialog-open:after:inset-0 data-nested-dialog-open:after:rounded-[inherit] data-nested-dialog-open:after:bg-black/8",
              "data-ending-style:scale-97 data-ending-style:opacity-0 data-starting-style:scale-97 data-starting-style:opacity-0 motion-reduce:transition-none",
              className,
            )}
            data-slot="dialog-content"
            initialFocus={resolvedInitialFocus}
            {...props}
          >
            {children}
            {isShowClose && (
              <DialogPrimitive.Close
                aria-label="关闭"
                className="absolute end-3 top-3"
                render={<Button size="icon-xs" variant="ghost" />}
                {...closeProps}
              >
                <XIcon />
              </DialogPrimitive.Close>
            )}
          </DialogPrimitive.Popup>
        </DialogViewport>
      </DialogPortal>
    );
  },
);
DialogPopup.displayName = "DialogContent";

export function DialogHeader({
  className,
  render,
  ...props
}: useRender.ComponentProps<"div">): React.ReactElement {
  const defaultProps = {
    className: cn(
      "flex flex-col gap-1.5 text-left in-[[data-slot=dialog-content]:has([data-slot=dialog-panel])]:px-5 in-[[data-slot=dialog-content]:has([data-slot=dialog-panel])]:pt-5 in-[[data-slot=dialog-content]:has([data-slot=dialog-panel])]:pb-3",
      className,
    ),
    "data-slot": "dialog-header",
  };

  return useRender({
    defaultTagName: "div",
    props: mergeProps<"div">(defaultProps, props),
    render,
  });
}

export const DialogTitle = React.forwardRef<
  HTMLHeadingElement,
  DialogPrimitive.Title.Props
>(({ className, ...props }, ref) => (
  <DialogPrimitive.Title
    ref={ref}
    className={cn(
      "pe-6 font-heading font-semibold text-base text-foreground leading-snug tracking-tight",
      className,
    )}
    data-slot="dialog-title"
    {...props}
  />
));
DialogTitle.displayName = "DialogTitle";

export const DialogDescription = React.forwardRef<
  HTMLParagraphElement,
  DialogPrimitive.Description.Props
>(({ className, ...props }, ref) => (
  <DialogPrimitive.Description
    ref={ref}
    className={cn("text-muted-foreground text-xs leading-relaxed", className)}
    data-slot="dialog-description"
    {...props}
  />
));
DialogDescription.displayName = "DialogDescription";

export function DialogPanel({
  className,
  scrollFade = true,
  render,
  ...props
}: useRender.ComponentProps<"div"> & {
  scrollFade?: boolean;
}): React.ReactElement {
  const defaultProps = {
    className: cn("px-5 py-3", className),
    "data-slot": "dialog-panel",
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

export function DialogFooter({
  className,
  variant = "default",
  render,
  ...props
}: useRender.ComponentProps<"div"> & {
  variant?: "default" | "bare";
}): React.ReactElement {
  const defaultProps = {
    className: cn(
      "flex flex-col-reverse items-stretch gap-2 sm:flex-row sm:items-center sm:justify-end",
      variant === "default"
        ? "in-[[data-slot=dialog-content]:has([data-slot=dialog-panel])]:border-border/70 in-[[data-slot=dialog-content]:has([data-slot=dialog-panel])]:border-t in-[[data-slot=dialog-content]:has([data-slot=dialog-panel])]:bg-muted/40 in-[[data-slot=dialog-content]:has([data-slot=dialog-panel])]:px-5 in-[[data-slot=dialog-content]:has([data-slot=dialog-panel])]:py-3.5"
        : "in-[[data-slot=dialog-content]:has([data-slot=dialog-panel])]:px-5 in-[[data-slot=dialog-content]:has([data-slot=dialog-panel])]:pt-2 in-[[data-slot=dialog-content]:has([data-slot=dialog-panel])]:pb-5",
      className,
    ),
    "data-slot": "dialog-footer",
  };

  return useRender({
    defaultTagName: "div",
    props: mergeProps<"div">(defaultProps, props),
    render,
  });
}

export {
  DialogPrimitive,
  DialogBackdrop as DialogOverlay,
  DialogPopup as DialogContent,
};
