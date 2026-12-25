"use client";

import * as React from "react";
import { mergeProps } from "@base-ui/react/merge-props";
import { useRender } from "@base-ui/react/use-render";
import { cva, type VariantProps } from "class-variance-authority";
import { resolveAsChildRender } from "@shadcn/lib/render-as-child";
import { cn } from "@shadcn/lib/utils";

// eslint-disable-next-line react-refresh/only-export-components
export const badgeVariants = cva(
  "relative inline-flex w-fit shrink-0 select-none items-center justify-center gap-1 whitespace-nowrap rounded-md border border-transparent font-medium tabular-nums outline-none transition-colors focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-1 focus-visible:ring-offset-background [&_svg:not([class*='size-'])]:size-3 [&_svg]:pointer-events-none [&_svg]:shrink-0",
  {
    defaultVariants: {
      size: "default",
      variant: "default",
    },
    variants: {
      size: {
        sm: "h-4.5 min-w-4.5 rounded-[5px] px-1.5 text-[11px] leading-none",
        default: "h-5 min-w-5 px-2 text-xs leading-none",
        lg: "h-6 min-w-6 px-2.5 text-xs leading-none",
      },
      variant: {
        default: "bg-primary text-primary-foreground",
        secondary: "bg-muted text-muted-foreground",
        outline: "border-input bg-control text-foreground",
        destructive: "bg-destructive text-destructive-foreground",
        error: "border-destructive/20 bg-destructive/10 text-error-foreground",
        info: "border-info/20 bg-info/10 text-info-foreground",
        success: "border-success/20 bg-success/10 text-success-foreground",
        warning: "border-warning/20 bg-warning/12 text-warning-foreground",
      },
    },
  },
);

export interface BadgeProps extends useRender.ComponentProps<"span"> {
  variant?: VariantProps<typeof badgeVariants>["variant"];
  size?: VariantProps<typeof badgeVariants>["size"];
  asChild?: boolean;
}

export function Badge({
  className,
  variant,
  size,
  asChild = false,
  render,
  children,
  ...props
}: BadgeProps): React.ReactElement {
  const resolved = resolveAsChildRender({ asChild, children, render });
  const isAsChildElement = asChild && React.isValidElement(children);

  const defaultProps = {
    ...(isAsChildElement ? {} : { children: resolved.children }),
    className: cn(badgeVariants({ className, size, variant })),
    "data-slot": "badge",
  };

  return useRender({
    defaultTagName: "span",
    props: mergeProps<"span">(defaultProps, props),
    render: resolved.render,
  });
}
