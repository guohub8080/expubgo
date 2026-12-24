import type * as React from "react";
import { cn } from "@shadcn/lib/utils";

export function Kbd({
  className,
  ...props
}: React.ComponentProps<"kbd">): React.ReactElement {
  return (
    <kbd
      className={cn(
        "pointer-events-none inline-flex h-5 min-w-5 select-none items-center justify-center gap-1 rounded-[5px] border border-border bg-muted px-1.5 font-medium font-mono text-[11px] text-muted-foreground leading-none shadow-[0_1px_0_0_var(--color-border)]",
        className,
      )}
      data-slot="kbd"
      {...props}
    />
  );
}
