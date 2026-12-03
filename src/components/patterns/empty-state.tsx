import type * as React from "react";
import { cva, type VariantProps } from "class-variance-authority";

import { Typography } from "@/components/ui/display/typography";
import { IconTile } from "@/components/ui/display/icon-tile";
import { cn } from "@/lib/utils";

const emptyStateVariants = cva("grid w-full justify-items-center text-center", {
 variants: {
  size: {
   compact: "gap-2 p-4",
   default: "gap-3 p-6",
   spacious: "gap-4 p-6 sm:p-8",
  },
  surface: {
   plain: "",
   card: "rounded-xl border border-border-default bg-surface",
   subtle: "rounded-xl border border-border-default bg-surface-muted",
   accent: "rounded-xl border border-accent/25 bg-accent-subtle",
  },
  align: {
   center: "justify-items-center text-center",
   start: "justify-items-start text-left",
  },
 },
 defaultVariants: {
  size: "default",
  surface: "plain",
  align: "center",
 },
});

type EmptyStateProps = React.ComponentProps<"section"> &
 VariantProps<typeof emptyStateVariants> & {
  icon?: React.ReactNode;
  title: React.ReactNode;
  description?: React.ReactNode;
  actions?: React.ReactNode;
 };

function EmptyState({
 className,
 size,
 surface,
 align,
 icon,
 title,
 description,
 actions,
 ...props
}: EmptyStateProps) {
 return (
  <section
   data-slot="empty-state"
   className={cn(emptyStateVariants({ size, surface, align }), className)}
   {...props}
  >
   {icon ? <IconTile data-slot="empty-state-icon">{icon}</IconTile> : null}

   <div className="grid max-w-lg gap-1">
    <Typography as="h3" variant="cardTitle">
     {title}
    </Typography>
    {description ? (
     <Typography variant="bodySmall" tone="muted">
      {description}
     </Typography>
    ) : null}
   </div>

   {actions ? (
    <div
     data-slot="empty-state-actions"
     className="flex flex-wrap items-center justify-center gap-2"
    >
     {actions}
    </div>
   ) : null}
  </section>
 );
}

export { EmptyState, emptyStateVariants };
export type { EmptyStateProps };
