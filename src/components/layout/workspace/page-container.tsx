import type * as React from "react";
import { cn } from "@/lib/utils";

type PageContainerProps = React.ComponentProps<"div"> & {
 /** Layout for the padded content frame, e.g. `xl:h-full` for a page that fills the shell. */
 contentClassName?: string;
};

/**
 * Fluid page wrapper — full width, no max-width, no nested page scroll.
 * Scroll is owned by the app main shell.
 */
function PageContainer({ className, contentClassName, children, ...rest }: PageContainerProps) {
 return (
  <div data-page className={cn("w-full min-w-0", className)} {...rest}>
   <div className={cn("w-full min-w-0 px-3 py-3 sm:px-4 lg:px-5", contentClassName)}>
    {children}
   </div>
  </div>
 );
}

export { PageContainer };
