"use client";

import * as React from "react";
import { Switch as SwitchPrimitive } from "radix-ui";
import { cva, type VariantProps } from "class-variance-authority";

import { focusRingClassName } from "@/components/ui/focus-ring";
import { cn } from "@/lib/utils";

const switchVariants = cva(
 cn(
  "peer inline-flex shrink-0 cursor-pointer items-center rounded-full border border-border-default bg-bg-subtle transition-colors disabled:cursor-not-allowed disabled:opacity-50 data-[state=checked]:border-transparent tactile:border-transparent tactile:data-[state=unchecked]:bg-surface-muted tactile:shadow-tactile-inset",
  focusRingClassName,
 ),
 {
  variants: {
   size: {
    sm: "h-5 w-9",
    md: "h-6 w-11",
    lg: "h-7 w-12",
   },
   tone: {
    accent: "data-[state=checked]:bg-primary",
    success: "data-[state=checked]:bg-success",
    warning: "data-[state=checked]:bg-warning",
    danger: "data-[state=checked]:bg-danger",
   },
  },
  defaultVariants: {
   size: "md",
   tone: "accent",
  },
 },
);

const switchThumbVariants = cva(
 "pointer-events-none block translate-x-0.5 rounded-full bg-primary-foreground shadow-theme-sm transition-transform tactile:shadow-tactile-pill",
 {
  variants: {
   size: {
    sm: "size-4 data-[state=checked]:translate-x-[1.125rem]",
    md: "size-5 data-[state=checked]:translate-x-[1.375rem]",
    lg: "size-6 data-[state=checked]:translate-x-[1.375rem]",
   },
  },
  defaultVariants: {
   size: "md",
  },
 },
);

function Switch({
 className,
 size,
 tone,
 ...props
}: React.ComponentProps<typeof SwitchPrimitive.Root> & VariantProps<typeof switchVariants>) {
 return (
  <SwitchPrimitive.Root
   data-slot="switch"
   className={cn(switchVariants({ size, tone }), className)}
   {...props}
  >
   <SwitchPrimitive.Thumb data-slot="switch-thumb" className={switchThumbVariants({ size })} />
  </SwitchPrimitive.Root>
 );
}

export { Switch, switchThumbVariants, switchVariants };
