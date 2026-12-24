"use client";

import * as React from "react";
import { cva, type VariantProps } from "class-variance-authority";
import { isNotNil } from "es-toolkit/predicate";
import {
  type ControlSize,
  useResolvedControlSize,
} from "@shadcn/lib/control-size";
import { cn } from "@shadcn/lib/utils";
import { Button } from "@shadcn/components/ui/button";
import { Input, type InputProps } from "@shadcn/components/ui/input";
import { Textarea, type TextareaProps } from "@shadcn/components/ui/textarea";

const inputGroupSizeClassNames: Record<ControlSize, string> = {
  xs: "h-7 rounded-md before:rounded-[calc(var(--radius-md)-1px)] text-xs",
  sm: "h-8 rounded-lg text-xs",
  default: "h-9 rounded-lg text-sm",
  lg: "h-10 rounded-lg text-sm",
};

const inputGroupAddonVariants = cva(
  "flex h-auto shrink-0 cursor-text select-none items-center justify-center gap-1.5 text-muted-foreground [&_svg:not([class*='size-'])]:size-4 in-data-[size=xs]:[&_svg:not([class*='size-'])]:size-3.5",
  {
    defaultVariants: {
      align: "inline-start",
    },
    variants: {
      align: {
        "inline-start": "order-first ps-2.5 pe-1.5",
        "inline-end": "order-last ps-1.5 pe-2",
        "block-start": "order-first w-full justify-start px-3 pt-2.5 pb-1",
        "block-end": "order-last w-full justify-start px-3 pt-1 pb-2.5",
      },
    },
  },
);

const inputGroupButtonVariants = cva(
  "flex items-center gap-1.5 shadow-none before:hidden",
  {
    defaultVariants: {
      size: "xs",
    },
    variants: {
      size: {
        xs: "h-6 rounded-md px-2 text-xs [&_svg:not([class*='size-'])]:size-3.5",
        sm: "h-7 rounded-md px-2.5 text-xs",
        "icon-xs": "size-6 rounded-md p-0 [&_svg:not([class*='size-'])]:size-3.5",
        "icon-sm": "size-7 rounded-md p-0",
      },
    },
  },
);

export interface InputGroupProps extends React.ComponentProps<"div"> {
  size?: ControlSize;
}

export function InputGroup({
  className,
  size,
  ...props
}: InputGroupProps): React.ReactElement {
  const resolvedSize = useResolvedControlSize(size, "default");

  return (
    <div
      className={cn(
        "group/input-group relative inline-flex w-full min-w-0 items-center border border-input bg-control bg-clip-padding text-foreground shadow-xs/5 ring-ring/28 transition-[border-color,box-shadow]",
        "before:pointer-events-none before:absolute before:inset-0 before:rounded-[calc(var(--radius-lg)-1px)]",
        "not-has-[input:disabled,textarea:disabled]:not-has-[input:focus-visible,textarea:focus-visible]:not-has-[input[aria-invalid],textarea[aria-invalid]]:before:shadow-[0_1px_rgb(0_0_0/0.04)]",
        "dark:not-has-[input:disabled,textarea:disabled]:not-has-[input:focus-visible,textarea:focus-visible]:not-has-[input[aria-invalid],textarea[aria-invalid]]:before:shadow-[0_-1px_rgb(255_255_255/0.06)]",
        "has-[input:focus-visible,textarea:focus-visible]:border-ring has-[input:focus-visible,textarea:focus-visible]:ring-[3px]",
        "has-[input[aria-invalid],textarea[aria-invalid]]:border-destructive/50",
        "has-[input:disabled,textarea:disabled]:pointer-events-none has-[input:disabled,textarea:disabled]:opacity-50",
        "has-[textarea]:h-auto has-data-[align=block-end]:h-auto has-data-[align=block-start]:h-auto has-data-[align=block-end]:flex-col has-data-[align=block-start]:flex-col",
        inputGroupSizeClassNames[resolvedSize],
        className,
      )}
      data-size={resolvedSize}
      data-slot="input-group"
      role="group"
      {...props}
    />
  );
}

export function InputGroupAddon({
  className,
  align = "inline-start",
  onMouseDown,
  ...props
}: React.ComponentProps<"div"> &
  VariantProps<typeof inputGroupAddonVariants>): React.ReactElement {
  return (
    <div
      className={cn(inputGroupAddonVariants({ align }), className)}
      data-align={align}
      data-slot="input-group-addon"
      onMouseDown={(event: React.MouseEvent<HTMLDivElement>) => {
        onMouseDown?.(event);
        if (event.defaultPrevented) return;
        const target = event.target as Element;
        if (!event.currentTarget.contains(target)) return;
        const interactiveTarget = target.closest(
          "button, a, input, select, textarea, [role='button'], [role='combobox'], [role='listbox']",
        );
        if (isNotNil(interactiveTarget)) return;
        event.preventDefault();
        const input = event.currentTarget.parentElement?.querySelector<
          HTMLInputElement | HTMLTextAreaElement
        >("input, textarea");
        input?.focus();
      }}
      role="group"
      {...props}
    />
  );
}

export function InputGroupButton({
  className,
  type = "button",
  variant = "ghost",
  size = "xs",
  ...props
}: Omit<React.ComponentProps<typeof Button>, "size"> &
  VariantProps<typeof inputGroupButtonVariants>): React.ReactElement {
  return (
    <Button
      className={cn(inputGroupButtonVariants({ size }), className)}
      data-size={size}
      data-slot="input-group-button"
      type={type}
      variant={variant}
      {...props}
    />
  );
}

export function InputGroupText({
  className,
  ...props
}: React.ComponentProps<"span">): React.ReactElement {
  return (
    <span
      className={cn(
        "flex items-center gap-1.5 truncate text-muted-foreground [&_svg]:pointer-events-none [&_svg:not([class*='size-'])]:size-4",
        className,
      )}
      data-slot="input-group-text"
      {...props}
    />
  );
}

export const InputGroupInput = React.forwardRef<HTMLInputElement, InputProps>(
  ({ className, ...props }, ref) => {
    return (
      <Input
        ref={ref}
        className={cn(
          "flex-1 px-2.5 in-[[data-slot=input-group]:has([data-align=inline-start])]:ps-0 in-[[data-slot=input-group]:has([data-align=inline-end])]:pe-1",
          className,
        )}
        data-slot="input-group-control"
        unstyled
        {...props}
      />
    );
  },
);
InputGroupInput.displayName = "InputGroupInput";

export const InputGroupTextarea = React.forwardRef<
  HTMLTextAreaElement,
  TextareaProps
>(({ className, ...props }, ref) => {
  return (
    <Textarea
      ref={ref}
      className={cn("flex-1 resize-none py-2.5", className)}
      data-slot="input-group-control"
      unstyled
      {...props}
    />
  );
});
InputGroupTextarea.displayName = "InputGroupTextarea";
