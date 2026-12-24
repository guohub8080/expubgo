"use client";

import * as React from "react";
import { Field as FieldPrimitive } from "@base-ui/react/field";
import { mergeProps } from "@base-ui/react/merge-props";
import { cn } from "@shadcn/lib/utils";

export type TextareaProps = React.ComponentPropsWithRef<"textarea"> & {
  unstyled?: boolean;
};

export const Textarea = React.forwardRef<HTMLTextAreaElement, TextareaProps>(
  ({ className, unstyled = false, ...props }, ref) => {
    const mergedClassName = cn(
      "flex min-h-20 w-full min-w-0 px-3 py-2 text-foreground text-sm leading-relaxed outline-none transition-[border-color,box-shadow] selection:bg-primary selection:text-primary-foreground placeholder:text-muted-foreground/72",
      unstyled
        ? "rounded-[inherit] border-0 bg-transparent shadow-none"
        : [
            "rounded-lg border border-input bg-control bg-clip-padding shadow-xs/5 not-disabled:inset-shadow-[0_1px_rgb(0_0_0/0.03)] dark:not-disabled:inset-shadow-[0_-1px_rgb(255_255_255/0.05)]",
            "focus-visible:border-ring focus-visible:ring-[3px] focus-visible:ring-ring/28 focus-visible:shadow-none",
            "aria-invalid:border-destructive/60 focus-visible:aria-invalid:border-destructive focus-visible:aria-invalid:ring-destructive/20",
            "disabled:pointer-events-none disabled:cursor-not-allowed disabled:opacity-50",
          ].join(" "),
      className,
    );

    return (
      <FieldPrimitive.Control
        render={(controlProps) => (
          <textarea
            {...mergeProps(controlProps, props)}
            ref={ref}
            className={mergedClassName}
            data-slot="textarea"
          />
        )}
      />
    );
  },
);
Textarea.displayName = "Textarea";
