"use client";

import { mergeProps } from "@base-ui/react/merge-props";
import { useRender } from "@base-ui/react/use-render";
import { defaultTo } from "es-toolkit/compat";
import { isNotNil } from "es-toolkit/predicate";
import * as React from "react";
import {
  type ControlSize,
  useResolvedControlSize,
} from "@shadcn/lib/control-size";
import { cn } from "@shadcn/lib/utils";

const segmentedOuterSizeClassNames: Record<ControlSize, string> = {
  xs: "h-7 rounded-md p-0.5",
  sm: "h-8 rounded-lg p-0.5",
  default: "h-9 rounded-lg p-0.5",
  lg: "h-10 rounded-lg p-1",
};

const segmentedItemSizeClassNames: Record<ControlSize, string> = {
  xs: "h-full rounded-[5px] px-2 text-xs [&_svg:not([class*='size-'])]:size-3.5",
  sm: "h-full rounded-md px-2.5 text-xs [&_svg:not([class*='size-'])]:size-3.5",
  default: "h-full rounded-md px-3 text-sm [&_svg:not([class*='size-'])]:size-4",
  lg: "h-full rounded-md px-3.5 text-sm [&_svg:not([class*='size-'])]:size-4",
};

const SegmentedControlContext = React.createContext<ControlSize>("default");

export function SegmentedControl({
  className,
  size,
  render,
  ...props
}: useRender.ComponentProps<"div"> & {
  size?: ControlSize;
}): React.ReactElement {
  const resolvedSize = useResolvedControlSize(size, "default");

  const defaultProps = {
    className: cn(
      "inline-flex w-fit items-center gap-0.5 border border-border/60 bg-muted/80",
      segmentedOuterSizeClassNames[resolvedSize],
      className,
    ),
    "data-size": resolvedSize,
    "data-slot": "segmented-control",
    role: "group",
  };

  const element = useRender({
    defaultTagName: "div",
    props: mergeProps<"div">(defaultProps, props),
    render,
  });

  return (
    <SegmentedControlContext.Provider value={resolvedSize}>
      {element}
    </SegmentedControlContext.Provider>
  );
}

export function SegmentedControlItem({
  className,
  active = false,
  size,
  render,
  ...props
}: useRender.ComponentProps<"button"> & {
  active?: boolean;
  size?: ControlSize;
}): React.ReactElement {
  const contextSize = React.useContext(SegmentedControlContext);
  const resolvedSize = defaultTo(size, contextSize);
  const isCustomRender = isNotNil(render);

  const defaultProps = {
    "aria-pressed": isCustomRender ? void 0 : active,
    className: cn(
      "relative inline-flex shrink-0 cursor-pointer select-none items-center justify-center gap-1.5 whitespace-nowrap font-medium text-muted-foreground outline-none transition-[background-color,color,box-shadow]",
      "hover:text-foreground focus-visible:ring-2 focus-visible:ring-ring",
      "disabled:pointer-events-none disabled:opacity-50",
      "data-active:bg-control data-active:text-foreground data-active:shadow-xs/8 aria-[current=page]:bg-control aria-[current=page]:text-foreground aria-[current=page]:shadow-xs/8",
      segmentedItemSizeClassNames[resolvedSize],
      className,
    ),
    "data-active": active ? "" : void 0,
    "data-size": resolvedSize,
    "data-slot": "segmented-control-item",
    ...(isCustomRender ? {} : { type: "button" as const }),
  };

  return useRender({
    defaultTagName: "button",
    props: mergeProps<"button">(defaultProps, props),
    render,
  });
}
