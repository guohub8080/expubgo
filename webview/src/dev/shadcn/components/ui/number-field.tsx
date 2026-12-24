"use client";

import * as React from "react";
import { NumberField as NumberFieldPrimitive } from "@base-ui/react/number-field";
import { ChevronDownIcon, ChevronUpIcon } from "lucide-react";
import {
  type ControlSize,
  useResolvedControlSize,
} from "@shadcn/lib/control-size";
import { cn } from "@shadcn/lib/utils";

const numberFieldGroupSizeClassNames: Record<ControlSize, string> = {
  xs: "h-7 rounded-md text-xs",
  sm: "h-8 rounded-lg text-xs",
  default: "h-9 rounded-lg text-sm",
  lg: "h-10 rounded-lg text-sm",
};

export function NumberField({
  className,
  ...props
}: React.ComponentProps<typeof NumberFieldPrimitive.Root>): React.ReactElement {
  return (
    <NumberFieldPrimitive.Root
      className={className}
      data-slot="number-field"
      {...props}
    />
  );
}

export function NumberFieldGroup({
  className,
  size,
  ...props
}: React.ComponentProps<typeof NumberFieldPrimitive.Group> & {
  size?: ControlSize;
}): React.ReactElement {
  const resolvedSize = useResolvedControlSize(size, "default");

  return (
    <NumberFieldPrimitive.Group
      className={cn(
        "relative flex w-full min-w-0 border border-input bg-control bg-clip-padding shadow-xs/5 outline-none transition-[border-color,box-shadow]",
        "focus-within:border-ring focus-within:ring-[3px] focus-within:ring-ring/28",
        "aria-invalid:border-destructive/60 focus-within:aria-invalid:border-destructive focus-within:aria-invalid:ring-destructive/20",
        numberFieldGroupSizeClassNames[resolvedSize],
        className,
      )}
      data-size={resolvedSize}
      data-slot="number-field-group"
      {...props}
    />
  );
}

export function NumberFieldDecrement({
  className,
  ...props
}: React.ComponentProps<
  typeof NumberFieldPrimitive.Decrement
>): React.ReactElement {
  return (
    <NumberFieldPrimitive.Decrement
      className={cn(
        "absolute right-px bottom-px flex h-[calc(50%-0.5px)] w-7 cursor-pointer items-center justify-center rounded-br-[inherit] border-input border-l text-muted-foreground/80 outline-none transition-colors hover:bg-accent hover:text-foreground focus-visible:ring-2 focus-visible:ring-ring/40 disabled:pointer-events-none disabled:opacity-50",
        className,
      )}
      data-slot="number-field-decrement"
      {...props}
    >
      <ChevronDownIcon className="size-3" />
    </NumberFieldPrimitive.Decrement>
  );
}

export function NumberFieldIncrement({
  className,
  ...props
}: React.ComponentProps<
  typeof NumberFieldPrimitive.Increment
>): React.ReactElement {
  return (
    <NumberFieldPrimitive.Increment
      className={cn(
        "absolute top-px right-px flex h-[calc(50%-0.5px)] w-7 cursor-pointer items-center justify-center rounded-tr-[inherit] border-input border-b border-l text-muted-foreground/80 outline-none transition-colors hover:bg-accent hover:text-foreground focus-visible:ring-2 focus-visible:ring-ring/40 disabled:pointer-events-none disabled:opacity-50",
        className,
      )}
      data-slot="number-field-increment"
      {...props}
    >
      <ChevronUpIcon className="size-3" />
    </NumberFieldPrimitive.Increment>
  );
}

export function NumberFieldInput({
  className,
  ...props
}: React.ComponentProps<typeof NumberFieldPrimitive.Input>): React.ReactElement {
  return (
    <NumberFieldPrimitive.Input
      className={cn(
        "h-full w-full min-w-0 rounded-[inherit] border-0 bg-transparent p-0 pr-8 pl-2.5 font-mono text-foreground tabular-nums outline-none selection:bg-primary selection:text-primary-foreground placeholder:text-muted-foreground/72 disabled:pointer-events-none disabled:cursor-not-allowed disabled:opacity-50",
        className,
      )}
      data-slot="number-field-input"
      {...props}
    />
  );
}
