"use client";

import type { ComponentProps, ReactNode } from "react";
import { ArrowRight, Play, type LucideIcon } from "lucide-react";
import { useFormatter, useNow } from "next-intl";

import { Button } from "@/components/ui/actions/button";
import { IconTile } from "@/components/ui/display/icon-tile";
import { Typography } from "@/components/ui/display/typography";
import { Card } from "@/components/ui/layout/card";
import { useDesktopLayout } from "@/hooks/useDesktopLayout";
import { Link } from "@/i18n/navigation";
import { cn } from "@/lib/utils";

const NOW_UPDATE_INTERVAL_MS = 60_000;

/** One place to go back to, whatever part of the app it is in. */
export type ContinueItem = {
 id: string;
 href: string;
 /** The skill, textbook or kind of page. */
 source: string;
 icon: LucideIcon;
 tone: NonNullable<ComponentProps<typeof IconTile>["tone"]>;
 title: string;
 where: string;
 /** From 0 to 1, where the length is known. */
 progress?: number;
 at?: string;
};

function useTimeAgo() {
 const format = useFormatter();
 const now = useNow({ updateInterval: NOW_UPDATE_INTERVAL_MS });
 return (at?: string) => (at ? format.relativeTime(new Date(at), { now }) : "");
}

function ProgressLine({ progress }: Pick<ContinueItem, "progress">) {
 if (progress === undefined) return null;
 return (
  <span aria-hidden="true" className="block h-1 w-full overflow-hidden rounded-full bg-bg-subtle">
   <span
    className="block h-full rounded-full bg-primary"
    style={{ width: `${Math.min(1, Math.max(0, progress)) * 100}%` }}
   />
  </span>
 );
}

function CardHeading({ item, timeAgo }: { item: ContinueItem; timeAgo: string }) {
 const ItemIcon = item.icon;
 return (
  <span className="flex min-w-0 items-center gap-2">
   <IconTile size="sm" tone={item.tone}>
    <ItemIcon />
   </IconTile>
   <Typography as="span" variant="caption" tone="secondary" clamp="one" className="flex-1">
    {item.source}
   </Typography>
   <Typography as="span" variant="caption" tone="muted" className="shrink-0">
    {timeAgo}
   </Typography>
  </span>
 );
}

function LeadCard({
 item,
 timeAgo,
 action,
}: {
 item: ContinueItem;
 timeAgo: string;
 action: string;
}) {
 return (
  <Card variant="interactiveFeatured" padding="lg" asChild>
   <Link
    href={item.href}
    prefetch={false}
    data-continue-item={item.id}
    className="flex h-full min-w-0 flex-col gap-2"
   >
    <CardHeading item={item} timeAgo={timeAgo} />
    <Typography as="span" variant="sectionTitle" clamp="two" wrapping="breakWords">
     {item.title}
    </Typography>
    <span className="mt-auto flex min-w-0 items-center gap-3">
     <span className="grid min-w-0 flex-1 gap-1.5">
      <Typography as="span" variant="bodySmall" tone="secondary" clamp="one">
       {item.where}
      </Typography>
      <ProgressLine progress={item.progress} />
     </span>
     <Button asChild size="toolbar">
      <span>
       <Play data-icon="inline-start" aria-hidden="true" />
       {action}
      </span>
     </Button>
    </span>
   </Link>
  </Card>
 );
}

function PlaceCard({ item, timeAgo }: { item: ContinueItem; timeAgo: string }) {
 return (
  <Card variant="interactive" padding="md" asChild>
   <Link
    href={item.href}
    prefetch={false}
    data-continue-item={item.id}
    className="flex h-full min-w-0 flex-col gap-2"
   >
    <CardHeading item={item} timeAgo={timeAgo} />
    <Typography as="span" variant="label" clamp="two" wrapping="breakWords">
     {item.title}
    </Typography>
    <span className="mt-auto grid min-w-0 gap-1.5">
     <span className="flex min-w-0 items-center justify-between gap-2">
      <Typography as="span" variant="caption" tone="secondary" clamp="one">
       {item.where}
      </Typography>
      <ArrowRight aria-hidden="true" className="size-4 shrink-0 text-primary" />
     </span>
     <ProgressLine progress={item.progress} />
    </span>
   </Link>
  </Card>
 );
}

function PlaceRow({ item, timeAgo }: { item: ContinueItem; timeAgo: string }) {
 const ItemIcon = item.icon;
 return (
  <Link
   href={item.href}
   prefetch={false}
   data-continue-item={item.id}
   className="flex min-h-14 min-w-0 items-center gap-3 px-3 py-2"
  >
   <IconTile size="sm" tone={item.tone}>
    <ItemIcon />
   </IconTile>
   <span className="grid min-w-0 flex-1">
    <Typography as="span" variant="label" clamp="one">
     {item.title}
    </Typography>
    <Typography as="span" variant="caption" tone="muted" clamp="one">
     {item.source} · {item.where}
    </Typography>
   </span>
   <Typography as="span" variant="caption" tone="muted" className="shrink-0">
    {timeAgo}
   </Typography>
  </Link>
 );
}

/**
 * The places the learner stopped at, one for each part of the app, the latest one large. A row of
 * cards from the `lg` breakpoint up, a short list below it.
 */
export function ContinueStrip({
 title,
 action,
 items,
 aside,
}: {
 title: string;
 action: string;
 items: readonly ContinueItem[];
 aside?: ReactNode;
}) {
 const isDesktop = useDesktopLayout();
 const timeAgo = useTimeAgo();
 const [lead, ...others] = items;
 if (!lead) return aside ? <div className="flex min-w-0 justify-end">{aside}</div> : null;

 return (
  <section aria-label={title} className="@container grid min-w-0 gap-2">
   <div className="flex min-w-0 flex-wrap items-center justify-between gap-x-3 gap-y-2">
    <Typography as="h2" variant="sectionTitle">
     {title}
    </Typography>
    {aside}
   </div>
   {isDesktop ? (
    <ul
     className={cn(
      "grid min-w-0 gap-3",
      others.length > 3
       ? "grid-cols-2 @5xl:grid-cols-[minmax(0,1.7fr)_repeat(4,minmax(0,1fr))]"
       : "grid-cols-3 @5xl:grid-cols-[minmax(0,1.5fr)_repeat(3,minmax(0,1fr))]",
     )}
    >
     <li className="col-span-full min-w-0 @5xl:col-span-1">
      <LeadCard item={lead} timeAgo={timeAgo(lead.at)} action={action} />
     </li>
     {others.map((item) => (
      <li key={item.id} className="min-w-0">
       <PlaceCard item={item} timeAgo={timeAgo(item.at)} />
      </li>
     ))}
    </ul>
   ) : (
    <>
     <LeadCard item={lead} timeAgo={timeAgo(lead.at)} action={action} />
     {others.length > 0 ? (
      <Card variant="section" padding="none">
       <ul className="divide-y divide-border-default/70">
        {others.map((item) => (
         <li key={item.id} className="min-w-0">
          <PlaceRow item={item} timeAgo={timeAgo(item.at)} />
         </li>
        ))}
       </ul>
      </Card>
     ) : null}
    </>
   )}
  </section>
 );
}
