import { cva, type VariantProps } from "class-variance-authority";
import type * as React from "react";
import { cn } from "@shadcn/lib/utils";

const alertVariants = cva(
  "relative grid w-full items-start gap-x-2.5 gap-y-0.5 rounded-xl border px-3.5 py-3 text-card-foreground text-sm has-[>svg]:has-data-[slot=alert-action]:grid-cols-[1rem_1fr_auto] has-[>svg]:grid-cols-[1rem_1fr] has-data-[slot=alert-action]:grid-cols-[1fr_auto] [&>svg]:h-lh [&>svg]:w-4",
  {
    defaultVariants: {
      variant: "default",
    },
    variants: {
      variant: {
        default:
          "border-border bg-card shadow-xs/5 [&>svg]:text-muted-foreground",
        error:
          "border-destructive/30 bg-destructive/8 [&>svg]:text-error-foreground",
        info: "border-info/30 bg-info/8 [&>svg]:text-info-foreground",
        success:
          "border-success/30 bg-success/8 [&>svg]:text-success-foreground",
        warning:
          "border-warning/30 bg-warning/10 [&>svg]:text-warning-foreground",
      },
    },
  },
);

export function Alert({
  className,
  variant,
  ...props
}: React.ComponentProps<"div"> &
  VariantProps<typeof alertVariants>): React.ReactElement {
  return (
    <div
      className={cn(alertVariants({ variant }), className)}
      data-slot="alert"
      role="alert"
      {...props}
    />
  );
}

export function AlertTitle({
  className,
  ...props
}: React.ComponentProps<"div">): React.ReactElement {
  return (
    <div
      className={cn("font-medium leading-snug [svg~&]:col-start-2", className)}
      data-slot="alert-title"
      {...props}
    />
  );
}

export function AlertDescription({
  className,
  ...props
}: React.ComponentProps<"div">): React.ReactElement {
  return (
    <div
      className={cn(
        "flex flex-col gap-2 text-muted-foreground text-xs leading-relaxed [svg~&]:col-start-2",
        className,
      )}
      data-slot="alert-description"
      {...props}
    />
  );
}

export function AlertAction({
  className,
  ...props
}: React.ComponentProps<"div">): React.ReactElement {
  return (
    <div
      className={cn(
        "flex items-center gap-1.5 max-sm:col-start-2 max-sm:mt-2 sm:row-span-2 sm:row-start-1 sm:self-center",
        className,
      )}
      data-slot="alert-action"
      {...props}
    />
  );
}
