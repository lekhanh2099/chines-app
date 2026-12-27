import type { ReactNode } from "react";

import { Typography } from "@/components/ui/display/typography";

/** One titled row about a radical, with the title beside its text where there is room. */
export function RadicalSection({ title, children }: { title: string; children: ReactNode }) {
 return (
  <section className="grid min-w-0 gap-x-4 gap-y-1.5 p-3 sm:grid-cols-[8.5rem_minmax(0,1fr)] sm:px-4">
   <Typography as="h3" variant="label" tone="muted">
    {title}
   </Typography>
   <div className="grid min-w-0 content-start gap-1.5">{children}</div>
  </section>
 );
}
