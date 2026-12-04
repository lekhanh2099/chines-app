"use client";

import { Popover } from "@base-ui/react";
import * as React from "react";
import { z } from "zod";

import { Button } from "@/components/ui/actions/button";
import { cn } from "@/lib/utils";

const BasePopoverVariantSchema = z.enum([
 "default",
 "actions",
 "lookup",
 "lookupWide",
 "menu",
 "profile",
 "mobileActions",
 "moduleMenu",
 "selector",
]);
const BasePopoverTriggerWidthSchema = z.enum(["auto", "full"]);
// `toolbar` is a labelled command; `hint` is a quiet icon beside the content it explains.
const BasePopoverTriggerAppearanceSchema = z.enum(["toolbar", "hint"]);

// Popup layout is variant-owned on purpose. Feature code must not replace the
// primitive className, otherwise background/border/shadow contracts are lost.
type BasePopoverPopupProps = Omit<React.ComponentProps<typeof Popover.Popup>, "className"> & {
 variant?: z.infer<typeof BasePopoverVariantSchema>;
};

const popupVariants: Record<NonNullable<BasePopoverPopupProps["variant"]>, string> = {
 default:
  "max-w-[calc(100vw-1rem)] rounded-xl border border-border-default bg-bg-elevated shadow-theme-lg",
 actions:
  "flex max-w-[calc(100vw-1rem)] items-center gap-1 rounded-xl border border-border-default bg-bg-elevated p-1 shadow-theme-lg",
 lookup:
  "max-h-[min(36rem,calc(100dvh-1.5rem))] w-80 max-w-[calc(100vw-1rem)] overflow-x-hidden overflow-y-auto rounded-xl border border-border-default bg-bg-elevated shadow-theme-lg scrollbar-soft",
 lookupWide:
  "max-h-[min(36rem,calc(100dvh-1.5rem))] w-[min(34rem,calc(100vw-1.5rem))] overflow-x-hidden overflow-y-auto rounded-xl border border-border-default bg-bg-elevated shadow-theme-lg scrollbar-soft",
 menu:
  "grid w-72 max-w-[calc(100vw-1rem)] gap-2 rounded-xl border border-border-default bg-bg-elevated p-2 text-sm shadow-theme-lg",
 profile:
  "max-h-[calc(100dvh-1rem)] w-[min(23rem,calc(100vw-1rem))] overflow-x-hidden overflow-y-auto scrollbar-soft rounded-xl border border-border-default bg-bg-elevated p-2 shadow-theme-lg",
 mobileActions:
  "w-[min(19rem,calc(100vw-1rem))] overflow-hidden rounded-xl border border-border-default bg-bg-elevated p-1.5 text-sm shadow-theme-lg",
 moduleMenu:
  "max-h-[min(24rem,calc(100dvh-7rem))] w-[min(20rem,calc(100vw-1rem))] overflow-y-auto scrollbar-soft rounded-xl border border-border-default bg-bg-elevated p-1.5 text-sm shadow-theme-lg",
 selector:
  "w-[min(36rem,calc(100vw-2rem))] overflow-hidden rounded-xl border border-border-default bg-bg-elevated shadow-theme-lg",
};

type BasePopoverTriggerOwnedProps = {
 className?: never;
 render?: never;
};
type BasePopoverTriggerProps = Omit<
 React.ComponentProps<typeof Popover.Trigger>,
 keyof BasePopoverTriggerOwnedProps
> & {
 active?: boolean;
 width?: z.infer<typeof BasePopoverTriggerWidthSchema>;
 appearance?: z.infer<typeof BasePopoverTriggerAppearanceSchema>;
};

function BasePopoverTrigger({
 active = false,
 width = BasePopoverTriggerWidthSchema.enum.auto,
 appearance = BasePopoverTriggerAppearanceSchema.enum.toolbar,
 ...props
}: BasePopoverTriggerProps) {
 const hint = appearance === BasePopoverTriggerAppearanceSchema.enum.hint;
 return (
  <Popover.Trigger
   render={
    <Button
     variant={active ? "active" : hint ? "ghost" : "outline"}
     size={hint ? "icon-toolbar" : "toolbar"}
     className={width === BasePopoverTriggerWidthSchema.enum.full ? "w-full" : undefined}
    />
   }
   {...props}
  />
 );
}

function BasePopoverPositioner({
 className,
 ...props
}: React.ComponentProps<typeof Popover.Positioner>) {
 return <Popover.Positioner className={cn("z-120", className)} {...props} />;
}

function BasePopoverPopup({
 variant = BasePopoverVariantSchema.enum.default,
 ...props
}: BasePopoverPopupProps) {
 return (
  <Popover.Popup
   className={cn(
    popupVariants[variant],
    "tactile:border-transparent tactile:bg-surface-raised tactile:shadow-tactile-shell",
   )}
   {...props}
  />
 );
}

export {
 Popover as BasePopover,
 BasePopoverPopup,
 BasePopoverPositioner,
 BasePopoverTrigger,
 BasePopoverVariantSchema,
 BasePopoverTriggerWidthSchema,
};
