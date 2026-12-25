"use client";

import { Toggle as TogglePrimitive } from "@base-ui/react/toggle";
import { cva, type VariantProps } from "class-variance-authority";
import type * as React from "react";
import {
  type ControlSize,
  useResolvedControlSize,
} from "@shadcn/lib/control-size";
import { cn } from "@shadcn/lib/utils";

// eslint-disable-next-line react-refresh/only-export-components
export const toggleVariants = cva(
  "relative inline-flex shrink-0 cursor-pointer select-none items-center justify-center whitespace-nowrap rounded-lg border font-medium text-foreground outline-none transition-[background-color,border-color,color,box-shadow] focus-visible:border-ring focus-visible:ring-[3px] focus-visible:ring-ring/28 disabled:pointer-events-none disabled:opacity-50 data-disabled:pointer-events-none data-disabled:opacity-50 [&_svg:not([class*='size-'])]:size-4 [&_svg]:pointer-events-none [&_svg]:shrink-0",
  {
    defaultVariants: {
      size: "default",
      variant: "default",
    },
    variants: {
      size: {
        xs: "h-7 min-w-7 gap-1 rounded-md px-2 text-xs [&_svg:not([class*='size-'])]:size-3.5",
        sm: "h-8 min-w-8 gap-1.5 px-2.5 text-xs",
        default: "h-9 min-w-9 gap-1.5 px-3 text-sm",
        lg: "h-10 min-w-10 gap-2 px-3.5 text-sm",
      },
      variant: {
        default:
          "border-transparent bg-transparent text-muted-foreground hover:bg-accent/65 hover:text-foreground data-pressed:bg-accent data-pressed:text-foreground",
        outline:
          "border-input bg-control shadow-xs/5 hover:bg-accent/60 data-pressed:border-primary/40 data-pressed:bg-accent data-pressed:text-foreground",
      },
    },
  },
);

export type ToggleVariant = NonNullable<
  VariantProps<typeof toggleVariants>["variant"]
>;

export interface ToggleProps extends TogglePrimitive.Props {
  variant?: ToggleVariant;
  size?: ControlSize;
}

export function Toggle({
  className,
  variant = "default",
  size,
  ...props
}: ToggleProps): React.ReactElement {
  const resolvedSize = useResolvedControlSize(size, "default");

  return (
    <TogglePrimitive
      className={cn(toggleVariants({ className, size: resolvedSize, variant }))}
      data-size={resolvedSize}
      data-slot="toggle"
      {...props}
    />
  );
}
