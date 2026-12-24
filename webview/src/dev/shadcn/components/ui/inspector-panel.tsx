"use client";

import { isNotNil } from "es-toolkit/predicate";
import type * as React from "react";
import {
  type ControlSize,
  ControlSizeProvider,
} from "@shadcn/lib/control-size";
import { cn } from "@shadcn/lib/utils";

export interface InspectorPanelProps extends React.ComponentProps<"aside"> {
  /**
   * 属性检查器默认走 `xs` (28px) 高密度档位；常规侧栏可传 `sm` (32px)。
   */
  size?: ControlSize;
}

/**
 * 重画布 / 工具台专用高密度属性检查面板（如阴影工具、封面裁剪、词云、3D 编辑器）：
 * 统一标签列宽与等宽数值读数，确保所有滑块、输入框、分段切换沿同一条垂直分割轴对齐。
 */
export function InspectorPanel({
  size = "xs",
  className,
  children,
  ...props
}: InspectorPanelProps): React.ReactElement {
  return (
    <ControlSizeProvider size={size}>
      <aside
        className={cn(
          "flex flex-col divide-y divide-border/75 rounded-xl border border-border bg-card text-card-foreground shadow-xs/5",
          className,
        )}
        data-size={size}
        data-slot="inspector-panel"
        {...props}
      >
        {children}
      </aside>
    </ControlSizeProvider>
  );
}

export interface InspectorSectionProps
  extends Omit<React.ComponentProps<"section">, "title"> {
  title?: React.ReactNode;
  actions?: React.ReactNode;
}

export function InspectorSection({
  title,
  actions,
  className,
  children,
  ...props
}: InspectorSectionProps): React.ReactElement {
  const isHasHeader = isNotNil(title) ? true : isNotNil(actions);

  return (
    <section
      className={cn("flex flex-col gap-2.5 p-3.5", className)}
      data-slot="inspector-section"
      {...props}
    >
      {isHasHeader && (
        <div className="flex items-center justify-between gap-2">
          {isNotNil(title) && (
            <h3 className="font-semibold text-muted-foreground text-xs tracking-tight">
              {title}
            </h3>
          )}
          {isNotNil(actions) && (
            <div className="flex items-center gap-1">{actions}</div>
          )}
        </div>
      )}
      <div className="flex flex-col gap-2">{children}</div>
    </section>
  );
}

export interface InspectorRowProps extends React.ComponentProps<"div"> {
  label: React.ReactNode;
  valueText?: React.ReactNode;
  layout?: "inline" | "stack";
}

export function InspectorRow({
  label,
  valueText,
  layout = "inline",
  className,
  children,
  ...props
}: InspectorRowProps): React.ReactElement {
  if (layout === "stack") {
    return (
      <div
        className={cn("flex flex-col gap-1.5", className)}
        data-layout="stack"
        data-slot="inspector-row"
        {...props}
      >
        <div className="flex items-center justify-between gap-2">
          <span className="select-none text-muted-foreground text-xs">
            {label}
          </span>
          {isNotNil(valueText) && (
            <span className="font-mono text-[11px] text-foreground tabular-nums">
              {valueText}
            </span>
          )}
        </div>
        {children}
      </div>
    );
  }

  return (
    <div
      className={cn(
        "grid grid-cols-[5.25rem_minmax(0,1fr)] items-center gap-2.5",
        className,
      )}
      data-layout="inline"
      data-slot="inspector-row"
      {...props}
    >
      <span className="truncate select-none text-muted-foreground text-xs">
        {label}
      </span>
      <div className="flex min-w-0 items-center gap-2">
        <div className="min-w-0 flex-1">{children}</div>
        {isNotNil(valueText) && (
          <span className="w-10 shrink-0 text-right font-mono text-[11px] text-muted-foreground tabular-nums">
            {valueText}
          </span>
        )}
      </div>
    </div>
  );
}
