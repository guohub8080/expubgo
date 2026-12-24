"use client";

import type * as React from "react";
import {
  type ControlSize,
  ControlSizeProvider,
} from "@shadcn/lib/control-size";
import { cn } from "@shadcn/lib/utils";

export type PageContainerWidth = "narrow" | "default" | "wide" | "full";

const containerWidthClassNames: Record<PageContainerWidth, string> = {
  narrow: "max-w-3xl",
  default: "max-w-5xl",
  wide: "max-w-7xl",
  full: "max-w-none",
};

export interface PageContainerProps extends React.ComponentProps<"div"> {
  /**
   * 页面最大内容宽度：
   * - narrow  (768px):  单列设置页 / 账号配置页
   * - default (1024px): 标准列表 / 素材库 / 管理工作台
   * - wide    (1280px): 多栏工具台
   * - full    (100%):   重画布编辑器
   */
  width?: PageContainerWidth;
}

export function PageContainer({
  width = "default",
  className,
  ...props
}: PageContainerProps): React.ReactElement {
  return (
    <div
      className={cn(
        "mx-auto flex w-full flex-col gap-5 px-4 py-6 sm:px-6",
        containerWidthClassNames[width],
        className,
      )}
      data-slot="page-container"
      data-width={width}
      {...props}
    />
  );
}

export interface PageHeaderProps
  extends Omit<React.ComponentProps<"header">, "title"> {
  title: React.ReactNode;
  description?: React.ReactNode;
  icon?: React.ReactNode;
  meta?: React.ReactNode;
  actions?: React.ReactNode;
  actionSize?: ControlSize;
  bordered?: boolean;
}

/**
 * 标准左对齐工作台页头：
 * 取代居中悬浮胶囊角标与渐变大标题等营销套路；右侧动作区默认锁定为 32px (`sm`) 单一高度档。
 */
export function PageHeader({
  title,
  description,
  icon,
  meta,
  actions,
  actionSize = "sm",
  bordered = false,
  className,
  ...props
}: PageHeaderProps): React.ReactElement {
  return (
    <header
      className={cn(
        "flex flex-wrap items-center justify-between gap-3",
        bordered && "border-b border-border/80 pb-4",
        className,
      )}
      data-slot="page-header"
      {...props}
    >
      <div className="flex min-w-0 items-center gap-3">
        {icon && (
          <div
            className="flex size-9 shrink-0 items-center justify-center rounded-lg border border-border bg-card text-foreground shadow-xs/5 [&_svg:not([class*='size-'])]:size-4.5"
            data-slot="page-header-icon"
          >
            {icon}
          </div>
        )}
        <div className="min-w-0 space-y-0.5">
          <div className="flex flex-wrap items-center gap-2">
            <h1 className="truncate font-heading font-semibold text-foreground text-lg leading-snug tracking-tight">
              {title}
            </h1>
            {meta}
          </div>
          {description && (
            <p className="text-muted-foreground text-xs leading-relaxed">
              {description}
            </p>
          )}
        </div>
      </div>

      {actions && (
        <ControlSizeProvider size={actionSize}>
          <div
            className="flex shrink-0 flex-wrap items-center gap-2"
            data-slot="page-header-actions"
          >
            {actions}
          </div>
        </ControlSizeProvider>
      )}
    </header>
  );
}
