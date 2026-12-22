import * as React from "react";
import { Slot } from "radix-ui";
import { cva, type VariantProps } from "class-variance-authority";

import { cn } from "@/lib/utils";

const chipVariants = cva(
 "ui-chip border-transparent not-disabled:hover:border-border-default not-disabled:hover:bg-surface-raised not-disabled:hover:text-foreground not-disabled:hover:shadow-tactile-card data-[state=on]:shadow-tactile-pill data-[state=on]:hover:shadow-tactile-pill",
 {
  variants: {
   variant: {
    default:
     "bg-surface-muted/75 text-text-secondary shadow-tactile-card data-[state=on]:bg-surface-raised",
    outline:
     "bg-surface-muted/75 text-text-secondary shadow-tactile-card data-[state=on]:bg-surface-raised",
    accent: "bg-accent-subtle text-accent-text",
    success: "bg-success-subtle text-success-text",
    warning: "bg-warning-subtle text-warning-text",
    danger: "bg-danger-subtle text-danger-text",
    info: "bg-info-subtle text-info-text",
   },
   size: {
    sm: "min-h-7 px-2 text-xs [&_svg:not([class*='size-'])]:size-3 [@media(pointer:coarse)]:min-h-11 [@media(pointer:coarse)]:min-w-11",
    md: "min-h-8 px-2.5 text-sm [&_svg:not([class*='size-'])]:size-3.5 [@media(pointer:coarse)]:min-h-11 [@media(pointer:coarse)]:min-w-11",
    lg: "min-h-10 px-3 text-sm [&_svg:not([class*='size-'])]:size-4 [@media(pointer:coarse)]:min-h-11 [@media(pointer:coarse)]:min-w-11",
    touch: "min-h-11 min-w-11 px-3 text-sm [&_svg:not([class*='size-'])]:size-4",
   },
  },
  defaultVariants: {
   variant: "default",
   size: "md",
  },
 },
);

function Chip({
 className,
 variant,
 size,
 pressed,
 asChild = false,
 ...props
}: React.ComponentProps<"button"> &
 VariantProps<typeof chipVariants> & {
  pressed?: boolean;
  asChild?: boolean;
 }) {
 const Comp = asChild ? Slot.Root : "button";

 return (
  <Comp
   data-slot="chip"
   data-state={pressed === undefined ? undefined : pressed ? "on" : "off"}
   aria-pressed={pressed}
   className={cn(chipVariants({ variant, size }), className)}
   {...(!asChild ? { type: "button" } : {})}
   {...props}
  />
 );
}

export { Chip, chipVariants };
