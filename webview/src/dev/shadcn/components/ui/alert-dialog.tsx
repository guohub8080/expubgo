"use client";

import * as React from "react";
import { AlertDialog as AlertDialogPrimitive } from "@base-ui/react/alert-dialog";
import { isNotNil } from "es-toolkit/predicate";
import { resolveAsChildRender } from "@shadcn/lib/render-as-child";
import { cn } from "@shadcn/lib/utils";
import {
  type ButtonProps,
  buttonVariants,
} from "@shadcn/components/ui/button";

export const AlertDialogCreateHandle: typeof AlertDialogPrimitive.createHandle =
  AlertDialogPrimitive.createHandle;

export const AlertDialog: typeof AlertDialogPrimitive.Root =
  AlertDialogPrimitive.Root;
export const AlertDialogPortal: typeof AlertDialogPrimitive.Portal =
  AlertDialogPrimitive.Portal;

export interface AlertDialogTriggerProps
  extends Omit<AlertDialogPrimitive.Trigger.Props, "ref"> {
  asChild?: boolean;
}

export const AlertDialogTrigger = React.forwardRef<
  HTMLButtonElement,
  AlertDialogTriggerProps
>(({ asChild = false, render, children, nativeButton, ...props }, ref) => {
  const resolved = resolveAsChildRender({ asChild, children, render });

  return (
    <AlertDialogPrimitive.Trigger
      ref={ref}
      data-slot="alert-dialog-trigger"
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
    </AlertDialogPrimitive.Trigger>
  );
});
AlertDialogTrigger.displayName = "AlertDialogTrigger";

export const AlertDialogBackdrop = React.forwardRef<
  HTMLDivElement,
  AlertDialogPrimitive.Backdrop.Props
>(({ className, ...props }, ref) => (
  <AlertDialogPrimitive.Backdrop
    ref={ref}
    className={cn(
      "fixed inset-0 z-70 bg-black/40 backdrop-blur-[2px] transition-opacity duration-200 data-ending-style:opacity-0 data-starting-style:opacity-0 motion-reduce:transition-none",
      className,
    )}
    data-slot="alert-dialog-overlay"
    {...props}
  />
));
AlertDialogBackdrop.displayName = "AlertDialogOverlay";

export function AlertDialogViewport({
  className,
  ...props
}: AlertDialogPrimitive.Viewport.Props): React.ReactElement {
  return (
    <AlertDialogPrimitive.Viewport
      className={cn(
        "fixed inset-0 z-70 grid grid-rows-[1fr_auto_3fr] justify-items-center overflow-y-auto p-4",
        className,
      )}
      data-slot="alert-dialog-viewport"
      {...props}
    />
  );
}

export const AlertDialogPopup = React.forwardRef<
  HTMLDivElement,
  AlertDialogPrimitive.Popup.Props & {
    portalProps?: AlertDialogPrimitive.Portal.Props;
  }
>(({ className, portalProps, ...props }, ref) => (
  <AlertDialogPortal {...portalProps}>
    <AlertDialogBackdrop />
    <AlertDialogViewport>
      <AlertDialogPrimitive.Popup
        ref={ref}
        className={cn(
          "relative row-start-2 flex w-full max-w-md flex-col gap-4 overflow-hidden rounded-2xl border border-border bg-popover bg-clip-padding p-5 text-popover-foreground shadow-xl/15 outline-none transition-[scale,opacity] duration-200 ease-out",
          "data-ending-style:scale-97 data-ending-style:opacity-0 data-starting-style:scale-97 data-starting-style:opacity-0 motion-reduce:transition-none",
          className,
        )}
        data-slot="alert-dialog-content"
        {...props}
      />
    </AlertDialogViewport>
  </AlertDialogPortal>
));
AlertDialogPopup.displayName = "AlertDialogContent";

export function AlertDialogHeader({
  className,
  ...props
}: React.ComponentProps<"div">): React.ReactElement {
  return (
    <div
      className={cn("flex flex-col gap-1.5 text-left", className)}
      data-slot="alert-dialog-header"
      {...props}
    />
  );
}

export function AlertDialogFooter({
  className,
  ...props
}: React.ComponentProps<"div">): React.ReactElement {
  return (
    <div
      className={cn(
        "flex flex-col-reverse gap-2 pt-1 sm:flex-row sm:justify-end",
        className,
      )}
      data-slot="alert-dialog-footer"
      {...props}
    />
  );
}

export const AlertDialogTitle = React.forwardRef<
  HTMLHeadingElement,
  AlertDialogPrimitive.Title.Props
>(({ className, ...props }, ref) => (
  <AlertDialogPrimitive.Title
    ref={ref}
    className={cn(
      "font-heading font-semibold text-base text-foreground leading-snug tracking-tight",
      className,
    )}
    data-slot="alert-dialog-title"
    {...props}
  />
));
AlertDialogTitle.displayName = "AlertDialogTitle";

export const AlertDialogDescription = React.forwardRef<
  HTMLParagraphElement,
  AlertDialogPrimitive.Description.Props
>(({ className, ...props }, ref) => (
  <AlertDialogPrimitive.Description
    ref={ref}
    className={cn("text-muted-foreground text-xs leading-relaxed", className)}
    data-slot="alert-dialog-description"
    {...props}
  />
));
AlertDialogDescription.displayName = "AlertDialogDescription";

export interface AlertDialogCloseProps extends AlertDialogPrimitive.Close.Props {
  asChild?: boolean;
  variant?: ButtonProps["variant"];
  size?: ButtonProps["size"];
}

export const AlertDialogClose = React.forwardRef<
  HTMLButtonElement,
  AlertDialogCloseProps
>(
  (
    {
      className,
      asChild = false,
      render,
      children,
      nativeButton,
      variant = "outline",
      size = "sm",
      ...props
    },
    ref,
  ) => {
    const resolved = resolveAsChildRender({ asChild, children, render });

    return (
      <AlertDialogPrimitive.Close
        ref={ref}
        className={cn(buttonVariants({ size, variant }), className)}
        data-slot="alert-dialog-close"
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
      </AlertDialogPrimitive.Close>
    );
  },
);
AlertDialogClose.displayName = "AlertDialogClose";

export const AlertDialogAction = React.forwardRef<
  HTMLButtonElement,
  AlertDialogCloseProps
>(({ variant = "default", size = "sm", ...props }, ref) => (
  <AlertDialogClose ref={ref} size={size} variant={variant} {...props} />
));
AlertDialogAction.displayName = "AlertDialogAction";

export {
  AlertDialogPrimitive,
  AlertDialogBackdrop as AlertDialogOverlay,
  AlertDialogPopup as AlertDialogContent,
  AlertDialogClose as AlertDialogCancel,
};
