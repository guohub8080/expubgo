"use client";

import * as React from "react";
import { Input as InputPrimitive } from "@base-ui/react/input";
import { isFunction, isNumber, isString } from "es-toolkit/predicate";
import {
  type ControlSize,
  useResolvedControlSize,
} from "@shadcn/lib/control-size";
import { cn } from "@shadcn/lib/utils";

const inputSizeClassNames: Record<ControlSize, string> = {
  xs: "h-7 rounded-md px-2.5 text-xs",
  sm: "h-8 rounded-lg px-3 text-xs",
  default: "h-9 rounded-lg px-3 text-sm",
  lg: "h-10 rounded-lg px-3.5 text-sm",
};

export type InputProps = Omit<
  InputPrimitive.Props & React.RefAttributes<HTMLInputElement>,
  "size"
> & {
  size?: ControlSize | number;
  unstyled?: boolean;
  nativeInput?: boolean;
};

export const Input = React.forwardRef<HTMLInputElement, InputProps>(
  (
    {
      className,
      size,
      unstyled = false,
      nativeInput = false,
      style,
      ...props
    },
    ref,
  ) => {
    const explicitControlSize = isString(size) ? size : void 0;
    const inheritedSize = useResolvedControlSize(explicitControlSize, "default");
    const resolvedSize: ControlSize = isString(size) ? size : inheritedSize;
    const htmlNumericSize = isNumber(size) ? size : void 0;

    const mergedClassName = cn(
      "w-full min-w-0 outline-none transition-[border-color,box-shadow] selection:bg-primary selection:text-primary-foreground placeholder:text-muted-foreground/72",
      "autofill:[transition:background-color_5000000s_ease-in-out_0s] autofill:[-webkit-text-fill-color:var(--color-foreground,var(--expub-color-foreground))]",
      props.type === "search" &&
        "[&::-webkit-search-cancel-button]:appearance-none [&::-webkit-search-decoration]:appearance-none [&::-webkit-search-results-button]:appearance-none [&::-webkit-search-results-decoration]:appearance-none",
      props.type === "file" &&
        "py-1 text-muted-foreground file:me-2.5 file:border-0 file:bg-transparent file:font-medium file:text-foreground file:text-xs",
      unstyled
        ? "h-full rounded-[inherit] border-0 bg-transparent text-foreground shadow-none"
        : cn(
            "border border-input bg-control bg-clip-padding text-foreground shadow-xs/5 not-disabled:inset-shadow-[0_1px_rgb(0_0_0/0.03)] dark:not-disabled:inset-shadow-[0_-1px_rgb(255_255_255/0.05)]",
            "focus-visible:border-ring focus-visible:ring-[3px] focus-visible:ring-ring/28 focus-visible:shadow-none",
            "aria-invalid:border-destructive/60 focus-visible:aria-invalid:border-destructive focus-visible:aria-invalid:ring-destructive/20",
            "disabled:pointer-events-none disabled:cursor-not-allowed disabled:opacity-50",
            inputSizeClassNames[resolvedSize],
          ),
      className,
    );

    if (nativeInput) {
      return (
        <input
          ref={ref}
          className={mergedClassName}
          data-size={unstyled ? void 0 : resolvedSize}
          data-slot="input"
          size={htmlNumericSize}
          style={isFunction(style) ? void 0 : style}
          {...props}
        />
      );
    }

    return (
      <InputPrimitive
        ref={ref}
        className={mergedClassName}
        data-size={unstyled ? void 0 : resolvedSize}
        data-slot="input"
        size={htmlNumericSize}
        style={style}
        {...props}
      />
    );
  },
);
Input.displayName = "Input";

export { InputPrimitive };
