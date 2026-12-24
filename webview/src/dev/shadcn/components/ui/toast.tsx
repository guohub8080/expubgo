"use client";

import { Toast } from "@base-ui/react/toast";
import { isNotNil, isString } from "es-toolkit/predicate";
import {
  CircleAlertIcon,
  CircleCheckIcon,
  InfoIcon,
  Loader2Icon,
  TriangleAlertIcon,
  XIcon,
} from "lucide-react";
import type * as React from "react";
import { cn } from "@shadcn/lib/utils";
import { buttonVariants } from "@shadcn/components/ui/button";

const TOAST_ICONS = {
  error: CircleAlertIcon,
  info: InfoIcon,
  loading: Loader2Icon,
  success: CircleCheckIcon,
  warning: TriangleAlertIcon,
} as const;

export type ToastPosition =
  | "top-left"
  | "top-center"
  | "top-right"
  | "bottom-left"
  | "bottom-center"
  | "bottom-right";

export const toastManager: ReturnType<typeof Toast.createToastManager> =
  Toast.createToastManager();

function ToastList({
  position = "bottom-right",
  portalProps,
}: {
  position?: ToastPosition;
  portalProps?: React.ComponentProps<typeof Toast.Portal>;
}): React.ReactElement {
  const { toasts } = Toast.useToastManager();

  return (
    <Toast.Portal data-slot="toast-portal" {...portalProps}>
      <Toast.Viewport
        className={cn(
          "fixed z-100 flex w-full max-w-sm flex-col gap-2 p-4 outline-none",
          position === "bottom-right" && "right-0 bottom-0",
          position === "bottom-left" && "bottom-0 left-0",
          position === "bottom-center" && "bottom-0 left-1/2 -translate-x-1/2",
          position === "top-right" && "top-0 right-0",
          position === "top-left" && "top-0 left-0",
          position === "top-center" && "top-0 left-1/2 -translate-x-1/2",
        )}
        data-position={position}
        data-slot="toast-viewport"
      >
        {toasts.map((toast) => {
          const Icon = isString(toast.type)
            ? TOAST_ICONS[toast.type as keyof typeof TOAST_ICONS]
            : void 0;

          return (
            <Toast.Root
              className={cn(
                "group relative flex w-full items-start justify-between gap-3 rounded-xl border border-border bg-popover p-3.5 text-popover-foreground text-sm shadow-lg/12 outline-none transition-[transform,opacity] duration-200 ease-out",
                "data-ending-style:translate-y-2 data-ending-style:opacity-0 data-starting-style:translate-y-2 data-starting-style:opacity-0 motion-reduce:transition-none",
              )}
              data-slot="toast"
              key={toast.id}
              toast={toast}
            >
              <Toast.Content className="flex min-w-0 flex-1 items-start gap-2.5">
                {isNotNil(Icon) && (
                  <Icon
                    className={cn(
                      "mt-0.5 size-4 shrink-0",
                      toast.type === "loading" &&
                        "animate-spin text-muted-foreground",
                      toast.type === "error" && "text-error-foreground",
                      toast.type === "info" && "text-info-foreground",
                      toast.type === "success" && "text-success-foreground",
                      toast.type === "warning" && "text-warning-foreground",
                    )}
                  />
                )}
                <div className="flex min-w-0 flex-1 flex-col gap-0.5">
                  <Toast.Title
                    className="font-medium text-foreground text-sm leading-snug"
                    data-slot="toast-title"
                  />
                  <Toast.Description
                    className="text-muted-foreground text-xs leading-relaxed"
                    data-slot="toast-description"
                  />
                </div>
                {isNotNil(toast.actionProps) && (
                  <Toast.Action
                    className={cn(
                      buttonVariants({ size: "xs", variant: "outline" }),
                      "shrink-0",
                    )}
                    data-slot="toast-action"
                  >
                    {toast.actionProps.children}
                  </Toast.Action>
                )}
              </Toast.Content>
              <Toast.Close
                aria-label="关闭通知"
                className="inline-flex size-6 shrink-0 cursor-pointer items-center justify-center rounded-md text-muted-foreground opacity-70 transition-opacity hover:bg-accent hover:text-foreground hover:opacity-100"
                data-slot="toast-close"
              >
                <XIcon className="size-3.5" />
              </Toast.Close>
            </Toast.Root>
          );
        })}
      </Toast.Viewport>
    </Toast.Portal>
  );
}

export interface ToastProviderProps extends Toast.Provider.Props {
  position?: ToastPosition;
  portalProps?: React.ComponentProps<typeof Toast.Portal>;
}

export function ToastProvider({
  children,
  position = "bottom-right",
  portalProps,
  ...props
}: ToastProviderProps): React.ReactElement {
  return (
    <Toast.Provider toastManager={toastManager} {...props}>
      {children}
      <ToastList portalProps={portalProps} position={position} />
    </Toast.Provider>
  );
}

export { Toast as ToastPrimitive };
