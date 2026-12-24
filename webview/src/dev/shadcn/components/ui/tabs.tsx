"use client";

import * as React from "react";
import { Tabs as TabsPrimitive } from "@base-ui/react/tabs";
import { defaultTo } from "es-toolkit/compat";
import {
  type ControlSize,
  useResolvedControlSize,
} from "@shadcn/lib/control-size";
import { cn } from "@shadcn/lib/utils";

export type TabsVariant = "default" | "segment" | "card" | "underline";

const TabsStyleContext = React.createContext<{
  size: ControlSize;
  variant: TabsVariant;
}>({
  size: "default",
  variant: "segment",
});

const segmentListOuterSizeClassNames: Record<ControlSize, string> = {
  xs: "h-7 rounded-md p-0.5",
  sm: "h-8 rounded-lg p-0.5",
  default: "h-9 rounded-lg p-0.5",
  lg: "h-10 rounded-lg p-1",
};

const segmentTabSizeClassNames: Record<ControlSize, string> = {
  xs: "h-full rounded-[5px] px-2.5 text-xs [&_svg:not([class*='size-'])]:size-3.5",
  sm: "h-full rounded-md px-3 text-xs [&_svg:not([class*='size-'])]:size-3.5",
  default: "h-full rounded-md px-3 text-sm [&_svg:not([class*='size-'])]:size-4",
  lg: "h-full rounded-md px-3.5 text-sm [&_svg:not([class*='size-'])]:size-4",
};

const underlineTabSizeClassNames: Record<ControlSize, string> = {
  xs: "h-8 px-1 text-xs [&_svg:not([class*='size-'])]:size-3.5",
  sm: "h-9 px-1 text-xs [&_svg:not([class*='size-'])]:size-3.5",
  default: "h-10 px-1 text-sm [&_svg:not([class*='size-'])]:size-4",
  lg: "h-11 px-1.5 text-sm [&_svg:not([class*='size-'])]:size-4",
};

export function Tabs({
  className,
  ...props
}: TabsPrimitive.Root.Props): React.ReactElement {
  return (
    <TabsPrimitive.Root
      className={cn(
        "flex flex-col gap-2.5 data-[orientation=vertical]:flex-row",
        className,
      )}
      data-slot="tabs"
      {...props}
    />
  );
}

export interface TabsListProps extends TabsPrimitive.List.Props {
  variant?: TabsVariant;
  size?: ControlSize;
}

export const TabsList = React.forwardRef<HTMLDivElement, TabsListProps>(
  ({ variant = "segment", size, className, children, ...props }, ref) => {
    const resolvedSize = useResolvedControlSize(size, "default");
    const isUnderline = variant === "underline";
    const isCard = variant === "card";

    return (
      <TabsStyleContext.Provider value={{ size: resolvedSize, variant }}>
        <TabsPrimitive.List
          ref={ref}
          className={cn(
            "relative z-0 inline-flex shrink-0 items-center text-muted-foreground data-[orientation=vertical]:flex-col",
            isUnderline
              ? "w-full justify-start gap-6 border-border border-b bg-transparent p-0"
              : isCard
                ? "h-10 gap-1 rounded-none bg-transparent p-0"
                : cn(
                    "w-fit gap-0.5 border border-border/60 bg-muted/80",
                    segmentListOuterSizeClassNames[resolvedSize],
                  ),
            className,
          )}
          data-size={resolvedSize}
          data-slot="tabs-list"
          data-variant={variant}
          {...props}
        >
          {children}
          {!isCard && (
            <TabsPrimitive.Indicator
              className={cn(
                "pointer-events-none absolute top-0 left-0 -z-1 transition-[width,height,translate] duration-200 ease-out motion-reduce:transition-none",
                isUnderline
                  ? "top-auto -bottom-px h-0.5 w-(--active-tab-width) translate-x-(--active-tab-left) translate-y-0 bg-primary"
                  : "h-(--active-tab-height) w-(--active-tab-width) translate-x-(--active-tab-left) translate-y-(--active-tab-top) rounded-md bg-control shadow-xs/8",
              )}
              data-slot="tabs-indicator"
            />
          )}
        </TabsPrimitive.List>
      </TabsStyleContext.Provider>
    );
  },
);
TabsList.displayName = "TabsList";

export interface TabsTriggerProps extends TabsPrimitive.Tab.Props {
  variant?: TabsVariant;
  size?: ControlSize;
}

export const TabsTab = React.forwardRef<HTMLElement, TabsTriggerProps>(
  ({ className, variant: explicitVariant, size: explicitSize, ...props }, ref) => {
    const context = React.useContext(TabsStyleContext);
    const variant = defaultTo(explicitVariant, context.variant);
    const size = defaultTo(explicitSize, context.size);
    const isUnderline = variant === "underline";
    const isCard = variant === "card";

    return (
      <TabsPrimitive.Tab
        ref={ref}
        className={cn(
          "group relative z-1 inline-flex shrink-0 cursor-pointer select-none items-center justify-center gap-1.5 whitespace-nowrap font-medium text-muted-foreground outline-none transition-colors",
          "hover:text-foreground focus-visible:ring-2 focus-visible:ring-ring",
          "disabled:pointer-events-none disabled:opacity-50 data-disabled:pointer-events-none data-disabled:opacity-50",
          "data-active:text-foreground",
          isUnderline
            ? underlineTabSizeClassNames[size]
            : isCard
              ? "rounded-t-lg border border-b-transparent bg-background px-3 py-2 text-sm data-active:bg-card"
              : cn("flex-1", segmentTabSizeClassNames[size]),
          className,
        )}
        data-size={size}
        data-slot="tabs-trigger"
        {...props}
      />
    );
  },
);
TabsTab.displayName = "TabsTrigger";

export interface TabsContentProps extends TabsPrimitive.Panel.Props {
  variant?: TabsVariant;
}

export const TabsPanel = React.forwardRef<HTMLDivElement, TabsContentProps>(
  ({ className, variant: _variant, ...props }, ref) => {
    return (
      <TabsPrimitive.Panel
        ref={ref}
        className={cn("flex-1 outline-none", className)}
        data-slot="tabs-content"
        {...props}
      />
    );
  },
);
TabsPanel.displayName = "TabsContent";

export {
  TabsPrimitive,
  TabsTab as TabsTrigger,
  TabsPanel as TabsContent,
};
