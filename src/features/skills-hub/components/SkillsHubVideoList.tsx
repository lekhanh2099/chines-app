"use client";

import { useEffect, useRef, useState, type ReactNode } from "react";
import { ChevronLeft, ChevronRight } from "lucide-react";
import { useTranslations } from "next-intl";

import { Button } from "@/components/ui/actions/button";
import { Typography } from "@/components/ui/display/typography";
import { Card } from "@/components/ui/layout/card";
import { HanziText } from "@/features/hanzihome/components/lesson-overview/hanzi-typography";
import { Link } from "@/i18n/navigation";

import { VideoThumbnail } from "./VideoThumbnail";

export type SkillsHubVideoListItem = {
 videoId: string;
 title: string;
 meta: string;
 started: boolean;
};

/** One row of videos on every page: as many columns as the list has room for. */
const LIST_LAYOUTS = [
 { minWidth: 1040, pageSize: 5, className: "grid min-w-0 grid-cols-5 gap-2" },
 { minWidth: 800, pageSize: 4, className: "grid min-w-0 grid-cols-4 gap-2" },
 { minWidth: 560, pageSize: 3, className: "grid min-w-0 grid-cols-3 gap-2" },
 { minWidth: 0, pageSize: 2, className: "grid min-w-0 grid-cols-2 gap-2" },
];
const NARROWEST_LAYOUT = { minWidth: 0, pageSize: 2, className: "grid min-w-0 grid-cols-2 gap-2" };

/** Videos to open in shadowing, one page at a time, with the caller's filters beside the pager. */
export function SkillsHubVideoList({
 label,
 items,
 toolbar,
}: {
 label: string;
 items: SkillsHubVideoListItem[];
 toolbar?: ReactNode;
}) {
 const t = useTranslations("SkillsHub.video.pager");
 const containerRef = useRef<HTMLDivElement>(null);
 const [width, setWidth] = useState(0);
 const [requestedPage, setRequestedPage] = useState(0);

 useEffect(() => {
  const container = containerRef.current;
  if (!container) return undefined;
  const observer = new ResizeObserver(([entry]) => {
   if (entry) setWidth(entry.contentRect.width);
  });
  observer.observe(container);
  return () => observer.disconnect();
 }, []);

 const layout = LIST_LAYOUTS.find((candidate) => width >= candidate.minWidth) ?? NARROWEST_LAYOUT;
 const pageCount = Math.max(1, Math.ceil(items.length / layout.pageSize));
 const page = Math.min(requestedPage, pageCount - 1);
 const visible = items.slice(page * layout.pageSize, (page + 1) * layout.pageSize);
 const pager =
  pageCount > 1 ? (
   <div className="flex shrink-0 items-center gap-1">
    <Typography as="p" variant="caption" tone="muted" aria-live="polite">
     {t("page", { current: page + 1, total: pageCount })}
    </Typography>
    <Button
     type="button"
     variant="ghost"
     size="icon-toolbar"
     aria-label={t("previous")}
     disabled={page === 0}
     onClick={() => setRequestedPage(page - 1)}
    >
     <ChevronLeft aria-hidden="true" />
    </Button>
    <Button
     type="button"
     variant="ghost"
     size="icon-toolbar"
     aria-label={t("next")}
     disabled={page === pageCount - 1}
     onClick={() => setRequestedPage(page + 1)}
    >
     <ChevronRight aria-hidden="true" />
    </Button>
   </div>
  ) : null;

 return (
  <div ref={containerRef} className="grid min-w-0 content-start gap-2">
   {toolbar || pager ? (
    <div className="flex min-w-0 flex-wrap items-center justify-end gap-2">
     {toolbar ? <div className="min-w-0 flex-[1_1_16rem]">{toolbar}</div> : null}
     {pager}
    </div>
   ) : null}
   <ul aria-label={label} className={layout.className}>
    {visible.map((video) => (
     <li key={video.videoId} className="min-w-0">
      <Card variant="interactive" padding="sm" asChild>
       <Link
        href={{ pathname: "/shadowing", query: { v: video.videoId } }}
        prefetch={false}
        className="grid h-full min-w-0 content-start gap-2"
       >
        <VideoThumbnail videoId={video.videoId} />
        <span className="grid min-w-0 gap-0.5">
         <HanziText as="span" size="small" wrapping="breakWords" clamp="two">
          {video.title}
         </HanziText>
         <Typography
          as="span"
          variant="caption"
          tone={video.started ? "accent" : "muted"}
          clamp="one"
         >
          {video.meta}
         </Typography>
        </span>
       </Link>
      </Card>
     </li>
    ))}
   </ul>
  </div>
 );
}
