import { Toast } from "@base-ui/react/toast";
import { defaultTo } from "es-toolkit/compat";
import { isNotNil } from "es-toolkit/predicate";
import type * as React from "react";

export type ToastType = "info" | "success" | "warning" | "error" | "loading";

export interface ToastOptions {
  description?: React.ReactNode;
  timeout?: number;
  type?: ToastType;
  actionProps?: React.ComponentPropsWithoutRef<"button">;
}

export const toastManager: ReturnType<typeof Toast.createToastManager> =
  Toast.createToastManager();

function addToast(
  title: React.ReactNode,
  type: ToastType,
  options?: ToastOptions,
): string {
  const defaultTimeout =
    type === "loading" ? 0 : type === "error" || type === "warning" ? 4500 : 3000;
  return toastManager.add({
    title,
    type,
    description: options?.description,
    timeout: defaultTo(options?.timeout, defaultTimeout),
    actionProps: options?.actionProps,
  });
}

function showToast(title: React.ReactNode, options?: ToastOptions): string {
  return addToast(title, defaultTo(options?.type, "info"), options);
}

export const toast = Object.assign(showToast, {
  success: (title: React.ReactNode, options?: ToastOptions): string =>
    addToast(title, "success", options),
  error: (title: React.ReactNode, options?: ToastOptions): string =>
    addToast(title, "error", options),
  info: (title: React.ReactNode, options?: ToastOptions): string =>
    addToast(title, "info", options),
  warning: (title: React.ReactNode, options?: ToastOptions): string =>
    addToast(title, "warning", options),
  loading: (title: React.ReactNode, options?: ToastOptions): string =>
    addToast(title, "loading", options),
  dismiss: (id?: string): void => {
    if (isNotNil(id)) {
      toastManager.close(id);
    }
  },
});
