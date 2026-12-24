"use client";

import { isNotNil } from "es-toolkit/predicate";
import { RotateCcwIcon } from "lucide-react";
import type * as React from "react";
import {
  type ControlSize,
  ControlSizeProvider,
} from "@shadcn/lib/control-size";
import { cn } from "@shadcn/lib/utils";
import { Button } from "@shadcn/components/ui/button";
import {
  Frame,
  FrameDescription,
  FrameFooter,
  FrameHeader,
  FramePanel,
  FrameTitle,
} from "@shadcn/components/ui/frame";

export interface SettingSectionProps
  extends Omit<React.ComponentProps<typeof Frame>, "title"> {
  title?: React.ReactNode;
  description?: React.ReactNode;
  actions?: React.ReactNode;
  /**
   * 恢复默认回调：统一渲染为克制的 `ghost` + `xs` 按钮，禁止在设置页使用刺眼的大红 `destructive` 重置按钮。
   */
  onReset?: () => void;
  resetLabel?: string;
  resetDisabled?: boolean;
  footer?: React.ReactNode;
  controlSize?: ControlSize;
}

/**
 * 标准设置分组容器（基于 coss 双层描边 Frame）：
 * 内部由一条条水平基线对齐的 `<SettingRow>` 组成，取代高低参差的双列拼图 Card。
 */
export function SettingSection({
  title,
  description,
  actions,
  onReset,
  resetLabel = "恢复默认",
  resetDisabled = false,
  footer,
  controlSize = "sm",
  className,
  children,
  ...props
}: SettingSectionProps): React.ReactElement {
  const isHasActions = isNotNil(actions) ? true : isNotNil(onReset);
  const isHasHeader = isNotNil(title)
    ? true
    : isNotNil(description)
      ? true
      : isHasActions;

  return (
    <ControlSizeProvider size={controlSize}>
      <Frame className={className} data-slot="setting-section" {...props}>
        {isHasHeader && (
          <FrameHeader>
            <div className="min-w-0 space-y-0.5">
              {isNotNil(title) && <FrameTitle>{title}</FrameTitle>}
              {isNotNil(description) && (
                <FrameDescription>{description}</FrameDescription>
              )}
            </div>
            {isHasActions && (
              <div className="flex shrink-0 items-center gap-1.5">
                {actions}
                {isNotNil(onReset) && (
                  <Button
                    className="text-muted-foreground hover:text-foreground"
                    disabled={resetDisabled}
                    onClick={onReset}
                    size="xs"
                    variant="ghost"
                  >
                    <RotateCcwIcon className="size-3" />
                    {resetLabel}
                  </Button>
                )}
              </div>
            )}
          </FrameHeader>
        )}
        <FramePanel className="divide-y divide-border/70 p-0">
          {children}
        </FramePanel>
        {isNotNil(footer) && <FrameFooter>{footer}</FrameFooter>}
      </Frame>
    </ControlSizeProvider>
  );
}

export interface SettingRowProps
  extends Omit<React.ComponentProps<"div">, "title"> {
  label: React.ReactNode;
  description?: React.ReactNode;
  badge?: React.ReactNode;
  /**
   * - inline: 左说明 + 右控件水平基线对齐（适用于 Switch / Select / Input / 单行按钮）
   * - stack:  上下堆叠（适用于多列主题色板、长滑块、表格等整宽控件）
   */
  layout?: "inline" | "stack";
  children?: React.ReactNode;
}

export function SettingRow({
  label,
  description,
  badge,
  layout = "inline",
  className,
  children,
  ...props
}: SettingRowProps): React.ReactElement {
  return (
    <div
      className={cn(
        "px-4 py-3 sm:px-5 sm:py-3.5",
        layout === "inline"
          ? "flex flex-wrap items-center justify-between gap-x-4 gap-y-2.5"
          : "flex flex-col gap-3",
        className,
      )}
      data-layout={layout}
      data-slot="setting-row"
      {...props}
    >
      <div className="min-w-[10.5rem] flex-1 space-y-0.5">
        <div className="flex flex-wrap items-center gap-2">
          <div className="font-medium text-foreground text-sm leading-snug">
            {label}
          </div>
          {badge}
        </div>
        {isNotNil(description) && (
          <div className="text-muted-foreground text-xs leading-relaxed">
            {description}
          </div>
        )}
      </div>
      {isNotNil(children) && (
        <div
          className={cn(
            layout === "inline"
              ? "flex shrink-0 items-center justify-end has-[>.w-full]:w-full min-[480px]:has-[>.w-full]:w-auto"
              : "w-full",
          )}
          data-slot="setting-row-control"
        >
          {children}
        </div>
      )}
    </div>
  );
}
