import * as React from "react";
import { Slot } from "radix-ui";
import { cva, type VariantProps } from "class-variance-authority";

import { cn } from "@/lib/utils";

const chipVariants = cva(
 "ui-chip tactile:border-transparent tactile:not-disabled:hover:border-border-default tactile:not-disabled:hover:bg-surface-raised tactile:not-disabled:hover:text-foreground tactile:not-disabled:hover:shadow-tactile-card tactile:data-[state=on]:border-transparent tactile:data-[state=on]:not-focus-visible:ring-0 tactile:data-[state=on]:shadow-tactile-pill tactile:data-[state=on]:hover:shadow-tactile-pill",
 {
  variants: {
   variant: {
    default:
     "border-border-default bg-bg-card text-text-secondary hover:bg-bg-subtle hover:text-text-primary",
    outline:
     "border-border-default bg-transparent text-text-secondary hover:border-primary/25 hover:bg-accent-subtle hover:text-accent-text",
    accent: "border-accent/30 bg-accent-subtle text-accent-text hover:bg-accent-subtle/80",
    success: "border-success/30 bg-success-subtle text-success-text hover:bg-success-subtle/80",
    warning: "border-warning/30 bg-warning-subtle text-warning-text hover:bg-warning-subtle/80",
    danger: "border-danger/30 bg-danger-subtle text-danger-text hover:bg-danger-subtle/80",
    info: "border-info/30 bg-info-subtle text-info-text hover:bg-info-subtle/80",
   },
   size: {
    sm: "min-h-7 px-2 text-xs [&_svg:not([class*='size-'])]:size-3 [@media(pointer:coarse)]:min-h-11 [@media(pointer:coarse)]:min-w-11",
    md: "min-h-8 px-2.5 text-sm [&_svg:not([class*='size-'])]:size-3.5 [@media(pointer:coarse)]:min-h-11 [@media(pointer:coarse)]:min-w-11",
    lg: "min-h-10 px-3 text-sm [&_svg:not([class*='size-'])]:size-4 [@media(pointer:coarse)]:min-h-11 [@media(pointer:coarse)]:min-w-11",
    touch: "min-h-11 min-w-11 px-3 text-sm [&_svg:not([class*='size-'])]:size-4",
   },
  },
  compoundVariants: [
   {
    variant: ["default", "outline"],
    class:
     "tactile:bg-surface-muted/75 tactile:shadow-tactile-card tactile:data-[state=on]:bg-surface-raised",
   },
  ],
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
