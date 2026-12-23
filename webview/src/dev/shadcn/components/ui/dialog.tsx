import * as React from "react"
import { Dialog as DialogPrimitive } from "@base-ui/react/dialog"
import { isFunction, isNotNil } from "es-toolkit/predicate"
import { X } from "lucide-react"

import { cn } from "@shadcn/lib/utils"
import { resolveAsChildRender } from "../../lib/render-as-child.ts"

const Dialog = DialogPrimitive.Root

const DialogPortal = DialogPrimitive.Portal

export interface DialogTriggerProps
  extends Omit<DialogPrimitive.Trigger.Props, "ref"> {
  asChild?: boolean
}

const DialogTrigger = React.forwardRef<HTMLButtonElement, DialogTriggerProps>(
  ({ asChild = false, render, children, nativeButton, ...props }, ref) => {
    const resolved = resolveAsChildRender({ asChild, render, children })

    return (
      <DialogPrimitive.Trigger
        ref={ref}
        data-slot="dialog-trigger"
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
      </DialogPrimitive.Trigger>
    )
  }
)
DialogTrigger.displayName = "DialogTrigger"

export interface DialogCloseProps extends DialogPrimitive.Close.Props {
  asChild?: boolean
}

const DialogClose = React.forwardRef<HTMLButtonElement, DialogCloseProps>(
  ({ asChild = false, render, children, nativeButton, ...props }, ref) => {
    const resolved = resolveAsChildRender({ asChild, render, children })

    return (
      <DialogPrimitive.Close
        ref={ref}
        data-slot="dialog-close"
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
      </DialogPrimitive.Close>
    )
  }
)
DialogClose.displayName = "DialogClose"

const DialogOverlay = React.forwardRef<
  HTMLDivElement,
  DialogPrimitive.Backdrop.Props
>(({ className, ...props }, ref) => (
  <DialogPrimitive.Backdrop
    ref={ref}
    data-slot="dialog-overlay"
    className={cn(
      "fixed inset-0 z-50 bg-black/80 data-[open]:animate-in data-[closed]:animate-out data-[closed]:fade-out-0 data-[open]:fade-in-0",
      className
    )}
    {...props}
  />
))
DialogOverlay.displayName = "DialogOverlay"

export interface DialogContentProps extends DialogPrimitive.Popup.Props {
  showClose?: boolean
  onOpenAutoFocus?: (event: Event) => void
}

const DialogContent = React.forwardRef<HTMLDivElement, DialogContentProps>(
  (
    {
      className,
      children,
      showClose = true,
      initialFocus,
      onOpenAutoFocus,
      ...props
    },
    ref
  ) => {
    const resolvedInitialFocus: DialogPrimitive.Popup.Props["initialFocus"] =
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
      <DialogPortal>
        <DialogOverlay />
        <DialogPrimitive.Popup
          ref={ref}
          data-slot="dialog-content"
          initialFocus={resolvedInitialFocus}
          className={cn(
            "fixed left-[50%] top-[50%] z-50 grid w-full max-w-lg translate-x-[-50%] translate-y-[-50%] gap-4 border bg-background p-6 shadow-lg duration-200 outline-none data-[open]:animate-in data-[closed]:animate-out data-[closed]:fade-out-0 data-[open]:fade-in-0 data-[closed]:zoom-out-95 data-[open]:zoom-in-95 sm:rounded-lg",
            className
          )}
          {...props}
        >
          {children}
          {showClose && (
            <DialogPrimitive.Close className="absolute right-4 top-4 rounded-sm opacity-70 ring-offset-background transition-opacity hover:opacity-100 focus:outline-none focus:ring-2 focus:ring-ring focus:ring-offset-2 disabled:pointer-events-none data-[open]:bg-accent data-[open]:text-muted-foreground">
              <X className="h-4 w-4" />
              <span className="sr-only">关闭</span>
            </DialogPrimitive.Close>
          )}
        </DialogPrimitive.Popup>
      </DialogPortal>
    )
  }
)
DialogContent.displayName = "DialogContent"

const DialogHeader = ({
  className,
  ...props
}: React.HTMLAttributes<HTMLDivElement>) => (
  <div
    data-slot="dialog-header"
    className={cn(
      "flex flex-col space-y-1.5 text-center sm:text-left",
      className
    )}
    {...props}
  />
)
DialogHeader.displayName = "DialogHeader"

const DialogFooter = ({
  className,
  ...props
}: React.HTMLAttributes<HTMLDivElement>) => (
  <div
    data-slot="dialog-footer"
    className={cn(
      "flex flex-col-reverse sm:flex-row sm:justify-end sm:space-x-2",
      className
    )}
    {...props}
  />
)
DialogFooter.displayName = "DialogFooter"

const DialogTitle = React.forwardRef<
  HTMLHeadingElement,
  DialogPrimitive.Title.Props
>(({ className, ...props }, ref) => (
  <DialogPrimitive.Title
    ref={ref}
    data-slot="dialog-title"
    className={cn(
      "text-lg font-semibold leading-none tracking-tight",
      className
    )}
    {...props}
  />
))
DialogTitle.displayName = "DialogTitle"

const DialogDescription = React.forwardRef<
  HTMLParagraphElement,
  DialogPrimitive.Description.Props
>(({ className, ...props }, ref) => (
  <DialogPrimitive.Description
    ref={ref}
    data-slot="dialog-description"
    className={cn("text-sm text-muted-foreground", className)}
    {...props}
  />
))
DialogDescription.displayName = "DialogDescription"

export {
  Dialog,
  DialogPortal,
  DialogOverlay,
  DialogClose,
  DialogTrigger,
  DialogContent,
  DialogHeader,
  DialogFooter,
  DialogTitle,
  DialogDescription,
}
