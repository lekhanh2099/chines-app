import type * as React from "react";
import { cva, type VariantProps } from "class-variance-authority";

import { ZhuoWriting } from "@/components/layout/navigation/brand-glyph";
import { Typography } from "@/components/ui/display/typography";
import { cn } from "@/lib/utils";

const appLoadingVariants = cva("min-w-0", {
 variants: {
  variant: {
   page:
    "flex h-full min-h-[16rem] w-full flex-1 flex-col items-center justify-center gap-3 px-4 py-10 text-center",
   section: "flex min-h-[8rem] w-full flex-col items-center justify-center gap-2.5 p-5 text-center",
   inline: "inline-flex items-center gap-2 py-1 text-left",
  },
  surface: {
   plain: "",
   card: "rounded-xl border border-border-default bg-bg-card",
  },
 },
 defaultVariants: {
  variant: "section",
  surface: "plain",
 },
});

const markSizeVariants = cva("shrink-0 text-primary", {
 variants: {
  variant: {
   page: "size-14",
   section: "size-10",
   inline: "size-5",
  },
 },
 defaultVariants: {
  variant: "section",
 },
});

type AppLoadingProps = React.ComponentProps<"div"> &
 VariantProps<typeof appLoadingVariants> & {
  label?: string;
 };

function AppLoading({
 className,
 variant = "section",
 surface = "plain",
 label,
 ...props
}: AppLoadingProps) {
 const accessibleLabel = label ?? "Đang tải…";

 return (
  <div
   data-slot="app-loading"
   role="status"
   aria-busy="true"
   aria-live="polite"
   aria-label={accessibleLabel}
   className={cn(appLoadingVariants({ variant, surface }), className)}
   {...props}
  >
   <ZhuoWriting className={markSizeVariants({ variant })} />
   {label ? (
    <Typography
     as="span"
     variant={variant === "inline" ? "caption" : "bodySmall"}
     tone="muted"
     aria-hidden="true"
    >
     {label}
    </Typography>
   ) : (
    <span className="sr-only">{accessibleLabel}</span>
   )}
   {variant === "page" ? (
    <div aria-hidden="true" className="h-1 w-28 overflow-hidden rounded-full bg-border-default">
     <div className="app-loading-bar h-full w-1/2 rounded-full bg-primary" />
    </div>
   ) : null}
  </div>
 );
}

export { AppLoading, appLoadingVariants };
export type { AppLoadingProps };
