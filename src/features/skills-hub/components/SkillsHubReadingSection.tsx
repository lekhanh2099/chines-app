"use client";

import { useState, useSyncExternalStore } from "react";
import { BookOpen, Library, Newspaper, RefreshCw } from "lucide-react";
import { useFormatter, useNow, useTranslations } from "next-intl";

import { Button } from "@/components/ui/actions/button";
import { Badge } from "@/components/ui/display/badge";
import { IconTile } from "@/components/ui/display/icon-tile";
import { Typography } from "@/components/ui/display/typography";
import { Spinner } from "@/components/ui/feedback/spinner";
import { Card } from "@/components/ui/layout/card";
import { enrichDailyReadingLearningSupport } from "@/features/daily-reading/enrichment/daily-reading-enrichment.client";
import { getTopicTranslationKey } from "@/features/daily-reading/components/daily-reading-library-utils";
import {
 getDailyReadingServerSnapshot,
 getDailyReadingSnapshot,
 subscribeDailyReading,
} from "@/features/daily-reading/local/daily-reading-storage.client";
import type { DailyReading } from "@/features/daily-reading/model/daily-reading.schemas";
import {
 captureDailyReadingNow,
 useDailyReadingSettings,
} from "@/features/daily-reading/services/daily-reading.client";
import { HanziText } from "@/features/hanzihome/components/lesson-overview/hanzi-typography";
import { Link } from "@/i18n/navigation";

const MAX_RECENT_ARTICLES = 3;
const NOW_UPDATE_INTERVAL_MS = 60_000;

function readingHref(reading: DailyReading) {
 return { pathname: "/daily-reading", query: { generated: reading.id } };
}

export function SkillsHubReadingSection() {
 const t = useTranslations("SkillsHub.reading");
 const tReading = useTranslations("DailyReading");
 const format = useFormatter();
 const now = useNow({ updateInterval: NOW_UPDATE_INTERVAL_MS });
 const { items } = useSyncExternalStore(
  subscribeDailyReading,
  getDailyReadingSnapshot,
  getDailyReadingServerSnapshot,
 );

 const { settings } = useDailyReadingSettings();
 const [isCapturing, setIsCapturing] = useState(false);

 // The notification bell reports what the search found, or why it found nothing.
 const findAnotherArticle = async () => {
  setIsCapturing(true);
  try {
   const reading = await captureDailyReadingNow("manual");
   if (settings.autoEnrichmentEnabled) {
    void enrichDailyReadingLearningSupport(reading.id).catch(() => undefined);
   }
  } catch {
   // A failed search is recorded in the reading ledger, which the bell reads.
  } finally {
   setIsCapturing(false);
  }
 };
 const findButton = (
  <Button
   type="button"
   variant="outline"
   size="toolbar"
   disabled={isCapturing}
   onClick={() => void findAnotherArticle()}
  >
   {isCapturing ? (
    <Spinner data-icon="inline-start" />
   ) : (
    <RefreshCw data-icon="inline-start" aria-hidden="true" />
   )}
   {isCapturing ? t("finding") : t("findAnother")}
  </Button>
 );

 const latest = items[0];
 const recent = items.slice(1, 1 + MAX_RECENT_ARTICLES);
 const translation = latest?.enrichment.translation;
 const questions = latest?.enrichment.questions;

 return (
  <Card variant="section" padding="md" className="@container grid min-w-0 gap-3">
   <div className="flex min-w-0 items-center gap-3">
    <IconTile tone="warning" size="sm">
     <Newspaper aria-hidden="true" />
    </IconTile>
    <div className="min-w-0 flex-1">
     <Typography as="h2" variant="sectionTitle">
      {t("title")}
     </Typography>
    </div>
    <Button variant="ghost" size="toolbar" asChild>
     <Link href="/daily-reading" prefetch={false}>
      <Library data-icon="inline-start" aria-hidden="true" />
      {t("library")}
     </Link>
    </Button>
   </div>

   <div
    className={
     recent.length > 0
      ? "grid min-w-0 gap-3 @3xl:grid-cols-[minmax(0,1.4fr)_minmax(0,1fr)] @3xl:items-start"
      : "grid min-w-0 gap-3"
    }
   >
    {latest ? (
     <Card
      variant="subtle"
      padding="sm"
      className="flex min-w-0 flex-wrap items-center gap-x-4 gap-y-2"
     >
      <div className="grid min-w-0 flex-[1_1_16rem] gap-1">
       <div className="flex min-w-0 flex-wrap items-center gap-2">
        <Typography as="p" variant="overline" tone="muted">
         {t("latest")}
        </Typography>
        {translation?.status === "ready" ? (
         <Badge variant="success" casing="natural">
          {t("status.translationReady")}
         </Badge>
        ) : translation?.status === "running" ? (
         <Badge variant="info" casing="natural">
          {t("status.translationRunning")}
         </Badge>
        ) : null}
        {questions?.status === "ready" ? (
         <Badge variant="success" casing="natural">
          {t("status.questionsReady")}
         </Badge>
        ) : questions?.status === "running" ? (
         <Badge variant="info" casing="natural">
          {t("status.questionsRunning")}
         </Badge>
        ) : null}
       </div>
       <HanziText as="h3" size="medium" wrapping="breakWords" clamp="two">
        {latest.article.titleZh}
       </HanziText>
       {translation?.status === "ready" ? (
        <Typography as="p" variant="bodySmall" tone="secondary" lang="vi" clamp="one">
         {translation.data.titleVi}
        </Typography>
       ) : null}
       <Typography as="p" variant="caption" tone="muted" clamp="one">
        {t("meta", {
         publisher: latest.source.publisher,
         topic: tReading(getTopicTranslationKey(latest.classification.topic)),
         minutes: latest.estimatedMinutes,
        })}
       </Typography>
      </div>
      <div className="flex min-w-0 shrink-0 flex-wrap gap-2">
       <Button asChild size="toolbar">
        <Link href={readingHref(latest)} prefetch={false}>
         <BookOpen data-icon="inline-start" aria-hidden="true" />
         {t("read")}
        </Link>
       </Button>
       {findButton}
      </div>
     </Card>
    ) : (
     <Card
      variant="subtle"
      padding="sm"
      className="flex min-w-0 flex-wrap items-center gap-x-4 gap-y-2"
     >
      <div className="grid min-w-0 flex-[1_1_16rem] gap-1">
       <Typography as="h3" variant="cardTitle">
        {t("emptyTitle")}
       </Typography>
       <Typography as="p" variant="bodySmall" tone="secondary">
        {t("emptyDescription")}
       </Typography>
      </div>
      <div className="flex min-w-0 shrink-0 flex-wrap gap-2">
       <Button asChild size="toolbar">
        <Link href="/daily-reading" prefetch={false}>
         {t("emptyAction")}
        </Link>
       </Button>
       {findButton}
      </div>
     </Card>
    )}

    {recent.length > 0 ? (
     <ul className="grid min-w-0">
      {recent.map((reading) => (
       <li key={reading.id} className="min-w-0">
        <Button variant="navigation" align="start" wrap="normal" asChild>
         <Link
          href={readingHref(reading)}
          prefetch={false}
          className="flex w-full min-w-0 items-center gap-3"
         >
          <HanziText
           as="span"
           size="small"
           wrapping="breakWords"
           clamp="one"
           className="min-w-0 flex-1"
          >
           {reading.article.titleZh}
          </HanziText>
          <Typography as="span" variant="caption" tone="muted" className="shrink-0">
           {format.relativeTime(new Date(reading.capturedAt), { now })}
          </Typography>
         </Link>
        </Button>
       </li>
      ))}
     </ul>
    ) : null}
   </div>
  </Card>
 );
}
