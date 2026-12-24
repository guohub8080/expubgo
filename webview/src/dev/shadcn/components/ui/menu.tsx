"use client";

import * as React from "react";
import { Menu as MenuPrimitive } from "@base-ui/react/menu";
import { isNotNil } from "es-toolkit/predicate";
import { CheckIcon, ChevronRightIcon, CircleIcon } from "lucide-react";
import { resolveAsChildRender } from "@shadcn/lib/render-as-child";
import { cn } from "@shadcn/lib/utils";

const MenuInGroupContext = React.createContext(false);

export const MenuCreateHandle: typeof MenuPrimitive.createHandle =
  MenuPrimitive.createHandle;

export const Menu: typeof MenuPrimitive.Root = MenuPrimitive.Root;
export const MenuPortal: typeof MenuPrimitive.Portal = MenuPrimitive.Portal;

export interface MenuTriggerProps
  extends Omit<MenuPrimitive.Trigger.Props, "ref"> {
  asChild?: boolean;
}

export const MenuTrigger = React.forwardRef<
  HTMLButtonElement,
  MenuTriggerProps
>(({ asChild = false, render, children, nativeButton, ...props }, ref) => {
  const resolved = resolveAsChildRender({ asChild, children, render });

  return (
    <MenuPrimitive.Trigger
      ref={ref}
      data-slot="menu-trigger"
      nativeButton={
        isNotNil(nativeButton)
          ? nativeButton
          : resolved.isIntrinsicNonButton
            ? false
            : void 0
      }
      render={resolved.render}
      {...props}
    >
      {resolved.children}
    </MenuPrimitive.Trigger>
  );
});
MenuTrigger.displayName = "MenuTrigger";

export interface MenuPopupProps
  extends MenuPrimitive.Popup.Props,
    Pick<
      MenuPrimitive.Positioner.Props,
      | "align"
      | "alignOffset"
      | "side"
      | "sideOffset"
      | "anchor"
      | "collisionPadding"
    > {
  portalProps?: MenuPrimitive.Portal.Props;
}

export const MenuPopup = React.forwardRef<HTMLDivElement, MenuPopupProps>(
  (
    {
      children,
      className,
      sideOffset = 4,
      align = "center",
      alignOffset,
      side = "bottom",
      anchor,
      collisionPadding,
      portalProps,
      ...props
    },
    ref,
  ) => {
    return (
      <MenuPrimitive.Portal {...portalProps}>
        <MenuPrimitive.Positioner
          align={align}
          alignOffset={alignOffset}
          anchor={anchor}
          className="z-80 select-none outline-none"
          collisionPadding={collisionPadding}
          data-slot="menu-positioner"
          side={side}
          sideOffset={sideOffset}
        >
          <MenuPrimitive.Popup
            ref={ref}
            className={cn(
              "relative min-w-36 origin-(--transform-origin) overflow-hidden rounded-lg border border-border bg-popover bg-clip-padding p-1 text-popover-foreground shadow-lg/12 outline-none transition-[transform,scale,opacity] duration-150 ease-out",
              "data-ending-style:scale-97 data-ending-style:opacity-0 data-starting-style:scale-97 data-starting-style:opacity-0 motion-reduce:transition-none",
              className,
            )}
            data-slot="menu-popup"
            {...props}
          >
            {children}
          </MenuPrimitive.Popup>
        </MenuPrimitive.Positioner>
      </MenuPrimitive.Portal>
    );
  },
);
MenuPopup.displayName = "MenuPopup";

export function MenuGroup({
  children,
  ...props
}: MenuPrimitive.Group.Props): React.ReactElement {
  return (
    <MenuInGroupContext.Provider value={true}>
      <MenuPrimitive.Group data-slot="menu-group" {...props}>
        {children}
      </MenuPrimitive.Group>
    </MenuInGroupContext.Provider>
  );
}

export interface MenuItemProps extends Omit<MenuPrimitive.Item.Props, "onSelect"> {
  inset?: boolean;
  asChild?: boolean;
  variant?: "default" | "destructive";
  onSelect?: (event: Event) => void;
}

export const MenuItem = React.forwardRef<HTMLElement, MenuItemProps>(
  (
    {
      className,
      inset,
      asChild = false,
      render,
      children,
      nativeButton,
      variant = "default",
      onClick,
      onSelect,
      ...props
    },
    ref,
  ) => {
    const resolved = resolveAsChildRender({ asChild, children, render });

    return (
      <MenuPrimitive.Item
        ref={ref}
        className={cn(
          "relative flex min-h-8 cursor-pointer select-none items-center gap-2 rounded-md px-2 py-1.5 text-foreground text-sm outline-none transition-colors",
          "data-highlighted:bg-accent data-highlighted:text-accent-foreground",
          "data-inset:ps-8",
          "data-[variant=destructive]:text-error-foreground data-[variant=destructive]:data-highlighted:bg-destructive/10 data-[variant=destructive]:data-highlighted:text-error-foreground",
          "data-disabled:pointer-events-none data-disabled:opacity-50",
          "[&_svg:not([class*='size-'])]:size-4 [&_svg]:pointer-events-none [&_svg]:shrink-0",
          className,
        )}
        data-inset={inset ? "" : void 0}
        data-slot="menu-item"
        data-variant={variant}
        nativeButton={
          isNotNil(nativeButton)
            ? nativeButton
            : resolved.isIntrinsicNonButton
              ? false
              : void 0
        }
        onClick={(event) => {
          onClick?.(event);
          onSelect?.(event.nativeEvent);
        }}
        render={resolved.render}
        {...props}
      >
        {resolved.children}
      </MenuPrimitive.Item>
    );
  },
);
MenuItem.displayName = "MenuItem";

export const MenuCheckboxItem = React.forwardRef<
  HTMLElement,
  MenuPrimitive.CheckboxItem.Props
>(({ className, children, ...props }, ref) => (
  <MenuPrimitive.CheckboxItem
    ref={ref}
    className={cn(
      "relative grid min-h-8 cursor-pointer select-none grid-cols-[1rem_1fr] items-center gap-2 rounded-md py-1.5 ps-2 pe-3 text-foreground text-sm outline-none transition-colors",
      "data-highlighted:bg-accent data-highlighted:text-accent-foreground",
      "data-disabled:pointer-events-none data-disabled:opacity-50",
      className,
    )}
    data-slot="menu-checkbox-item"
    {...props}
  >
    <MenuPrimitive.CheckboxItemIndicator className="col-start-1 flex items-center justify-center">
      <CheckIcon className="size-3.5 text-primary" />
    </MenuPrimitive.CheckboxItemIndicator>
    <span className="col-start-2 truncate">{children}</span>
  </MenuPrimitive.CheckboxItem>
));
MenuCheckboxItem.displayName = "MenuCheckboxItem";

export function MenuRadioGroup(
  props: MenuPrimitive.RadioGroup.Props,
): React.ReactElement {
  return <MenuPrimitive.RadioGroup data-slot="menu-radio-group" {...props} />;
}

export const MenuRadioItem = React.forwardRef<
  HTMLElement,
  MenuPrimitive.RadioItem.Props
>(({ className, children, ...props }, ref) => (
  <MenuPrimitive.RadioItem
    ref={ref}
    className={cn(
      "relative grid min-h-8 cursor-pointer select-none grid-cols-[1rem_1fr] items-center gap-2 rounded-md py-1.5 ps-2 pe-3 text-foreground text-sm outline-none transition-colors",
      "data-highlighted:bg-accent data-highlighted:text-accent-foreground",
      "data-disabled:pointer-events-none data-disabled:opacity-50",
      className,
    )}
    data-slot="menu-radio-item"
    {...props}
  >
    <MenuPrimitive.RadioItemIndicator className="col-start-1 flex items-center justify-center">
      <CircleIcon className="size-2 fill-primary text-primary" />
    </MenuPrimitive.RadioItemIndicator>
    <span className="col-start-2 truncate">{children}</span>
  </MenuPrimitive.RadioItem>
));
MenuRadioItem.displayName = "MenuRadioItem";

export const MenuGroupLabel = React.forwardRef<
  HTMLDivElement,
  MenuPrimitive.GroupLabel.Props & {
    inset?: boolean;
  }
>(({ className, inset, ...props }, ref) => {
  const isInsideGroup = React.useContext(MenuInGroupContext);

  if (!isInsideGroup) {
    return (
      <div
        ref={ref}
        className={cn(
          "px-2 py-1.5 font-medium text-muted-foreground text-xs data-inset:ps-8",
          className,
        )}
        data-inset={inset ? "" : void 0}
        data-slot="menu-label"
        {...(props as React.ComponentProps<"div">)}
      />
    );
  }

  return (
    <MenuPrimitive.GroupLabel
      ref={ref}
      className={cn(
        "px-2 py-1.5 font-medium text-muted-foreground text-xs data-inset:ps-8",
        className,
      )}
      data-inset={inset ? "" : void 0}
      data-slot="menu-label"
      {...props}
    />
  );
});
MenuGroupLabel.displayName = "MenuGroupLabel";

export const MenuSeparator = React.forwardRef<
  HTMLDivElement,
  MenuPrimitive.Separator.Props
>(({ className, ...props }, ref) => (
  <MenuPrimitive.Separator
    ref={ref}
    className={cn("mx-1 my-1 h-px bg-border", className)}
    data-slot="menu-separator"
    {...props}
  />
));
MenuSeparator.displayName = "MenuSeparator";

export function MenuShortcut({
  className,
  ...props
}: React.HTMLAttributes<HTMLElement>): React.ReactElement {
  return (
    <kbd
      className={cn(
        "ms-auto font-mono text-[11px] text-muted-foreground/75 tracking-wider",
        className,
      )}
      data-slot="menu-shortcut"
      {...props}
    />
  );
}

export function MenuSub(
  props: MenuPrimitive.SubmenuRoot.Props,
): React.ReactElement {
  return <MenuPrimitive.SubmenuRoot data-slot="menu-sub" {...props} />;
}

export const MenuSubTrigger = React.forwardRef<
  HTMLElement,
  MenuPrimitive.SubmenuTrigger.Props & {
    inset?: boolean;
  }
>(({ className, inset, children, ...props }, ref) => (
  <MenuPrimitive.SubmenuTrigger
    ref={ref}
    className={cn(
      "flex min-h-8 cursor-pointer select-none items-center gap-2 rounded-md px-2 py-1.5 text-foreground text-sm outline-none transition-colors",
      "data-highlighted:bg-accent data-highlighted:text-accent-foreground data-popup-open:bg-accent data-popup-open:text-accent-foreground",
      "data-disabled:pointer-events-none data-inset:ps-8 data-disabled:opacity-50",
      "[&_svg:not([class*='size-'])]:size-4 [&_svg]:pointer-events-none [&_svg]:shrink-0",
      className,
    )}
    data-inset={inset ? "" : void 0}
    data-slot="menu-sub-trigger"
    {...props}
  >
    {children}
    <ChevronRightIcon className="ms-auto size-3.5 opacity-70 rtl:rotate-180" />
  </MenuPrimitive.SubmenuTrigger>
));
MenuSubTrigger.displayName = "MenuSubTrigger";

export const MenuSubPopup = React.forwardRef<
  HTMLDivElement,
  MenuPopupProps
>(
  (
    {
      className,
      sideOffset = 2,
      alignOffset = -4,
      align = "start",
      side = "inline-end",
      ...props
    },
    ref,
  ) => {
    return (
      <MenuPopup
        ref={ref}
        align={align}
        alignOffset={alignOffset}
        className={className}
        data-slot="menu-sub-content"
        side={side}
        sideOffset={sideOffset}
        {...props}
      />
    );
  },
);
MenuSubPopup.displayName = "MenuSubPopup";

export {
  MenuPrimitive,
  MenuCreateHandle as DropdownMenuCreateHandle,
  Menu as DropdownMenu,
  MenuPortal as DropdownMenuPortal,
  MenuTrigger as DropdownMenuTrigger,
  MenuPopup as DropdownMenuContent,
  MenuGroup as DropdownMenuGroup,
  MenuItem as DropdownMenuItem,
  MenuCheckboxItem as DropdownMenuCheckboxItem,
  MenuRadioGroup as DropdownMenuRadioGroup,
  MenuRadioItem as DropdownMenuRadioItem,
  MenuGroupLabel as DropdownMenuLabel,
  MenuSeparator as DropdownMenuSeparator,
  MenuShortcut as DropdownMenuShortcut,
  MenuSub as DropdownMenuSub,
  MenuSubTrigger as DropdownMenuSubTrigger,
  MenuSubPopup as DropdownMenuSubContent,
};
