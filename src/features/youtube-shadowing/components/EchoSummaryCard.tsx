"use client";

import { RotateCcw } from "lucide-react";
import { useFormatter, useTranslations } from "next-intl";

import { Button } from "@/components/ui/actions/button";
import { Typography } from "@/components/ui/display/typography";
import { Card } from "@/components/ui/layout/card";
import { HanziText } from "@/features/hanzihome/components/lesson-overview/hanzi-typography";
import { Link } from "@/i18n/navigation";

import { compareEchoPace, echoPaceSchema } from "../model/echo-practice";
import type { summarizePracticeRatings } from "../model/practice-review";

function SummaryCount({ value, label }: { value: number; label: string }) {
 return (
  <Card variant="subtle" padding="md" className="grid min-w-0 justify-items-center gap-1">
   <Typography as="p" variant="pageTitle" className="tabular-nums">
    {value}
   </Typography>
   <Typography as="p" variant="caption" tone="secondary">
    {label}
   </Typography>
  </Card>
 );
}

/** Shown once every sentence of the video has a self-rating. */
export function EchoSummaryCard({
 title,
 sentenceCount,
 summary,
 speakingRate,
 paceDeltaSeconds,
 onReview,
}: {
 title: string;
 sentenceCount: number;
 summary: ReturnType<typeof summarizePracticeRatings>;
 /** Chinese characters per minute in the video; 0 when the script has no timestamps. */
 speakingRate: number;
 /** Average of the learner's take minus the video's sentence, in seconds; 0 without takes. */
 paceDeltaSeconds: number;
 onReview: (sentenceIndexes: number[]) => void;
}) {
 const t = useTranslations("YoutubeShadowing.summary");
 const format = useFormatter();
 const { again, ok, good } = summary.indexesByRating;
 const pace = compareEchoPace(0, paceDeltaSeconds);
 const difference = format.number(pace.differenceSeconds, { maximumFractionDigits: 1 });

 return (
  <div className="grid min-w-0 gap-3">
   <div className="grid min-w-0 gap-1">
    <Typography as="h2" variant="sectionTitle">
     {t("title", { count: sentenceCount })}
    </Typography>
    <HanziText as="p" size="medium" wrapping="breakWords">
     {title}
    </HanziText>
   </div>
   <div className="grid min-w-0 grid-cols-3 gap-2">
    <SummaryCount value={good.length} label={t("good")} />
    <SummaryCount value={ok.length} label={t("ok")} />
    <SummaryCount value={again.length} label={t("again")} />
   </div>
   {speakingRate > 0 ? (
    <Typography as="p" variant="bodySmall" tone="secondary">
     {t("speakingRate", { rate: speakingRate })}{" "}
     {pace.pace === echoPaceSchema.enum.slower
      ? t("slower", { difference })
      : pace.pace === echoPaceSchema.enum.faster
        ? t("faster", { difference })
        : null}
    </Typography>
   ) : null}
   <div className="flex min-w-0 flex-wrap gap-2">
    {again.length > 0 ? (
     <Button type="button" size="toolbar" onClick={() => onReview(again)}>
      <RotateCcw data-icon="inline-start" aria-hidden="true" />
      {t("reviewAgain", { count: again.length })}
     </Button>
    ) : null}
    {ok.length > 0 ? (
     <Button
      type="button"
      variant={again.length > 0 ? "outline" : "default"}
      size="toolbar"
      onClick={() => onReview(ok)}
     >
      <RotateCcw data-icon="inline-start" aria-hidden="true" />
      {t("reviewOk", { count: ok.length })}
     </Button>
    ) : null}
    <Button variant="outline" size="toolbar" asChild>
     <Link href="/skills" prefetch={false}>
      {t("otherVideo")}
     </Link>
    </Button>
   </div>
  </div>
 );
}
