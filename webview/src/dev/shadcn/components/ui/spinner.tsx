import { Loader2Icon } from "lucide-react";
import type * as React from "react";
import { cn } from "@shadcn/lib/utils";

export function Spinner({
  className,
  ...props
}: React.ComponentProps<typeof Loader2Icon>): React.ReactElement {
  return (
    <Loader2Icon
      aria-label="加载中"
      className={cn("size-4 shrink-0 animate-spin", className)}
      data-slot="spinner"
      role="status"
      {...props}
    />
  );
}
