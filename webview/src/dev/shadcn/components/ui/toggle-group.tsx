"use client";

import { ToggleGroup as ToggleGroupPrimitive } from "@base-ui/react/toggle-group";
import { defaultTo } from "es-toolkit/compat";
import * as React from "react";
import {
  type ControlSize,
  useResolvedControlSize,
} from "@shadcn/lib/control-size";
import { cn } from "@shadcn/lib/utils";
import {
  Toggle as ToggleComponent,
  type ToggleProps,
  type ToggleVariant,
} from "@shadcn/components/ui/toggle";

const ToggleGroupContext = React.createContext<{
  size: ControlSize;
  variant: ToggleVariant;
}>({
  size: "default",
  variant: "default",
});

export function ToggleGroup({
  className,
  variant = "default",
  size,
  orientation = "horizontal",
  children,
  ...props
}: ToggleGroupPrimitive.Props & {
  variant?: ToggleVariant;
  size?: ControlSize;
}): React.ReactElement {
  const resolvedSize = useResolvedControlSize(size, "default");

  return (
    <ToggleGroupPrimitive
      className={cn(
        "inline-flex w-fit items-center",
        orientation === "horizontal" ? "flex-row" : "flex-col",
        variant === "default"
          ? "gap-0.5"
          : orientation === "horizontal"
            ? "*:not-first:-ms-px *:not-first:rounded-s-none *:not-last:rounded-e-none *:focus-visible:z-10"
            : "*:not-first:-mt-px *:not-first:rounded-t-none *:not-last:rounded-b-none *:focus-visible:z-10",
        className,
      )}
      data-orientation={orientation}
      data-size={resolvedSize}
      data-slot="toggle-group"
      data-variant={variant}
      orientation={orientation}
      {...props}
    >
      <ToggleGroupContext.Provider value={{ size: resolvedSize, variant }}>
        {children}
      </ToggleGroupContext.Provider>
    </ToggleGroupPrimitive>
  );
}

export function ToggleGroupItem({
  className,
  children,
  variant,
  size,
  ...props
}: ToggleProps): React.ReactElement {
  const context = React.useContext(ToggleGroupContext);

  return (
    <ToggleComponent
      className={className}
      size={defaultTo(size, context.size)}
      variant={defaultTo(variant, context.variant)}
      {...props}
    >
      {children}
    </ToggleComponent>
  );
}
