import { cva, type VariantProps } from "class-variance-authority";
import type * as React from "react";
import { cn } from "@shadcn/lib/utils";

export function Empty({
  className,
  ...props
}: React.ComponentProps<"div">): React.ReactElement {
  return (
    <div
      className={cn(
        "flex min-w-0 flex-1 flex-col items-center justify-center gap-4 rounded-xl border border-border/80 border-dashed bg-card/60 px-6 py-10 text-center text-balance",
        className,
      )}
      data-slot="empty"
      {...props}
    />
  );
}

export function EmptyHeader({
  className,
  ...props
}: React.ComponentProps<"div">): React.ReactElement {
  return (
    <div
      className={cn(
        "flex max-w-sm flex-col items-center gap-2 text-center",
        className,
      )}
      data-slot="empty-header"
      {...props}
    />
  );
}

const emptyMediaVariants = cva(
  "flex shrink-0 items-center justify-center [&_svg]:pointer-events-none [&_svg]:shrink-0",
  {
    defaultVariants: {
      variant: "default",
    },
    variants: {
      variant: {
        default: "bg-transparent",
        icon: "flex size-10 items-center justify-center rounded-lg border border-border bg-control text-muted-foreground shadow-xs/5 [&_svg:not([class*='size-'])]:size-5",
      },
    },
  },
);

export function EmptyMedia({
  className,
  variant = "default",
  ...props
}: React.ComponentProps<"div"> &
  VariantProps<typeof emptyMediaVariants>): React.ReactElement {
  return (
    <div
      className={cn(emptyMediaVariants({ className, variant }))}
      data-slot="empty-media"
      data-variant={variant}
      {...props}
    />
  );
}

export function EmptyIcon({
  className,
  ...props
}: React.ComponentProps<"div">): React.ReactElement {
  return (
    <div
      className={cn(
        "flex size-10 items-center justify-center rounded-lg border border-border bg-control text-muted-foreground shadow-xs/5 [&_svg:not([class*='size-'])]:size-5",
        className,
      )}
      data-slot="empty-icon"
      {...props}
    />
  );
}

export function EmptyTitle({
  className,
  ...props
}: React.ComponentProps<"div">): React.ReactElement {
  return (
    <div
      className={cn("font-medium text-foreground text-sm tracking-tight", className)}
      data-slot="empty-title"
      {...props}
    />
  );
}

export function EmptyDescription({
  className,
  ...props
}: React.ComponentProps<"div">): React.ReactElement {
  return (
    <div
      className={cn(
        "max-w-sm text-balance text-muted-foreground text-xs leading-relaxed [&>a:hover]:text-primary [&>a]:underline [&>a]:underline-offset-4",
        className,
      )}
      data-slot="empty-description"
      {...props}
    />
  );
}

export function EmptyContent({
  className,
  ...props
}: React.ComponentProps<"div">): React.ReactElement {
  return (
    <div
      className={cn(
        "flex w-full max-w-sm min-w-0 flex-col items-center gap-3 text-balance text-sm",
        className,
      )}
      data-slot="empty-content"
      {...props}
    />
  );
}

export function EmptyActions({
  className,
  ...props
}: React.ComponentProps<"div">): React.ReactElement {
  return (
    <div
      className={cn("mt-1 flex flex-wrap items-center gap-2", className)}
      data-slot="empty-actions"
      {...props}
    />
  );
}
