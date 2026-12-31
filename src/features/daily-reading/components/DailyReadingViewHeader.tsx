"use client";

import { ArrowLeft, ExternalLink } from "lucide-react";
import { useTranslations } from "next-intl";

import { LearnerHanziText } from "@/components/patterns/learner-text";
import { Button } from "@/components/ui/actions/button";
import { Badge } from "@/components/ui/display/badge";
import { Typography } from "@/components/ui/display/typography";
import {
 HanziText,
 PinyinText,
} from "@/features/hanzihome/components/lesson-overview/hanzi-typography";
import type { LessonDisplayMode } from "@/features/hanzihome/components/lesson-overview/types";
import { formatContextualReadingPinyin } from "@/features/hanzihome/pronunciation/contextual-pronunciation";
import { getReaderTitleTypographyStyle } from "@/features/reader/components/reader-typography";
import type { DailyReading } from "@/features/daily-reading/model/daily-reading.schemas";
import { isManualLocalDailyReadingUrl } from "@/features/daily-reading/model/daily-reading-agent-prompt";
import {
 type analyzeDailyReadingText,
 getTopicTranslationKey,
} from "@/features/daily-reading/components/daily-reading-library-utils";

type DailyReadingMastheadProps = {
 reading: DailyReading;
 displayMode: LessonDisplayMode;
 titlePronunciation: ReturnType<typeof analyzeDailyReadingText>;
 shortDateFormatter: Intl.DateTimeFormat;
};

type DailyReadingViewHeaderProps = DailyReadingMastheadProps & {
 onBack: () => void;
};

function formatDailyReadingMetaLine(
 reading: DailyReading,
 minutesLabel: string,
 shortDateFormatter: Intl.DateTimeFormat,
) {
 return [
  reading.source.publisher,
  minutesLabel,
  shortDateFormatter.format(new Date(reading.capturedAt)),
 ]
  .filter(Boolean)
  .join(" · ");
}

export function DailyReadingMasthead({
 reading,
 displayMode,
 titlePronunciation,
 shortDateFormatter,
}: DailyReadingMastheadProps) {
 const t = useTranslations("DailyReading");
 const translation =
  reading.enrichment.translation.status === "ready" ? reading.enrichment.translation.data : null;
 return (
  <header className="grid min-w-0 gap-2 border-b border-border-subtle pb-3.5">
   <div className="flex min-w-0 flex-wrap items-center gap-x-2 gap-y-1">
    {reading.classification.targetLevel !== null ? (
     <Badge variant="warning" size="sm" casing="natural">
      {reading.classification.targetLevel}
     </Badge>
    ) : null}
    <Badge size="sm" casing="natural">
     {t(getTopicTranslationKey(reading.classification.topic))}
    </Badge>
    {isManualLocalDailyReadingUrl(reading.source.url) ? (
     <Typography variant="caption" tone="secondary">
      {reading.source.publisher}
     </Typography>
    ) : (
     <a
      href={reading.source.url}
      target="_blank"
      rel="noreferrer"
      className="inline-flex items-center gap-1 text-xs font-semibold text-text-secondary transition-colors hover:text-text-primary"
     >
      <span>{reading.source.publisher}</span>
      <ExternalLink className="size-3 shrink-0" aria-hidden="true" />
     </a>
    )}
    <Typography variant="caption" tone="muted">
     {"· "}
     {t("document.minutes", { count: reading.estimatedMinutes })}
     {" · "}
     {shortDateFormatter.format(new Date(reading.capturedAt))}
    </Typography>
   </div>
   <div className="grid min-w-0 gap-1.5">
    <div className="text-balance">
     <LearnerHanziText
      as="h2"
      size="title"
      leading="snug"
      wrapping="breakWords"
      style={getReaderTitleTypographyStyle(displayMode)}
     >
      {reading.article.titleZh}
     </LearnerHanziText>
    </div>
    {displayMode.showPinyin && titlePronunciation !== null ? (
     <PinyinText as="p" variant="bodySmall" tone="accent">
      {formatContextualReadingPinyin(titlePronunciation)}
     </PinyinText>
    ) : null}
    {displayMode.showMeaning && translation !== null ? (
     <div className="text-pretty">
      <Typography variant="bodySmall" tone="secondary" leading="relaxed" wrapping="breakWords">
       {translation.titleVi}
      </Typography>
     </div>
    ) : null}
   </div>
  </header>
 );
}

export function DailyReadingViewHeader({
 reading,
 displayMode,
 titlePronunciation,
 shortDateFormatter,
 onBack,
}: DailyReadingViewHeaderProps) {
 const t = useTranslations("DailyReading");
 const translation =
  reading.enrichment.translation.status === "ready" ? reading.enrichment.translation.data : null;
 const metaLine = formatDailyReadingMetaLine(
  reading,
  t("document.minutes", { count: reading.estimatedMinutes }),
  shortDateFormatter,
 );

 return (
  <header className="grid min-w-0 gap-1.5">
   <div className="flex min-w-0 flex-wrap items-center gap-x-2 gap-y-1">
    <Button type="button" variant="ghost" size="toolbar" className="md:hidden" onClick={onBack}>
     <ArrowLeft />
     {t("document.back")}
    </Button>
    {reading.classification.targetLevel !== null ? (
     <Badge variant="warning" size="sm" casing="natural">
      {reading.classification.targetLevel}
     </Badge>
    ) : null}
    <Badge size="sm" casing="natural">
     {t(getTopicTranslationKey(reading.classification.topic))}
    </Badge>
    <Typography variant="caption" tone="muted">
     {metaLine}
    </Typography>
   </div>
   <div className="grid min-w-0 gap-1">
    <HanziText as="h1" size="card" weight="black">
     {reading.article.titleZh}
    </HanziText>
    {displayMode.showPinyin && titlePronunciation !== null ? (
     <PinyinText as="p" variant="bodySmall" tone="accent">
      {formatContextualReadingPinyin(titlePronunciation)}
     </PinyinText>
    ) : null}
    {translation !== null ? (
     <Typography variant="bodySmall" tone="secondary">
      {translation.titleVi}
     </Typography>
    ) : null}
   </div>
  </header>
 );
}
