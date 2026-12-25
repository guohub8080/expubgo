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
import * as React from "react";
import { cn } from "@shadcn/lib/utils";
import { toastManager } from "@shadcn/lib/toast";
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

function ToastList({
  position = "top-center",
  viewportStyle,
  viewportClassName,
  portalProps,
}: {
  position?: ToastPosition;
  viewportStyle?: React.CSSProperties;
  viewportClassName?: string;
  portalProps?: React.ComponentProps<typeof Toast.Portal>;
}): React.ReactElement | null {
  const { toasts } = Toast.useToastManager();
  const [isMounted, setIsMounted] = React.useState(false);

  React.useEffect(() => {
    setIsMounted(true);
  }, []);

  // SSR 预渲染与水合首帧均不挂载 Portal，避免 createPortal 抛错及 React #418 水合失配
  if (!isMounted) return null;

  const isTop = position.startsWith("top-");

  return (
    <Toast.Portal data-slot="toast-portal" {...portalProps}>
      <Toast.Viewport
        style={viewportStyle}
        className={cn(
          "pointer-events-none fixed z-100 flex w-full max-w-sm flex-col gap-2 px-4 outline-none",
          position === "bottom-right" && "right-0 bottom-4",
          position === "bottom-left" && "bottom-4 left-0",
          position === "bottom-center" && "bottom-4 left-1/2 -translate-x-1/2 items-center",
          position === "top-right" && "top-4 right-0",
          position === "top-left" && "top-4 left-0",
          position === "top-center" && "top-4 left-1/2 -translate-x-1/2 items-center",
          viewportClassName,
        )}
        data-position={position}
        data-slot="toast-viewport"
      >
        {toasts.map((item) => {
          const Icon = isString(item.type)
            ? TOAST_ICONS[item.type as keyof typeof TOAST_ICONS]
            : void 0;
          const isHasDescription = isNotNil(item.description);

          return (
            <Toast.Root
              className={cn(
                "pointer-events-auto group relative flex w-fit max-w-full items-center justify-between gap-2.5 rounded-xl border border-border bg-popover px-3.5 py-2.5 text-popover-foreground text-sm shadow-lg/12 outline-none transition-[transform,opacity] duration-200 ease-out",
                isHasDescription && "w-full items-start py-3",
                isTop
                  ? "data-ending-style:-translate-y-2 data-ending-style:opacity-0 data-starting-style:-translate-y-2 data-starting-style:opacity-0"
                  : "data-ending-style:translate-y-2 data-ending-style:opacity-0 data-starting-style:translate-y-2 data-starting-style:opacity-0",
                "motion-reduce:transition-none",
              )}
              data-slot="toast"
              key={item.id}
              toast={item}
            >
              <Toast.Content
                className={cn(
                  "flex min-w-0 flex-1 gap-2",
                  isHasDescription ? "items-start" : "items-center",
                )}
              >
                {isNotNil(Icon) && (
                  <Icon
                    className={cn(
                      "size-4 shrink-0",
                      isHasDescription && "mt-0.5",
                      item.type === "loading" &&
                        "animate-spin text-muted-foreground",
                      item.type === "error" && "text-error-foreground",
                      item.type === "info" && "text-info-foreground",
                      item.type === "success" && "text-success-foreground",
                      item.type === "warning" && "text-warning-foreground",
                    )}
                  />
                )}
                <div className="flex min-w-0 flex-1 flex-col gap-0.5">
                  <Toast.Title
                    className="font-medium text-foreground text-[13px] leading-snug"
                    data-slot="toast-title"
                  />
                  {isHasDescription && (
                    <Toast.Description
                      className="text-muted-foreground text-xs leading-relaxed"
                      data-slot="toast-description"
                    />
                  )}
                </div>
                {isNotNil(item.actionProps) && (
                  <Toast.Action
                    className={cn(
                      buttonVariants({ size: "xs", variant: "outline" }),
                      "shrink-0",
                    )}
                    data-slot="toast-action"
                  >
                    {item.actionProps.children}
                  </Toast.Action>
                )}
              </Toast.Content>
              <Toast.Close
                aria-label="关闭通知"
                className="inline-flex size-5 shrink-0 cursor-pointer items-center justify-center rounded-md text-muted-foreground opacity-60 transition-opacity hover:bg-accent hover:text-foreground hover:opacity-100"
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
  viewportStyle?: React.CSSProperties;
  viewportClassName?: string;
  portalProps?: React.ComponentProps<typeof Toast.Portal>;
}

export function ToastProvider({
  children,
  position = "top-center",
  viewportStyle,
  viewportClassName,
  portalProps,
  ...props
}: ToastProviderProps): React.ReactElement {
  return (
    <Toast.Provider toastManager={toastManager} {...props}>
      {children}
      <ToastList
        portalProps={portalProps}
        position={position}
        viewportStyle={viewportStyle}
        viewportClassName={viewportClassName}
      />
    </Toast.Provider>
  );
}
