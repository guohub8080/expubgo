"use client";

import { isString } from "es-toolkit/predicate";
import { SearchIcon, XIcon } from "lucide-react";
import type * as React from "react";
import {
  type ControlSize,
  ControlSizeProvider,
  useResolvedControlSize,
} from "@shadcn/lib/control-size";
import { cn } from "@shadcn/lib/utils";
import type { InputProps } from "@shadcn/components/ui/input";
import {
  InputGroup,
  InputGroupAddon,
  InputGroupInput,
} from "@shadcn/components/ui/input-group";

export interface ToolbarRowProps extends React.ComponentProps<"div"> {
  /**
   * 锁死整行所有交互控件（Tabs / SegmentedControl / SearchInput / Input / Select / Button / Pagination）
   * 为同一像素外高，默认 `sm` (32px)，彻底消除同一排 h-7 / h-8 / h-9 混排错位。
   */
  size?: ControlSize;
}

export function ToolbarRow({
  size = "sm",
  className,
  children,
  ...props
}: ToolbarRowProps): React.ReactElement {
  return (
    <ControlSizeProvider size={size}>
      <div
        className={cn(
          "flex flex-wrap items-center justify-between gap-2.5",
          className,
        )}
        data-size={size}
        data-slot="toolbar-row"
        {...props}
      >
        {children}
      </div>
    </ControlSizeProvider>
  );
}

export function ToolbarCluster({
  className,
  ...props
}: React.ComponentProps<"div">): React.ReactElement {
  return (
    <div
      className={cn("flex flex-wrap items-center gap-2", className)}
      data-slot="toolbar-cluster"
      {...props}
    />
  );
}

export interface SearchInputProps
  extends Omit<InputProps, "size" | "type" | "onChange"> {
  size?: ControlSize;
  value?: string;
  onValueChange?: (value: string) => void;
  onChange?: React.ChangeEventHandler<HTMLInputElement>;
  onClear?: () => void;
  clearLabel?: string;
  containerClassName?: string;
}

/**
 * 标准实底搜索框：
 * 基于 InputGroup 构建，自动继承 ToolbarRow 高度档位，内置放大镜与一键清空按钮。
 */
export function SearchInput({
  size,
  value,
  onValueChange,
  onChange,
  onClear,
  clearLabel = "清空搜索",
  containerClassName,
  className,
  disabled,
  ...props
}: SearchInputProps): React.ReactElement {
  const resolvedSize = useResolvedControlSize(size, "sm");
  const isHasValue = isString(value) && value.length > 0;

  return (
    <InputGroup
      className={cn("w-full sm:w-64", containerClassName)}
      data-slot="search-input"
      size={resolvedSize}
    >
      <InputGroupAddon align="inline-start">
        <SearchIcon className="opacity-70" />
      </InputGroupAddon>
      <InputGroupInput
        className={className}
        disabled={disabled}
        onChange={(event) => {
          onChange?.(event);
          onValueChange?.(event.target.value);
        }}
        type="search"
        value={value}
        {...props}
      />
      {isHasValue && !disabled && (
        <InputGroupAddon align="inline-end">
          <button
            aria-label={clearLabel}
            className="inline-flex size-4.5 cursor-pointer items-center justify-center rounded-sm text-muted-foreground transition-colors hover:bg-accent hover:text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
            onClick={() => {
              if (onClear) {
                onClear();
              } else {
                onValueChange?.("");
              }
            }}
            title={clearLabel}
            type="button"
          >
            <XIcon className="size-3.5" />
          </button>
        </InputGroupAddon>
      )}
    </InputGroup>
  );
}
