"use client";

import * as React from "react";
import { Select as SelectPrimitive } from "@base-ui/react/select";
import { isObject } from "es-toolkit/compat";
import { isNotNil, isString } from "es-toolkit/predicate";
import {
  CheckIcon,
  ChevronDownIcon,
  ChevronsUpDownIcon,
  ChevronUpIcon,
} from "lucide-react";
import {
  type ControlSize,
  useResolvedControlSize,
} from "@shadcn/lib/control-size";
import { cn } from "@shadcn/lib/utils";

const SelectInGroupContext = React.createContext(false);

/**
 * 递归从 `<Select>` 子树收集 `<SelectItem value={...}>{label}</SelectItem>` 映射，
 * 使调用方无需手传 `items` 属性即可在未展开态与 SSR 预渲染阶段正确显示选中项标签。
 */
function collectSelectItemsFromChildren(
  nodes: React.ReactNode,
  acc: Record<string, React.ReactNode> = {},
): Record<string, React.ReactNode> {
  React.Children.forEach(nodes, (child) => {
    if (!React.isValidElement(child) || !isObject(child.props)) return;
    const childProps = child.props as {
      value?: unknown;
      children?: React.ReactNode;
    };
    if (child.type === SelectItem && isString(childProps.value)) {
      acc[childProps.value] = childProps.children;
      return;
    }
    if (isNotNil(childProps.children)) {
      collectSelectItemsFromChildren(childProps.children, acc);
    }
  });
  return acc;
}

export interface SelectProps
  extends Omit<
    SelectPrimitive.Root.Props<string, false>,
    "value" | "defaultValue" | "onValueChange"
  > {
  value?: string;
  defaultValue?: string;
  onValueChange?: (value: string) => void;
}

export function Select({
  children,
  items,
  value,
  defaultValue,
  onValueChange,
  ...props
}: SelectProps): React.ReactElement {
  const resolvedItems = React.useMemo(() => {
    if (isNotNil(items)) return items;
    return collectSelectItemsFromChildren(children);
  }, [children, items]);

  return (
    <SelectPrimitive.Root
      defaultValue={defaultValue}
      items={resolvedItems}
      onValueChange={(nextValue) => {
        if (isString(nextValue)) {
          onValueChange?.(nextValue);
        }
      }}
      value={value}
      {...props}
    >
      {children}
    </SelectPrimitive.Root>
  );
}

const selectTriggerSizeClassNames: Record<ControlSize, string> = {
  xs: "h-7 rounded-md px-2.5 text-xs before:rounded-[calc(var(--radius-md)-1px)]",
  sm: "h-8 rounded-lg px-3 text-xs",
  default: "h-9 rounded-lg px-3 text-sm",
  lg: "h-10 rounded-lg px-3.5 text-sm",
};

export function SelectTrigger({
  className,
  size,
  children,
  ...props
}: SelectPrimitive.Trigger.Props & {
  size?: ControlSize;
}): React.ReactElement {
  const resolvedSize = useResolvedControlSize(size, "default");

  return (
    <SelectPrimitive.Trigger
      className={cn(
        "relative inline-flex w-fit min-w-24 cursor-pointer select-none items-center justify-between gap-2 whitespace-nowrap border border-input bg-control bg-clip-padding text-left text-foreground shadow-xs/5 outline-none ring-ring/28 transition-[border-color,box-shadow]",
        "before:pointer-events-none before:absolute before:inset-0 before:rounded-[calc(var(--radius-lg)-1px)]",
        "not-data-disabled:not-focus-visible:not-aria-invalid:not-data-pressed:before:shadow-[0_1px_rgb(0_0_0/0.04)] dark:not-data-disabled:not-focus-visible:not-aria-invalid:not-data-pressed:before:shadow-[0_-1px_rgb(255_255_255/0.06)]",
        "focus-visible:border-ring focus-visible:ring-[3px]",
        "aria-invalid:border-destructive/50 disabled:cursor-not-allowed disabled:opacity-50 data-disabled:pointer-events-none data-disabled:opacity-50",
        "data-placeholder:text-muted-foreground *:data-[slot=select-value]:line-clamp-1 *:data-[slot=select-value]:flex *:data-[slot=select-value]:items-center *:data-[slot=select-value]:gap-2 [&_svg:not([class*='size-'])]:size-4 [&_svg]:pointer-events-none [&_svg]:shrink-0",
        selectTriggerSizeClassNames[resolvedSize],
        className,
      )}
      data-size={resolvedSize}
      data-slot="select-trigger"
      {...props}
    >
      {children}
      <SelectPrimitive.Icon className="flex items-center" data-slot="select-icon">
        <ChevronsUpDownIcon className="size-3.5 shrink-0 opacity-60" />
      </SelectPrimitive.Icon>
    </SelectPrimitive.Trigger>
  );
}

export function SelectValue({
  className,
  ...props
}: SelectPrimitive.Value.Props): React.ReactElement {
  return (
    <SelectPrimitive.Value
      className={cn(
        "flex-1 truncate data-placeholder:text-muted-foreground",
        className,
      )}
      data-slot="select-value"
      {...props}
    />
  );
}

export interface SelectContentProps
  extends SelectPrimitive.Popup.Props,
    Pick<
      SelectPrimitive.Positioner.Props,
      "align" | "alignOffset" | "side" | "sideOffset" | "alignItemWithTrigger"
    > {
  position?: "popper" | "item-aligned";
  portalProps?: SelectPrimitive.Portal.Props;
}

export function SelectPopup({
  className,
  children,
  position = "popper",
  side = "bottom",
  sideOffset = 4,
  align = "start",
  alignOffset = 0,
  alignItemWithTrigger,
  portalProps,
  ...props
}: SelectContentProps): React.ReactElement {
  const isItemAligned = isNotNil(alignItemWithTrigger)
    ? alignItemWithTrigger
    : position === "item-aligned";

  return (
    <SelectPrimitive.Portal {...portalProps}>
      <SelectPrimitive.Positioner
        align={align}
        alignItemWithTrigger={isItemAligned}
        alignOffset={alignOffset}
        className="z-80 select-none outline-none"
        data-slot="select-positioner"
        side={side}
        sideOffset={sideOffset}
      >
        <SelectPrimitive.Popup
          className={cn(
            "max-h-[min(22rem,var(--available-height))] min-w-[max(var(--anchor-width),8rem)] origin-(--transform-origin) overflow-y-auto overflow-x-hidden rounded-lg border border-border bg-popover text-popover-foreground shadow-lg/12 outline-none transition-[transform,scale,opacity] duration-150 ease-out",
            "data-ending-style:scale-97 data-ending-style:opacity-0 data-starting-style:scale-97 data-starting-style:opacity-0 motion-reduce:transition-none",
            className,
          )}
          data-slot="select-content"
          {...props}
        >
          <SelectScrollUpButton />
          <SelectPrimitive.List
            className="scroll-my-1 p-1 outline-none"
            data-slot="select-list"
          >
            {children}
          </SelectPrimitive.List>
          <SelectScrollDownButton />
        </SelectPrimitive.Popup>
      </SelectPrimitive.Positioner>
    </SelectPrimitive.Portal>
  );
}

export function SelectItem({
  className,
  children,
  ...props
}: SelectPrimitive.Item.Props): React.ReactElement {
  return (
    <SelectPrimitive.Item
      className={cn(
        "relative grid min-h-8 w-full cursor-pointer select-none grid-cols-[1rem_1fr] items-center gap-2 rounded-md py-1.5 ps-2 pe-3 text-foreground text-sm outline-none transition-colors",
        "data-highlighted:bg-accent data-highlighted:text-accent-foreground",
        "data-disabled:pointer-events-none data-disabled:opacity-50",
        className,
      )}
      data-slot="select-item"
      {...props}
    >
      <SelectPrimitive.ItemIndicator className="col-start-1 flex items-center justify-center">
        <CheckIcon className="size-3.5 text-primary" />
      </SelectPrimitive.ItemIndicator>
      <SelectPrimitive.ItemText className="col-start-2 truncate">
        {children}
      </SelectPrimitive.ItemText>
    </SelectPrimitive.Item>
  );
}
SelectItem.displayName = "SelectItem";

export function SelectGroup({
  children,
  ...props
}: SelectPrimitive.Group.Props): React.ReactElement {
  return (
    <SelectInGroupContext.Provider value={true}>
      <SelectPrimitive.Group data-slot="select-group" {...props}>
        {children}
      </SelectPrimitive.Group>
    </SelectInGroupContext.Provider>
  );
}

export function SelectGroupLabel({
  className,
  ...props
}: SelectPrimitive.GroupLabel.Props): React.ReactElement {
  const isInsideGroup = React.useContext(SelectInGroupContext);

  if (!isInsideGroup) {
    return (
      <div
        className={cn(
          "px-2 py-1.5 font-medium text-muted-foreground text-xs",
          className,
        )}
        data-slot="select-label"
        {...(props as React.ComponentProps<"div">)}
      />
    );
  }

  return (
    <SelectPrimitive.GroupLabel
      className={cn(
        "px-2 py-1.5 font-medium text-muted-foreground text-xs",
        className,
      )}
      data-slot="select-label"
      {...props}
    />
  );
}

export function SelectSeparator({
  className,
  ...props
}: SelectPrimitive.Separator.Props): React.ReactElement {
  return (
    <SelectPrimitive.Separator
      className={cn("pointer-events-none mx-1 my-1 h-px bg-border", className)}
      data-slot="select-separator"
      {...props}
    />
  );
}

export function SelectScrollUpButton({
  className,
  ...props
}: SelectPrimitive.ScrollUpArrow.Props): React.ReactElement {
  return (
    <SelectPrimitive.ScrollUpArrow
      className={cn(
        "flex w-full cursor-default items-center justify-center py-1 text-muted-foreground",
        className,
      )}
      data-slot="select-scroll-up-button"
      {...props}
    >
      <ChevronUpIcon className="size-3.5" />
    </SelectPrimitive.ScrollUpArrow>
  );
}

export function SelectScrollDownButton({
  className,
  ...props
}: SelectPrimitive.ScrollDownArrow.Props): React.ReactElement {
  return (
    <SelectPrimitive.ScrollDownArrow
      className={cn(
        "flex w-full cursor-default items-center justify-center py-1 text-muted-foreground",
        className,
      )}
      data-slot="select-scroll-down-button"
      {...props}
    >
      <ChevronDownIcon className="size-3.5" />
    </SelectPrimitive.ScrollDownArrow>
  );
}

export {
  SelectPrimitive,
  SelectPopup as SelectContent,
  SelectGroupLabel as SelectLabel,
};
