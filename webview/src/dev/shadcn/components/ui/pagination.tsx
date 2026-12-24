"use client";

import { mergeProps } from "@base-ui/react/merge-props";
import { useRender } from "@base-ui/react/use-render";
import { defaultTo } from "es-toolkit/compat";
import { isNotNil } from "es-toolkit/predicate";
import {
  ChevronLeftIcon,
  ChevronRightIcon,
  MoreHorizontalIcon,
} from "lucide-react";
import type * as React from "react";
import {
  type ControlSize,
  useResolvedControlSize,
} from "@shadcn/lib/control-size";
import { cn } from "@shadcn/lib/utils";
import { type ButtonProps, buttonVariants } from "@shadcn/components/ui/button";

export function Pagination({
  className,
  ...props
}: React.ComponentProps<"nav">): React.ReactElement {
  return (
    <nav
      aria-label="分页"
      className={cn("mx-auto flex w-full items-center justify-center", className)}
      data-slot="pagination"
      role="navigation"
      {...props}
    />
  );
}

export function PaginationContent({
  className,
  ...props
}: React.ComponentProps<"ul">): React.ReactElement {
  return (
    <ul
      className={cn("flex flex-row select-none items-center gap-1", className)}
      data-slot="pagination-content"
      {...props}
    />
  );
}

export function PaginationItem(
  props: React.ComponentProps<"li">,
): React.ReactElement {
  return <li data-slot="pagination-item" {...props} />;
}

export type PaginationLinkProps = {
  isActive?: boolean;
  size?: ButtonProps["size"];
} & useRender.ComponentProps<"a">;

export function PaginationLink({
  className,
  isActive,
  size,
  render,
  ...props
}: PaginationLinkProps): React.ReactElement {
  const inherited = useResolvedControlSize(void 0, "sm");
  const fallbackIconSize: ButtonProps["size"] =
    inherited === "xs"
      ? "icon-xs"
      : inherited === "sm"
        ? "icon-sm"
        : "icon";
  const resolvedSize: ButtonProps["size"] = defaultTo(size, fallbackIconSize);

  const defaultProps = {
    "aria-current": isActive ? ("page" as const) : void 0,
    className: cn(
      buttonVariants({
        size: resolvedSize,
        variant: isActive ? "outline" : "ghost",
      }),
      "select-none font-mono tabular-nums",
      className,
    ),
    "data-active": isActive ? true : void 0,
    "data-slot": "pagination-link",
  };

  return useRender({
    defaultTagName: "a",
    props: mergeProps<"a">(defaultProps, props),
    render,
  });
}

export function PaginationPrevious({
  className,
  size,
  children,
  ...props
}: React.ComponentProps<typeof PaginationLink>): React.ReactElement {
  const inherited: ControlSize = useResolvedControlSize(void 0, "sm");
  return (
    <PaginationLink
      aria-label="上一页"
      className={cn("gap-1 px-2.5", className)}
      size={defaultTo(size, inherited)}
      {...props}
    >
      <ChevronLeftIcon className="size-3.5" />
      {isNotNil(children) ? children : <span className="hidden sm:block">上一页</span>}
    </PaginationLink>
  );
}

export function PaginationNext({
  className,
  size,
  children,
  ...props
}: React.ComponentProps<typeof PaginationLink>): React.ReactElement {
  const inherited: ControlSize = useResolvedControlSize(void 0, "sm");
  return (
    <PaginationLink
      aria-label="下一页"
      className={cn("gap-1 px-2.5", className)}
      size={defaultTo(size, inherited)}
      {...props}
    >
      {isNotNil(children) ? children : <span className="hidden sm:block">下一页</span>}
      <ChevronRightIcon className="size-3.5" />
    </PaginationLink>
  );
}

export function PaginationEllipsis({
  className,
  ...props
}: React.ComponentProps<"span">): React.ReactElement {
  return (
    <span
      aria-hidden="true"
      className={cn(
        "flex size-8 select-none items-center justify-center text-muted-foreground",
        className,
      )}
      data-slot="pagination-ellipsis"
      {...props}
    >
      <MoreHorizontalIcon className="size-4" />
      <span className="sr-only">更多页</span>
    </span>
  );
}
