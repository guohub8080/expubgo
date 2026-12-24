"use client";

import { Toolbar as ToolbarPrimitive } from "@base-ui/react/toolbar";
import { defaultTo } from "es-toolkit/compat";
import type * as React from "react";
import {
  type ControlSize,
  ControlSizeProvider,
  useResolvedControlSize,
} from "@shadcn/lib/control-size";
import { cn } from "@shadcn/lib/utils";
import {
  type ButtonSize,
  type ButtonVariant,
  buttonVariants,
} from "@shadcn/components/ui/button";

export function Toolbar({
  className,
  size = "sm",
  children,
  ...props
}: ToolbarPrimitive.Root.Props & {
  size?: ControlSize;
}): React.ReactElement {
  return (
    <ControlSizeProvider size={size}>
      <ToolbarPrimitive.Root
        className={cn(
          "relative flex items-center gap-1 rounded-xl border border-border bg-card p-1 text-card-foreground shadow-xs/5 data-[orientation=vertical]:flex-col",
          className,
        )}
        data-size={size}
        data-slot="toolbar"
        {...props}
      >
        {children}
      </ToolbarPrimitive.Root>
    </ControlSizeProvider>
  );
}

export function ToolbarGroup({
  className,
  ...props
}: ToolbarPrimitive.Group.Props): React.ReactElement {
  return (
    <ToolbarPrimitive.Group
      className={cn("flex items-center gap-1", className)}
      data-slot="toolbar-group"
      {...props}
    />
  );
}

export function ToolbarButton({
  className,
  variant = "ghost",
  size,
  ...props
}: ToolbarPrimitive.Button.Props & {
  variant?: ButtonVariant;
  size?: ButtonSize;
}): React.ReactElement {
  const inherited = useResolvedControlSize(void 0, "sm");
  const resolvedSize: ButtonSize = defaultTo(size, inherited);

  return (
    <ToolbarPrimitive.Button
      className={cn(
        buttonVariants({ size: resolvedSize, variant }),
        className,
      )}
      data-slot="toolbar-button"
      {...props}
    />
  );
}

export function ToolbarSeparator({
  className,
  ...props
}: ToolbarPrimitive.Separator.Props): React.ReactElement {
  return (
    <ToolbarPrimitive.Separator
      className={cn(
        "shrink-0 bg-border data-[orientation=horizontal]:my-0.5 data-[orientation=horizontal]:h-px data-[orientation=horizontal]:w-full data-[orientation=vertical]:mx-1 data-[orientation=vertical]:h-4 data-[orientation=vertical]:w-px",
        className,
      )}
      data-slot="toolbar-separator"
      {...props}
    />
  );
}

export function ToolbarInput(
  props: ToolbarPrimitive.Input.Props,
): React.ReactElement {
  return <ToolbarPrimitive.Input data-slot="toolbar-input" {...props} />;
}

export function ToolbarLink({
  className,
  ...props
}: ToolbarPrimitive.Link.Props): React.ReactElement {
  return (
    <ToolbarPrimitive.Link
      className={cn(
        "inline-flex items-center px-2 text-muted-foreground text-xs underline-offset-4 hover:text-foreground hover:underline",
        className,
      )}
      data-slot="toolbar-link"
      {...props}
    />
  );
}

export { ToolbarPrimitive };
