"use client";

import * as React from "react";
import { Slider as SliderPrimitive } from "@base-ui/react/slider";
import { isArray } from "es-toolkit/compat";
import { isNotNil, isNumber } from "es-toolkit/predicate";
import { cn } from "@shadcn/lib/utils";

export interface SliderProps
  extends Omit<
      SliderPrimitive.Root.Props<readonly number[]>,
      "value" | "defaultValue" | "onValueChange" | "onValueCommitted"
    >,
    Pick<SliderPrimitive.Thumb.Props, "getAriaLabel"> {
  value?: number | readonly number[];
  defaultValue?: number | readonly number[];
  onValueChange?: (value: number[]) => void;
  onValueCommitted?: (value: number[]) => void;
}

function normalizeSliderArray(
  raw: number | readonly number[] | undefined,
): readonly number[] | undefined {
  if (!isNotNil(raw)) {
    return void 0;
  }
  return isNumber(raw) ? [raw] : raw;
}

export const Slider = React.forwardRef<HTMLDivElement, SliderProps>(
  (
    {
      className,
      getAriaLabel,
      children,
      defaultValue,
      value,
      min = 0,
      max = 100,
      onValueChange,
      onValueCommitted,
      ...props
    },
    ref,
  ) => {
    const normalizedValue = normalizeSliderArray(value);
    const normalizedDefaultValue = normalizeSliderArray(defaultValue);

    const resolvedValues = isNotNil(normalizedValue)
      ? normalizedValue
      : isNotNil(normalizedDefaultValue)
        ? normalizedDefaultValue
        : [min];

    return (
      <SliderPrimitive.Root
        ref={ref}
        className={cn(
          "relative flex w-full touch-none select-none items-center data-disabled:opacity-50",
          className,
        )}
        data-slot="slider"
        defaultValue={isNotNil(normalizedValue) ? void 0 : normalizedDefaultValue}
        max={max}
        min={min}
        onValueChange={(nextValue) => {
          onValueChange?.(isArray(nextValue) ? [...nextValue] : [nextValue]);
        }}
        onValueCommitted={(nextValue) => {
          onValueCommitted?.(isArray(nextValue) ? [...nextValue] : [nextValue]);
        }}
        thumbAlignment="edge"
        value={normalizedValue}
        {...props}
      >
        {children}
        <SliderPrimitive.Control
          className="relative flex w-full touch-none select-none items-center py-1.5 data-disabled:pointer-events-none data-[orientation=vertical]:h-full data-[orientation=vertical]:min-h-36 data-[orientation=vertical]:flex-col"
          data-slot="slider-control"
        >
          <SliderPrimitive.Track
            className="relative grow select-none rounded-full bg-muted data-[orientation=horizontal]:h-1.5 data-[orientation=vertical]:h-full data-[orientation=horizontal]:w-full data-[orientation=vertical]:w-1.5"
            data-slot="slider-track"
          >
            <SliderPrimitive.Indicator
              className="select-none rounded-full bg-primary data-[orientation=horizontal]:h-full data-[orientation=vertical]:w-full"
              data-slot="slider-range"
            />
            {resolvedValues.map((_, index) => (
              <SliderPrimitive.Thumb
                className="block size-4 shrink-0 cursor-grab rounded-full border-2 border-primary bg-control shadow-xs outline-none transition-[box-shadow,transform] hover:scale-105 focus-visible:ring-[3px] focus-visible:ring-ring/28 active:cursor-grabbing data-disabled:pointer-events-none"
                data-slot="slider-thumb"
                getAriaLabel={getAriaLabel}
                index={index}
                key={index}
              />
            ))}
          </SliderPrimitive.Track>
        </SliderPrimitive.Control>
      </SliderPrimitive.Root>
    );
  },
);
Slider.displayName = "Slider";
