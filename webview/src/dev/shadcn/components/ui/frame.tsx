import type * as React from "react";
import { cn } from "@shadcn/lib/utils";

export function Frame({
  className,
  ...props
}: React.ComponentProps<"div">): React.ReactElement {
  return (
    <div
      className={cn(
        "relative flex flex-col rounded-2xl border border-border/60 bg-muted/65 p-1",
        "*:[[data-slot=frame-panel]+[data-slot=frame-panel]]:mt-1",
        className,
      )}
      data-slot="frame"
      {...props}
    />
  );
}

export function FramePanel({
  className,
  ...props
}: React.ComponentProps<"div">): React.ReactElement {
  return (
    <div
      className={cn(
        "relative rounded-xl border border-border bg-card bg-clip-padding p-5 text-card-foreground shadow-xs/5",
        "before:pointer-events-none before:absolute before:inset-0 before:rounded-[calc(var(--radius-xl)-1px)] before:shadow-[0_1px_rgb(0_0_0/0.03)] dark:before:shadow-[0_-1px_rgb(255_255_255/0.05)]",
        className,
      )}
      data-slot="frame-panel"
      {...props}
    />
  );
}

export function FrameHeader({
  className,
  ...props
}: React.ComponentProps<"header">): React.ReactElement {
  return (
    <header
      className={cn(
        "flex items-center justify-between gap-4 px-4 py-2.5",
        className,
      )}
      data-slot="frame-header"
      {...props}
    />
  );
}

export function FrameTitle({
  className,
  ...props
}: React.ComponentProps<"div">): React.ReactElement {
  return (
    <div
      className={cn(
        "font-heading font-semibold text-foreground text-sm tracking-tight",
        className,
      )}
      data-slot="frame-title"
      {...props}
    />
  );
}

export function FrameDescription({
  className,
  ...props
}: React.ComponentProps<"div">): React.ReactElement {
  return (
    <div
      className={cn("text-muted-foreground text-xs leading-relaxed", className)}
      data-slot="frame-description"
      {...props}
    />
  );
}

export function FrameFooter({
  className,
  ...props
}: React.ComponentProps<"footer">): React.ReactElement {
  return (
    <footer
      className={cn(
        "flex items-center justify-between gap-3 px-4 py-2.5 text-muted-foreground text-xs",
        className,
      )}
      data-slot="frame-footer"
      {...props}
    />
  );
}
