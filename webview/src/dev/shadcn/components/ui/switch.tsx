"use client";

import { Switch as SwitchPrimitive } from "@base-ui/react/switch";
import type * as React from "react";
import { cn } from "@shadcn/lib/utils";

export function Switch({
  className,
  size = "default",
  ...props
}: SwitchPrimitive.Root.Props & {
  size?: "sm" | "default";
}): React.ReactElement {
  return (
    <SwitchPrimitive.Root
      className={cn(
        "peer group/switch relative inline-flex shrink-0 cursor-pointer select-none items-center rounded-full border border-transparent p-0.5 shadow-inner outline-none transition-colors duration-150",
        "bg-input data-checked:bg-primary",
        "focus-visible:ring-[3px] focus-visible:ring-ring/28",
        "data-disabled:pointer-events-none data-disabled:opacity-50",
        size === "sm" ? "h-4.5 w-8" : "h-5.5 w-9.5",
        className,
      )}
      data-size={size}
      data-slot="switch"
      {...props}
    >
      <SwitchPrimitive.Thumb
        className={cn(
          "pointer-events-none block rounded-full bg-background shadow-xs ring-0 transition-transform duration-150 ease-out motion-reduce:transition-none",
          size === "sm"
            ? "size-3.5 data-checked:translate-x-3.5"
            : "size-4.5 data-checked:translate-x-4",
        )}
        data-slot="switch-thumb"
      />
    </SwitchPrimitive.Root>
  );
}
