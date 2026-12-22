import type * as React from "react";
import { cn } from "@/lib/utils";
import { cva, type VariantProps } from "class-variance-authority";

const badgeVariants = cva(
 "inline-flex items-center gap-1.5 rounded-full font-bold border-transparent [&_svg]:size-3.5 [&_svg]:shrink-0",
 {
  variants: {
   variant: {
    default: "border bg-bg-subtle text-text-secondary",
    accent: "border bg-accent-subtle text-accent-text",
    warning: "border bg-warning-subtle text-warning-text",
    danger: "border bg-danger-subtle text-danger-text",
    success: "border bg-success-subtle text-success-text",
    info: "border bg-info-subtle text-info-text",
    purple: "border bg-purple-subtle text-purple-text",
    count: "min-w-5 justify-center bg-surface-muted text-foreground-muted tabular-nums",
   },
   size: {
    sm: "px-2 py-0.5 text-[0.625rem]",
    md: "px-2.5 py-1 text-[0.625rem]",
    lg: "px-3 py-1.5 text-xs",
   },
   casing: {
    label: "uppercase tracking-[0.18em]",
    natural: "normal-case tracking-normal",
   },
  },
  defaultVariants: {
   variant: "default",
   size: "md",
   casing: "label",
  },
 },
);

type BadgeProps = React.ComponentProps<"span"> & VariantProps<typeof badgeVariants>;

function Badge({ className, variant, size, casing, children, ...rest }: BadgeProps) {
 return (
  <span
   data-slot="badge"
   className={cn(badgeVariants({ variant, size, casing }), className)}
   {...rest}
  >
   {children}
  </span>
 );
}

export { Badge, badgeVariants };
