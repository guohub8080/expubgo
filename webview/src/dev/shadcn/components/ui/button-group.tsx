"use client";

import * as React from "react";
import { cn } from "@shadcn/lib/utils";

/**
 * 连体按钮组：一行多段、段间竖线分隔（segmented），实心控件表面 `bg-control` 不漏底。
 */
export function ButtonGroup({
  className,
  ...props
}: React.HTMLAttributes<HTMLDivElement>): React.ReactElement {
  return (
    <div
      className={cn(
        "flex w-full items-stretch overflow-hidden rounded-lg border border-input bg-control shadow-xs/5",
        className,
      )}
      data-slot="button-group"
      role="group"
      {...props}
    />
  );
}

/**
 * 按钮组子项：首尾圆角由容器裁切；非首项左缘画分隔线。
 */
export const ButtonGroupItem = React.forwardRef<
  HTMLButtonElement,
  React.ButtonHTMLAttributes<HTMLButtonElement>
>(({ className, type = "button", ...props }, ref) => {
  return (
    <button
      ref={ref}
      className={cn(
        "flex flex-1 cursor-pointer select-none items-center justify-center gap-2 whitespace-nowrap px-3 font-medium text-foreground text-sm outline-none transition-colors",
        "hover:bg-accent/70 active:bg-accent",
        "focus-visible:ring-[3px] focus-visible:ring-ring/28",
        "disabled:pointer-events-none disabled:opacity-50",
        "not-first:border-border not-first:border-l [&_svg:not([class*='size-'])]:size-4 [&_svg]:pointer-events-none [&_svg]:shrink-0",
        className,
      )}
      data-slot="button-group-item"
      type={type}
      {...props}
    />
  );
});
ButtonGroupItem.displayName = "ButtonGroupItem";

/**
 * 表格化按钮区：多行结构，行间横线、格间竖线、外围统一实底边框圆角。
 */
export function ButtonTable({
  className,
  ...props
}: React.HTMLAttributes<HTMLDivElement>): React.ReactElement {
  return (
    <div
      className={cn(
        "flex w-full flex-col overflow-hidden rounded-lg border border-input bg-control shadow-xs/5",
        className,
      )}
      data-slot="button-table"
      role="group"
      {...props}
    />
  );
}

/**
 * 按钮表的一行：行内横排若干 ButtonGroupItem（格子），行与行之间横线分隔。
 */
export function ButtonTableRow({
  className,
  ...props
}: React.HTMLAttributes<HTMLDivElement>): React.ReactElement {
  return (
    <div
      className={cn(
        "flex items-stretch not-first:border-border not-first:border-t",
        className,
      )}
      data-slot="button-table-row"
      {...props}
    />
  );
}
