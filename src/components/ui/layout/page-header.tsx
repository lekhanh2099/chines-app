import { Typography } from "@/components/ui/display/typography";
import type { ReactNode } from "react";

import { cn } from "@/lib/utils";

type PageHeaderDensity = "default" | "compact";

export function PageHeader({
 title,
 description,
 actions,
 eyebrow,
 meta,
 density = "default",
 hideTitle = false,
 className,
}: {
 title: string;
 description?: string;
 actions?: ReactNode;
 eyebrow?: ReactNode;
 meta?: ReactNode;
 density?: PageHeaderDensity;
 /** For pages whose title is already in the app header: keeps the heading for screen readers. */
 hideTitle?: boolean;
 className?: string;
}) {
 const compact = density === "compact";

 if (hideTitle) {
  return (
   <header
    className={cn(
     "flex min-w-0 flex-wrap items-center justify-between gap-x-4 gap-y-2",
     // Phones drop the description, so a header without actions takes no space.
     !actions && "max-sm:sr-only",
     className,
    )}
   >
    <Typography as="h1" variant="pageTitle" className="sr-only">
     {title}
    </Typography>
    {description ? (
     <Typography
      as="p"
      variant="bodySmall"
      tone="muted"
      className="hidden min-w-0 max-w-4xl flex-1 sm:block"
     >
      {description}
     </Typography>
    ) : null}
    {actions ? <div className="flex flex-wrap items-center gap-2">{actions}</div> : null}
   </header>
  );
 }

 return (
  <header
   className={cn(
    "flex min-w-0 flex-wrap items-start justify-between",
    compact ? "gap-3" : "gap-4",
    className,
   )}
  >
   <div className={cn("grid min-w-0 max-w-3xl flex-[1_1_18rem]", compact ? "gap-2" : "gap-3")}>
    <div className={cn("grid", compact ? "gap-1" : "gap-1.5")}>
     {eyebrow ? (
      <Typography
       as="div"
       variant="overline"
       tone="muted"
       weight="black"
       tracking="wide"
       transform="uppercase"
      >
       {eyebrow}
      </Typography>
     ) : null}
     <Typography
      as="h1"
      variant={compact ? "sectionTitle" : "pageTitle"}
      tone="default"
      weight="black"
      leading="tight"
      tracking="tight"
     >
      {title}
     </Typography>
    </div>
    {description ? (
     <Typography
      as="p"
      variant="bodySmall"
      tone="muted"
      weight="medium"
      leading={compact ? "compact" : "standard"}
     >
      {description}
     </Typography>
    ) : null}
    {meta ? <div>{meta}</div> : null}
   </div>
   {actions ? (
    <div className="flex w-full min-w-0 max-w-full flex-wrap items-center gap-2 sm:w-auto sm:flex-[0_1_auto] sm:justify-end">
     {actions}
    </div>
   ) : null}
  </header>
 );
}
