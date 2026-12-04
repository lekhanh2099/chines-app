import type * as React from "react";
import { cva, type VariantProps } from "class-variance-authority";
import { Slot } from "radix-ui";

import { cn } from "@/lib/utils";

const cardVariants = cva("rounded-xl border", {
 variants: {
  variant: {
   default: "border-border-default bg-surface",
   elevated: "border-border-default bg-surface-raised shadow-theme-sm",
   section: "border-border-default bg-surface",
   subtle: "border-border-default bg-surface-muted",
   vocabulary:
    "border-border-default bg-surface-muted tactile:hover:border-border-default tactile:hover:bg-surface-raised/90 tactile:motion-safe:transition-colors",
   interactive:
    "border-border-default bg-surface transition-colors hover:border-border-strong hover:bg-surface-hover focus-visible:border-ring focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary-soft tactile:hover:border-border-default tactile:hover:bg-surface-hover tactile:hover:shadow-tactile-pill tactile:focus-visible:border-ring tactile:motion-safe:transition-[background-color,border-color,box-shadow]",
   glass: "border-border-default bg-surface",
  },
  padding: {
   none: "",
   sm: "p-2.5",
   md: "p-2.5 sm:p-3",
   lg: "p-3 sm:p-4",
  },
 },
 compoundVariants: [
  {
   variant: ["default", "section", "interactive", "glass"],
   class: "tactile:border-border-subtle tactile:bg-surface-raised tactile:shadow-tactile-card",
  },
  {
   variant: ["subtle", "vocabulary"],
   class: "tactile:border-border-subtle tactile:bg-surface-muted/85 tactile:shadow-tactile-card",
  },
  {
   variant: "elevated",
   class: "tactile:border-border-default tactile:bg-surface-raised tactile:shadow-tactile-shell",
  },
 ],
 defaultVariants: {
  variant: "default",
  padding: "md",
 },
});

type CardProps = React.ComponentProps<"div"> &
 VariantProps<typeof cardVariants> & {
  asChild?: boolean;
 };

function Card({ className, variant, padding, asChild = false, children, ...rest }: CardProps) {
 const Comp = asChild ? Slot.Root : "div";

 return (
  <Comp data-slot="card" className={cn(cardVariants({ variant, padding }), className)} {...rest}>
   {children}
  </Comp>
 );
}

export { Card, cardVariants };
