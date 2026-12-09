"use client";

import * as React from "react";
import { Select as SelectPrimitive } from "radix-ui";
import { z } from "zod";

import { focusRingClassName, invalidFocusRingClassName } from "@/components/ui/focus-ring";
import { cn } from "@/lib/utils";
import { ChevronDownIcon, CheckIcon, ChevronUpIcon } from "lucide-react";

const SelectTriggerSizeSchema = z.enum(["compact", "sm", "default"]);
const SelectTriggerWidthSchema = z.enum(["content", "full"]);
const SelectTriggerVariantSchema = z.enum(["default", "outline", "breadcrumb"]);

function Select({ ...props }: React.ComponentProps<typeof SelectPrimitive.Root>) {
 return <SelectPrimitive.Root data-slot="select" {...props} />;
}

function SelectGroup({ className, ...props }: React.ComponentProps<typeof SelectPrimitive.Group>) {
 return (
  <SelectPrimitive.Group
   data-slot="select-group"
   className={cn("scroll-p-1", className)}
   {...props}
  />
 );
}

function SelectValue({ ...props }: React.ComponentProps<typeof SelectPrimitive.Value>) {
 return <SelectPrimitive.Value data-slot="select-value" {...props} />;
}

function SelectTrigger({
 className,
 size = SelectTriggerSizeSchema.enum.default,
 width = SelectTriggerWidthSchema.enum.content,
 variant = SelectTriggerVariantSchema.enum.default,
 hideIcon = false,
 children,
 ...props
}: React.ComponentProps<typeof SelectPrimitive.Trigger> & {
 size?: z.infer<typeof SelectTriggerSizeSchema>;
 width?: z.infer<typeof SelectTriggerWidthSchema>;
 variant?: z.infer<typeof SelectTriggerVariantSchema>;
 hideIcon?: boolean;
}) {
 const defaultAppearance =
  "py-2 pr-2 pl-2.5 text-sm data-[size=default]:h-11 data-[size=sm]:h-9 data-[size=compact]:h-7 data-[size=compact]:py-1 data-[size=compact]:text-xs";
 const breadcrumbAppearance =
  "h-11 min-h-11 border-transparent bg-transparent px-1.5 text-sm font-bold text-text-primary shadow-none hover:bg-bg-subtle focus-visible:bg-bg-subtle data-[state=open]:bg-bg-subtle sm:h-8 sm:min-h-8 sm:px-2 [&_svg]:text-text-muted";

 return (
  <SelectPrimitive.Trigger
   data-slot="select-trigger"
   data-size={size}
   data-width={width}
   data-variant={variant}
   className={cn(
    "inline-flex items-center justify-between gap-1.5 rounded-lg border whitespace-nowrap transition-colors select-none disabled:cursor-not-allowed disabled:opacity-50 data-placeholder:text-muted-foreground data-[width=full]:w-full *:data-[slot=select-value]:line-clamp-1 *:data-[slot=select-value]:flex *:data-[slot=select-value]:items-center *:data-[slot=select-value]:gap-1.5 [&_svg]:pointer-events-none [&_svg]:shrink-0 [&_svg:not([class*='size-'])]:size-4",
    focusRingClassName,
    invalidFocusRingClassName,
    "tactile:not-aria-invalid:not-disabled:hover:border-border-default tactile:not-disabled:hover:bg-surface-raised tactile:not-disabled:hover:text-foreground tactile:not-disabled:hover:shadow-tactile-card",
    variant === "breadcrumb" ? breadcrumbAppearance : defaultAppearance,
    variant === "default" && "border-input bg-bg-input",
    variant === "outline" && "ui-btn-outline data-[state=open]:bg-surface-muted",
    variant !== "breadcrumb" &&
     "tactile:not-aria-invalid:border-transparent tactile:bg-surface-raised/85 tactile:shadow-tactile-card",
    className,
   )}
   {...props}
  >
   {children}
   {!hideIcon ? (
    <SelectPrimitive.Icon asChild>
     <ChevronDownIcon className="pointer-events-none size-4 text-muted-foreground" />
    </SelectPrimitive.Icon>
   ) : null}
  </SelectPrimitive.Trigger>
 );
}

function SelectContent({
 className,
 children,
 position = "popper",
 align = "center",
 sideOffset = 6,
 container,
 ...props
}: React.ComponentProps<typeof SelectPrimitive.Content> & {
 container?: React.ComponentProps<typeof SelectPrimitive.Portal>["container"];
}) {
 return (
  <SelectPrimitive.Portal container={container}>
   <SelectPrimitive.Content
    data-slot="select-content"
    data-align-trigger={position === "item-aligned"}
    className={cn(
     "relative z-120 max-h-[min(24rem,var(--radix-select-content-available-height))] max-w-[calc(100vw-1rem)] min-w-[var(--radix-select-trigger-width)] origin-(--radix-select-content-transform-origin) overflow-x-hidden overflow-y-auto scrollbar-soft rounded-xl border border-border-default bg-popover p-1 text-popover-foreground shadow-theme-lg duration-100 data-[align-trigger=true]:animate-none data-[side=bottom]:slide-in-from-top-2 data-[side=left]:slide-in-from-right-2 data-[side=right]:slide-in-from-left-2 data-[side=top]:slide-in-from-bottom-2 data-open:animate-in data-open:fade-in-0 data-open:zoom-in-95 data-closed:animate-out data-closed:fade-out-0 data-closed:zoom-out-95 tactile:border-transparent tactile:bg-surface-raised tactile:shadow-tactile-shell",
     position === "popper" &&
      "data-[side=bottom]:translate-y-1 data-[side=left]:-translate-x-1 data-[side=right]:translate-x-1 data-[side=top]:-translate-y-1",
     className,
    )}
    position={position}
    align={align}
    sideOffset={sideOffset}
    {...props}
   >
    <SelectScrollUpButton />
    <SelectPrimitive.Viewport
     data-position={position}
     className={cn(
      "data-[position=popper]:w-full data-[position=popper]:min-w-(--radix-select-trigger-width)",
      position === "popper" && "",
     )}
    >
     {children}
    </SelectPrimitive.Viewport>
    <SelectScrollDownButton />
   </SelectPrimitive.Content>
  </SelectPrimitive.Portal>
 );
}

function SelectLabel({ className, ...props }: React.ComponentProps<typeof SelectPrimitive.Label>) {
 return (
  <SelectPrimitive.Label
   data-slot="select-label"
   className={cn("px-1.5 py-1 text-xs text-muted-foreground", className)}
   {...props}
  />
 );
}

function SelectItem({
 className,
 children,
 ...props
}: React.ComponentProps<typeof SelectPrimitive.Item>) {
 return (
  <SelectPrimitive.Item
   data-slot="select-item"
   className={cn(
    "relative flex min-h-10 w-full cursor-default items-center gap-2 rounded-lg py-2 pr-8 pl-2.5 leading-snug outline-hidden select-none focus:bg-accent focus:text-foreground not-data-[variant=destructive]:focus:text-foreground data-disabled:pointer-events-none data-disabled:opacity-50 [&_svg]:pointer-events-none [&_svg]:shrink-0 [&_svg:not([class*='size-'])]:size-4 *:[span]:last:flex *:[span]:last:items-center *:[span]:last:gap-2",
    className,
   )}
   {...props}
  >
   <span className="pointer-events-none absolute right-2 flex size-4 items-center justify-center">
    <SelectPrimitive.ItemIndicator>
     <CheckIcon className="pointer-events-none" />
    </SelectPrimitive.ItemIndicator>
   </span>
   <SelectPrimitive.ItemText>{children}</SelectPrimitive.ItemText>
  </SelectPrimitive.Item>
 );
}

function SelectSeparator({
 className,
 ...props
}: React.ComponentProps<typeof SelectPrimitive.Separator>) {
 return (
  <SelectPrimitive.Separator
   data-slot="select-separator"
   className={cn("pointer-events-none h-px bg-border", className)}
   {...props}
  />
 );
}

function SelectScrollUpButton({
 className,
 ...props
}: React.ComponentProps<typeof SelectPrimitive.ScrollUpButton>) {
 return (
  <SelectPrimitive.ScrollUpButton
   data-slot="select-scroll-up-button"
   className={cn(
    "z-10 flex cursor-default items-center justify-center bg-popover py-1 tactile:bg-surface-raised [&_svg:not([class*='size-'])]:size-4",
    className,
   )}
   {...props}
  >
   <ChevronUpIcon />
  </SelectPrimitive.ScrollUpButton>
 );
}

function SelectScrollDownButton({
 className,
 ...props
}: React.ComponentProps<typeof SelectPrimitive.ScrollDownButton>) {
 return (
  <SelectPrimitive.ScrollDownButton
   data-slot="select-scroll-down-button"
   className={cn(
    "z-10 flex cursor-default items-center justify-center bg-popover py-1 tactile:bg-surface-raised [&_svg:not([class*='size-'])]:size-4",
    className,
   )}
   {...props}
  >
   <ChevronDownIcon />
  </SelectPrimitive.ScrollDownButton>
 );
}

export {
 Select,
 SelectContent,
 SelectGroup,
 SelectItem,
 SelectLabel,
 SelectScrollDownButton,
 SelectScrollUpButton,
 SelectSeparator,
 SelectTrigger,
 SelectValue,
};
