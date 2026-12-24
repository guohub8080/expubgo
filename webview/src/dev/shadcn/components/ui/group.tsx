"use client";

import { mergeProps } from "@base-ui/react/merge-props";
import { useRender } from "@base-ui/react/use-render";
import type * as React from "react";
import { cn } from "@shadcn/lib/utils";
import { Separator } from "@shadcn/components/ui/separator";

export function Group({
  className,
  orientation = "horizontal",
  render,
  ...props
}: useRender.ComponentProps<"div"> & {
  orientation?: "horizontal" | "vertical";
}): React.ReactElement {
  const defaultProps = {
    className: cn(
      "inline-flex items-stretch",
      orientation === "horizontal"
        ? "*:not-first:rounded-s-none *:not-last:rounded-e-none *:not-first:-ms-px *:focus-visible:z-10 *:before:rounded-[inherit]"
        : "flex-col *:not-first:rounded-t-none *:not-last:rounded-b-none *:not-first:-mt-px *:focus-visible:z-10 *:before:rounded-[inherit]",
      className,
    ),
    "data-orientation": orientation,
    "data-slot": "group",
    role: "group",
  };

  return useRender({
    defaultTagName: "div",
    props: mergeProps<"div">(defaultProps, props),
    render,
  });
}

export function GroupText({
  className,
  render,
  ...props
}: useRender.ComponentProps<"div">): React.ReactElement {
  const defaultProps = {
    className: cn(
      "inline-flex items-center border border-input bg-muted/60 px-2.5 font-medium text-muted-foreground text-xs",
      className,
    ),
    "data-slot": "group-text",
  };
  return useRender({
    defaultTagName: "div",
    props: mergeProps<"div">(defaultProps, props),
    render,
  });
}

export function GroupSeparator({
  className,
  orientation = "vertical",
  ...props
}: React.ComponentProps<typeof Separator>): React.ReactElement {
  return (
    <Separator
      className={cn("pointer-events-none relative z-2 bg-input", className)}
      orientation={orientation}
      {...props}
    />
  );
}

export {
  Group as ButtonGroup,
  GroupText as ButtonGroupText,
  GroupSeparator as ButtonGroupSeparator,
};
