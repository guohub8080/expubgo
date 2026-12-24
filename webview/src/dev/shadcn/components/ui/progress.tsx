"use client";

import { Progress as ProgressPrimitive } from "@base-ui/react/progress";
import { isNotNil } from "es-toolkit/predicate";
import type * as React from "react";
import { cn } from "@shadcn/lib/utils";

export function Progress({
  className,
  value,
  children,
  ...props
}: ProgressPrimitive.Root.Props): React.ReactElement {
  return (
    <ProgressPrimitive.Root
      className={cn("flex w-full flex-col gap-1.5", className)}
      data-slot="progress"
      value={value}
      {...props}
    >
      {isNotNil(children) ? (
        children
      ) : (
        <ProgressTrack>
          <ProgressIndicator />
        </ProgressTrack>
      )}
    </ProgressPrimitive.Root>
  );
}

export function ProgressLabel({
  className,
  ...props
}: ProgressPrimitive.Label.Props): React.ReactElement {
  return (
    <ProgressPrimitive.Label
      className={cn("font-medium text-foreground text-xs", className)}
      data-slot="progress-label"
      {...props}
    />
  );
}

export function ProgressValue({
  className,
  ...props
}: ProgressPrimitive.Value.Props): React.ReactElement {
  return (
    <ProgressPrimitive.Value
      className={cn(
        "font-mono text-muted-foreground text-xs tabular-nums",
        className,
      )}
      data-slot="progress-value"
      {...props}
    />
  );
}

export function ProgressTrack({
  className,
  ...props
}: ProgressPrimitive.Track.Props): React.ReactElement {
  return (
    <ProgressPrimitive.Track
      className={cn(
        "relative block h-1.5 w-full overflow-hidden rounded-full bg-muted",
        className,
      )}
      data-slot="progress-track"
      {...props}
    />
  );
}

export function ProgressIndicator({
  className,
  ...props
}: ProgressPrimitive.Indicator.Props): React.ReactElement {
  return (
    <ProgressPrimitive.Indicator
      className={cn(
        "block h-full bg-primary transition-[width] duration-300 ease-out motion-reduce:transition-none",
        className,
      )}
      data-slot="progress-indicator"
      {...props}
    />
  );
}
