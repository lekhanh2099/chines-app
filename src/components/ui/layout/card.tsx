import type * as React from "react";
import { cva, type VariantProps } from "class-variance-authority";
import { Slot } from "radix-ui";

import { cn } from "@/lib/utils";

const raisedCardClassName = "border-border-subtle bg-surface-raised shadow-tactile-card";
const mutedCardClassName = "border-border-subtle bg-surface-muted/85 shadow-tactile-card";

const interactiveCardClassName =
 "transition-colors hover:border-border-default hover:bg-surface-hover hover:shadow-tactile-pill focus-visible:border-ring focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary-soft motion-safe:transition-[background-color,border-color,box-shadow]";

const cardVariants = cva("rounded-xl border", {
 variants: {
  variant: {
   default: raisedCardClassName,
   elevated: "border-border-default bg-surface-raised shadow-tactile-shell",
   section: raisedCardClassName,
   subtle: mutedCardClassName,
   vocabulary: cn(
    mutedCardClassName,
    "hover:border-border-default hover:bg-surface-raised/90 motion-safe:transition-colors",
   ),
   interactive: cn(raisedCardClassName, interactiveCardClassName),
   interactiveFeatured: cn(
    "border-primary/40 bg-accent-subtle/50 shadow-tactile-card",
    interactiveCardClassName,
   ),
   glass: raisedCardClassName,
  },
  padding: {
   none: "",
   sm: "p-2.5",
   md: "p-2.5 sm:p-3",
   lg: "p-3 sm:p-4",
  },
 },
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
