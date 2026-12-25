"use client";

import * as React from "react";
import { mergeProps } from "@base-ui/react/merge-props";
import { useRender } from "@base-ui/react/use-render";
import { cva, type VariantProps } from "class-variance-authority";
import { isNotNil } from "es-toolkit/predicate";
import {
  type ControlSize,
  useResolvedControlSize,
} from "@shadcn/lib/control-size";
import { resolveAsChildRender } from "@shadcn/lib/render-as-child";
import { cn } from "@shadcn/lib/utils";
import { Spinner } from "@shadcn/components/ui/spinner";

// eslint-disable-next-line react-refresh/only-export-components
export const buttonVariants = cva(
  [
    "relative inline-flex shrink-0 cursor-pointer select-none items-center justify-center whitespace-nowrap rounded-lg border font-medium text-sm outline-none transition-[background-color,border-color,color,box-shadow,transform]",
    "before:pointer-events-none before:absolute before:inset-0 before:rounded-[calc(var(--radius-lg)-1px)]",
    "focus-visible:border-ring focus-visible:ring-[3px] focus-visible:ring-ring/28",
    "disabled:pointer-events-none disabled:opacity-50 data-disabled:pointer-events-none data-disabled:opacity-50",
    "data-loading:text-transparent",
    "[&_svg:not([class*='size-'])]:size-4 [&_svg]:pointer-events-none [&_svg]:shrink-0",
    "pointer-coarse:after:absolute pointer-coarse:after:size-full pointer-coarse:after:min-h-11 pointer-coarse:after:min-w-11",
  ].join(" "),
  {
    defaultVariants: {
      size: "default",
      variant: "default",
    },
    variants: {
      size: {
        xs: "h-7 gap-1 rounded-md px-2.5 text-xs before:rounded-[calc(var(--radius-md)-1px)] [&_svg:not([class*='size-'])]:size-3.5",
        sm: "h-8 gap-1.5 px-3 text-xs",
        default: "h-9 gap-1.5 px-3.5 text-sm",
        lg: "h-10 gap-2 px-4 text-sm",
        icon: "size-9 p-0",
        "icon-xs":
          "size-7 rounded-md p-0 before:rounded-[calc(var(--radius-md)-1px)] [&_svg:not([class*='size-'])]:size-3.5",
        "icon-sm": "size-8 p-0",
        "icon-lg": "size-10 p-0",
      },
      variant: {
        default:
          "border-primary bg-primary text-primary-foreground shadow-xs/8 not-disabled:inset-shadow-[0_1px_rgb(255_255_255/0.16)] hover:bg-primary/90 data-pressed:bg-primary/90 *:data-[slot=button-loading-indicator]:text-primary-foreground [:active,[data-pressed]]:inset-shadow-[0_1px_rgb(0_0_0/0.1)] [:disabled,:active,[data-pressed]]:shadow-none",
        secondary:
          "border-transparent bg-secondary text-secondary-foreground hover:bg-secondary/85 data-pressed:bg-secondary/80 *:data-[slot=button-loading-indicator]:text-secondary-foreground",
        outline:
          "border-input bg-control bg-clip-padding text-foreground shadow-xs/5 not-disabled:not-active:not-data-pressed:before:shadow-[0_1px_rgb(0_0_0/0.04)] hover:bg-accent/65 data-pressed:bg-accent/80 *:data-[slot=button-loading-indicator]:text-foreground dark:not-disabled:not-active:not-data-pressed:before:shadow-[0_-1px_rgb(255_255_255/0.06)] [:disabled,:active,[data-pressed]]:shadow-none",
        ghost:
          "border-transparent bg-transparent text-foreground hover:bg-accent/70 data-pressed:bg-accent *:data-[slot=button-loading-indicator]:text-foreground",
        destructive:
          "border-destructive bg-destructive text-destructive-foreground shadow-xs/8 not-disabled:inset-shadow-[0_1px_rgb(255_255_255/0.16)] hover:bg-destructive/90 data-pressed:bg-destructive/90 *:data-[slot=button-loading-indicator]:text-destructive-foreground [:active,[data-pressed]]:inset-shadow-[0_1px_rgb(0_0_0/0.1)] [:disabled,:active,[data-pressed]]:shadow-none",
        "destructive-outline":
          "border-input bg-control bg-clip-padding text-error-foreground shadow-xs/5 hover:border-destructive/36 hover:bg-destructive/8 data-pressed:border-destructive/40 data-pressed:bg-destructive/12 *:data-[slot=button-loading-indicator]:text-error-foreground [:disabled,:active,[data-pressed]]:shadow-none",
        link: "h-auto border-transparent bg-transparent px-0 text-primary underline-offset-4 hover:underline data-pressed:underline *:data-[slot=button-loading-indicator]:text-primary",
      },
    },
  },
);

export type ButtonSize = NonNullable<VariantProps<typeof buttonVariants>["size"]>;
export type ButtonVariant = NonNullable<
  VariantProps<typeof buttonVariants>["variant"]
>;

export interface ButtonProps extends useRender.ComponentProps<"button"> {
  variant?: ButtonVariant;
  size?: ButtonSize;
  loading?: boolean;
  asChild?: boolean;
}

function mapInheritedButtonSize(
  explicitSize: ButtonSize | undefined,
  inherited: ControlSize,
): ButtonSize {
  if (isNotNil(explicitSize)) {
    return explicitSize;
  }
  return inherited;
}

export const Button = React.forwardRef<HTMLButtonElement, ButtonProps>(
  (
    {
      className,
      variant = "default",
      size,
      asChild = false,
      render,
      children,
      loading = false,
      disabled: disabledProp,
      ...props
    },
    ref,
  ) => {
    const inheritedSize = useResolvedControlSize(void 0, "default");
    const resolvedSize = mapInheritedButtonSize(size, inheritedSize);
    const isDisabled = loading ? true : Boolean(disabledProp);
    const resolved = resolveAsChildRender({ asChild, children, render });
    const isCustomRender = isNotNil(resolved.render);
    const typeValue: React.ButtonHTMLAttributes<HTMLButtonElement>["type"] =
      isCustomRender ? void 0 : "button";

    const isAsChildElement = asChild && React.isValidElement(children);

    const defaultProps = {
      ...(isAsChildElement
        ? {}
        : {
            children: loading ? (
              <>
                {resolved.children}
                <Spinner
                  className="pointer-events-none absolute"
                  data-slot="button-loading-indicator"
                />
              </>
            ) : (
              resolved.children
            ),
          }),
      className: cn(buttonVariants({ className, size: resolvedSize, variant })),
      "aria-disabled": loading ? true : void 0,
      "data-loading": loading ? "" : void 0,
      "data-size": resolvedSize,
      "data-slot": "button",
      disabled: isDisabled,
      type: typeValue,
    };

    return useRender({
      defaultTagName: "button",
      props: mergeProps<"button">(defaultProps, props),
      ref,
      render: resolved.render,
    });
  },
);
Button.displayName = "Button";
