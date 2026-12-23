import * as React from "react"
import { Tabs as TabsPrimitive } from "@base-ui/react/tabs"

import { cn } from "../../lib/utils.ts"

const Tabs = TabsPrimitive.Root

type TabsVariant = "segment" | "card" | "underline"

interface ListProps extends TabsPrimitive.List.Props {
  variant?: TabsVariant
}

const TabsList = React.forwardRef<HTMLDivElement, ListProps>(
  ({ className, variant = "segment", ...props }, ref) => {
    const base =
      variant === "card"
        ? "inline-flex h-10 items-center gap-1 rounded-none bg-transparent p-0"
        : variant === "underline"
        ? "inline-flex h-10 items-center gap-6 bg-transparent p-0 text-muted-foreground"
        : "inline-flex h-9 items-center justify-center rounded-lg bg-muted p-1 text-muted-foreground"
    return (
      <TabsPrimitive.List
        ref={ref}
        data-slot="tabs-list"
        className={cn(base, className)}
        {...props}
      />
    )
  }
)
TabsList.displayName = "TabsList"

interface TriggerProps extends TabsPrimitive.Tab.Props {
  variant?: TabsVariant
}

const TabsTrigger = React.forwardRef<HTMLElement, TriggerProps>(
  ({ className, variant = "segment", ...props }, ref) => {
    const base =
      variant === "card"
        ? [
            "inline-flex items-center justify-center whitespace-nowrap rounded-t-md",
            "px-3 py-2 text-sm font-medium ring-offset-background transition-all",
            "border border-b-transparent bg-background",
            "data-[active]:bg-card data-[active]:text-foreground",
            "focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2",
            "disabled:pointer-events-none disabled:opacity-50 data-[disabled]:pointer-events-none data-[disabled]:opacity-50",
          ].join(" ")
        : variant === "underline"
        ? [
            "inline-flex items-center justify-center whitespace-nowrap rounded-none bg-transparent",
            "px-1 py-2 text-sm font-medium ring-offset-background transition-all",
            "border-b-2 border-transparent text-muted-foreground",
            "data-[active]:text-foreground data-[active]:border-foreground",
            "focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2",
            "disabled:pointer-events-none disabled:opacity-50 data-[disabled]:pointer-events-none data-[disabled]:opacity-50",
          ].join(" ")
        : [
            "inline-flex items-center justify-center whitespace-nowrap rounded-md px-3 py-1.5 text-sm font-medium ring-offset-background transition-all",
            "focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2",
            "disabled:pointer-events-none disabled:opacity-50 data-[disabled]:pointer-events-none data-[disabled]:opacity-50",
            "data-[active]:bg-background data-[active]:text-foreground data-[active]:shadow",
          ].join(" ")
    return (
      <TabsPrimitive.Tab
        ref={ref}
        data-slot="tabs-trigger"
        className={cn(base, className)}
        {...props}
      />
    )
  }
)
TabsTrigger.displayName = "TabsTrigger"

interface ContentProps extends TabsPrimitive.Panel.Props {
  variant?: TabsVariant
}

const TabsContent = React.forwardRef<HTMLDivElement, ContentProps>(
  ({ className, variant = "segment", ...props }, ref) => {
    const base =
      variant === "card"
        ? "mt-0 ring-offset-background focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2"
        : "mt-2 ring-offset-background focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2"
    return (
      <TabsPrimitive.Panel
        ref={ref}
        data-slot="tabs-content"
        className={cn(base, className)}
        {...props}
      />
    )
  }
)
TabsContent.displayName = "TabsContent"

export { Tabs, TabsList, TabsTrigger, TabsContent }
