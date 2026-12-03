import { Typography } from "@/components/ui/display/typography";
import type { LucideIcon } from "lucide-react";
import type { ReactNode } from "react";

import { Button } from "@/components/ui/actions/button";
import { IconTile } from "@/components/ui/display/icon-tile";

export function LessonPreviewCard({
 icon: Icon,
 eyebrow,
 title,
 actionLabel,
 onAction,
 children,
}: {
 icon: LucideIcon;
 eyebrow: string;
 title: string;
 actionLabel?: string;
 onAction?: () => void;
 children: ReactNode;
}) {
 return (
  <section className="grid min-w-0 gap-2">
   <div className="flex flex-wrap items-center justify-between gap-2">
    <div className="flex min-w-0 items-start gap-3">
     <IconTile>
      <Icon />
     </IconTile>
     <div className="min-w-0">
      <Typography
       variant="overline"
       tone="muted"
       weight="black"
       tracking="wide"
       transform="uppercase"
      >
       {eyebrow}
      </Typography>
      <Typography as="h2" variant="sectionTitle" tone="default" weight="black">
       {title}
      </Typography>
     </div>
    </div>

    {actionLabel && onAction ? (
     <Button type="button" variant="ghost" size="toolbar" onClick={onAction}>
      {actionLabel}
     </Button>
    ) : null}
   </div>

   {children}
  </section>
 );
}
