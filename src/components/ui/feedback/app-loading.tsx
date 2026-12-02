import type * as React from "react";
import { cva, type VariantProps } from "class-variance-authority";

import { Typography } from "@/components/ui/display/typography";
import { cn } from "@/lib/utils";

const appLoadingVariants = cva("min-w-0", {
 variants: {
  variant: {
   page:
    "flex min-h-[16rem] w-full flex-1 flex-col items-center justify-center gap-3 px-4 py-10 text-center",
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

function TianzigeMark({ className }: { className?: string }) {
 return (
  <svg viewBox="0 0 64 64" fill="none" aria-hidden="true" className={className}>
   <rect
    x="4"
    y="4"
    width="56"
    height="56"
    rx="12"
    stroke="currentColor"
    strokeOpacity={0.22}
    strokeWidth={1.5}
    fill="currentColor"
    fillOpacity={0.035}
   />
   <line
    x1="32"
    y1="7"
    x2="32"
    y2="57"
    stroke="currentColor"
    strokeOpacity={0.14}
    strokeWidth={1}
    strokeDasharray="2.5 3"
   />
   <line
    x1="7"
    y1="32"
    x2="57"
    y2="32"
    stroke="currentColor"
    strokeOpacity={0.14}
    strokeWidth={1}
    strokeDasharray="2.5 3"
   />
   <path
    className="app-loading-s1"
    d="M29.5 14.5 C31.2 16.4 33 18.2 34.4 20.2"
    stroke="currentColor"
    strokeWidth={3.6}
    strokeLinecap="round"
    strokeLinejoin="round"
   />
   <path
    className="app-loading-s2"
    d="M16.5 24.5 Q32 23.2 47.5 23.8"
    stroke="currentColor"
    strokeWidth={3.4}
    strokeLinecap="round"
   />
   <path
    className="app-loading-s3"
    d="M41.5 24.8 C38.8 36 31.2 44.6 17.5 50.2"
    stroke="currentColor"
    strokeWidth={3.4}
    strokeLinecap="round"
   />
   <path
    className="app-loading-s4"
    d="M23.5 28.5 C28.5 37.5 36.2 44.5 47.5 49.8"
    stroke="currentColor"
    strokeWidth={3.5}
    strokeLinecap="round"
   />
   <circle className="app-loading-seal text-danger" cx="52" cy="52" r="2.6" fill="currentColor" />
  </svg>
 );
}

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
   <TianzigeMark className={markSizeVariants({ variant })} />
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
