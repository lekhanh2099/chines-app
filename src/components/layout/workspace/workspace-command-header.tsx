import { Typography } from "@/components/ui/display/typography";
import type { ReactNode } from "react";

import { cn } from "@/lib/utils";

type WorkspaceCommandHeaderProps = {
 title: ReactNode;
 hideTitle?: boolean;
 description?: ReactNode;
 meta?: ReactNode;
 search?: ReactNode;
 controls?: ReactNode;
 children?: ReactNode;
 className?: string;
};

export function WorkspaceCommandHeader({
 title,
 hideTitle = false,
 description,
 meta,
 search,
 controls,
 children,
 className,
}: WorkspaceCommandHeaderProps) {
 return (
  <header
   className={cn(
    "sticky top-0 z-20 grid min-w-0 shrink-0 gap-1.5 border-b border-border-subtle bg-background px-3 py-2 sm:px-4 lg:px-5",
    className,
   )}
  >
   <div className="grid min-w-0 grid-cols-[minmax(0,1fr)_auto] items-center gap-x-2 gap-y-1.5 md:flex md:gap-3">
    <div className="grid min-w-0 gap-1">
     <div className="flex min-w-0 flex-wrap items-center gap-2">
      <Typography
       as="h1"
       variant="pageTitle"
       tone="default"
       weight="bold"
       clamp="one"
       className={hideTitle ? "sr-only" : "min-w-0"}
      >
       {title}
      </Typography>
      {meta}
     </div>
     {description ? (
      <Typography variant="bodySmall" tone="muted" className="hidden 2xl:block">
       {description}
      </Typography>
     ) : null}
    </div>

    {search ? (
     <div className="order-last col-span-2 min-w-0 md:order-none md:ml-auto md:max-w-sm md:flex-1">
      {search}
     </div>
    ) : null}
    {controls ? (
     <div className="flex shrink-0 items-center gap-0.5 sm:gap-1">{controls}</div>
    ) : null}
   </div>

   {children}
  </header>
 );
}
