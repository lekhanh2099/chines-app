import { BookOpenCheck } from "lucide-react";
import { useFormatter, useNow, useTranslations } from "next-intl";

import { Button } from "@/components/ui/actions/button";
import { IconTile } from "@/components/ui/display/icon-tile";
import { Typography } from "@/components/ui/display/typography";
import { Card } from "@/components/ui/layout/card";
import {
 HomeArrowIcon,
 HomeSectionHeader,
 useHomeLessonTitle,
 useHomeModuleLabel,
} from "@/features/home/components/HomePrimitives";
import type { HomeDashboardModel } from "@/features/home/types";
import { Link } from "@/i18n/navigation";

const NOW_UPDATE_INTERVAL_MS = 60_000;

/**
 * The books being studied (catalog and static textbooks), most recent first. The first one stands in
 * "Tiếp tục" above, so the rows are the others.
 */
export function ContinueLearningPanel({
 books,
 studiedAt,
 unavailable,
}: {
 books: HomeDashboardModel["resumeBooks"];
 studiedAt?: HomeDashboardModel["studiedAt"];
 unavailable: boolean;
}) {
 const t = useTranslations("Home");
 const format = useFormatter();
 const now = useNow({ updateInterval: NOW_UPDATE_INTERVAL_MS });
 const moduleLabel = useHomeModuleLabel();
 const lessonTitle = useHomeLessonTitle();
 const otherBooks = books.slice(1);

 return (
  <section aria-labelledby="continue-learning-title" className="min-w-0">
   <Card variant="section" padding="lg" className="grid min-w-0 gap-2">
    <HomeSectionHeader
     id="continue-learning-title"
     title={t("continueLearning.title")}
     action={
      <Button variant="link" size="inline" asChild>
       <Link href="/hanzihome">{t("continueLearning.browseLibrary")}</Link>
      </Button>
     }
    />
    {unavailable ? (
     <Typography as="p" variant="bodySmall" tone="muted">
      {t("continueLearning.catalogUnavailable")}
     </Typography>
    ) : null}
    {otherBooks.length === 0 && !unavailable ? (
     <Typography as="p" variant="bodySmall" tone="muted">
      {books.length === 0 ? t("continueLearning.empty") : t("continueLearning.onlyOne")}
     </Typography>
    ) : null}
    {otherBooks.length > 0 ? (
     <div className="min-w-0 divide-y divide-border-default/70">
      {otherBooks.map(({ id, title, lesson }) => {
       if (!lesson) return null;
       const at = studiedAt?.[id];
       return (
        // Fetching a lesson ahead loads all of it.
        <Link
         key={id}
         href={lesson.href}
         prefetch={false}
         data-home-resume-row={id}
         className="group flex min-h-11 min-w-0 items-center gap-3 py-2"
        >
         <IconTile size="sm" tone="neutral">
          <BookOpenCheck />
         </IconTile>
         <span className="grid min-w-0 flex-1 gap-0.5">
          <Typography
           as="span"
           variant="bodySmall"
           weight="bold"
           wrapping="breakWords"
           stateTone="groupAccent"
          >
           {lessonTitle(lesson)}
          </Typography>
          <Typography as="span" variant="caption" tone="muted" clamp="one">
           {lesson.courseTitle === title ? title : `${lesson.courseTitle} · ${title}`} ·{" "}
           {moduleLabel(lesson.module)}
          </Typography>
         </span>
         {at ? (
          <Typography as="span" variant="caption" tone="muted" className="shrink-0">
           {format.relativeTime(new Date(at), { now })}
          </Typography>
         ) : null}
         <HomeArrowIcon />
        </Link>
       );
      })}
     </div>
    ) : null}
   </Card>
  </section>
 );
}
