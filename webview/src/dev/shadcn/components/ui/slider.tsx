"use client"

import * as React from "react"
import { Slider as SliderPrimitive } from "@base-ui/react/slider"
import { isArray } from "es-toolkit/compat"
import { isNotNil } from "es-toolkit/predicate"

import { cn } from "../../lib/utils.ts"

export interface SliderProps
  extends Omit<
    SliderPrimitive.Root.Props<readonly number[]>,
    "value" | "defaultValue" | "onValueChange" | "onValueCommitted"
  > {
  value?: number[]
  defaultValue?: number[]
  onValueChange?: (value: number[]) => void
  onValueCommitted?: (value: number[]) => void
}

const Slider = React.forwardRef<HTMLDivElement, SliderProps>(
  (
    {
      className,
      value,
      defaultValue,
      min = 0,
      max = 100,
      onValueChange,
      onValueCommitted,
      ...props
    },
    ref
  ) => {
    const resolvedValues = isArray(value)
      ? value
      : isArray(defaultValue)
      ? defaultValue
      : [min]

    return (
      <SliderPrimitive.Root
        ref={ref}
        data-slot="slider"
        value={value}
        defaultValue={isNotNil(value) ? void 0 : defaultValue}
        min={min}
        max={max}
        onValueChange={(nextValue) => {
          onValueChange?.(isArray(nextValue) ? [...nextValue] : [nextValue])
        }}
        onValueCommitted={(nextValue) => {
          onValueCommitted?.(isArray(nextValue) ? [...nextValue] : [nextValue])
        }}
        className={cn(
          "relative flex w-full touch-none select-none items-center data-[disabled]:opacity-50",
          className
        )}
        {...props}
      >
        <SliderPrimitive.Control className="relative flex w-full touch-none select-none items-center">
          <SliderPrimitive.Track
            data-slot="slider-track"
            className="relative h-2 w-full grow overflow-hidden rounded-full bg-secondary"
          >
            <SliderPrimitive.Indicator
              data-slot="slider-range"
              className="h-full bg-primary select-none"
            />
          </SliderPrimitive.Track>
          {resolvedValues.map((_, index) => (
            <SliderPrimitive.Thumb
              key={index}
              index={index}
              data-slot="slider-thumb"
              className="block h-5 w-5 rounded-full border-2 border-primary bg-background ring-offset-background transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 disabled:pointer-events-none disabled:opacity-50 data-[disabled]:pointer-events-none"
            />
          ))}
        </SliderPrimitive.Control>
      </SliderPrimitive.Root>
    )
  }
)
Slider.displayName = "Slider"

export { Slider }
