import { useId, type ReactNode } from "react";

import { Typography } from "@/components/ui/display/typography";
import { Label } from "@/components/ui/forms/label";

/** A titled run of settings rows separated by hairlines. */
export function SettingsRowGroup({ title, children }: { title?: string; children: ReactNode }) {
 const titleId = useId();

 return (
  <section className="grid min-w-0 gap-1" aria-labelledby={title ? titleId : undefined}>
   {title ? (
    <Typography as="h3" id={titleId} variant="label" tone="muted" weight="semibold">
     {title}
    </Typography>
   ) : null}
   <div className="min-w-0 divide-y divide-border-subtle border-b border-border-subtle">
    {children}
   </div>
  </section>
 );
}

/**
 * One setting: name and description on the left, its control on the right.
 * With `controlId`, the control should also set `aria-describedby={`${controlId}-description`}`.
 */
export function SettingsRow({
 label,
 description,
 controlId,
 children,
}: {
 label: ReactNode;
 description?: ReactNode;
 controlId?: string;
 children?: ReactNode;
}) {
 return (
  <div className="flex min-h-14 min-w-0 flex-wrap items-center justify-between gap-x-6 gap-y-2 py-3">
   <div className="grid min-w-0 flex-[1_1_12rem] gap-1">
    {controlId ? (
     <Label htmlFor={controlId} weight="medium">
      {label}
     </Label>
    ) : (
     <Typography as="p" variant="label" weight="medium">
      {label}
     </Typography>
    )}
    {description ? (
     <Typography
      as="p"
      id={controlId ? `${controlId}-description` : undefined}
      variant="bodySmall"
      tone="muted"
      leading="standard"
     >
      {description}
     </Typography>
    ) : null}
   </div>
   {children}
  </div>
 );
}
