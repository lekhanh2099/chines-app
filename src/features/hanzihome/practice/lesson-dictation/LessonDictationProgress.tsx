"use client";

import { useTranslations } from "next-intl";

import { Typography } from "@/components/ui/display/typography";
import { AppLoading } from "@/components/ui/feedback/app-loading";
import { PreviousAnswersSwitch } from "@/features/hanzihome/practice/saved-answers/PreviousAnswersSwitch";
import type { DictationAnswers } from "@/features/hanzihome/practice/saved-answers/useDictationAnswers";

/** How many sentences have a score and their average, beside the switch for earlier answers. */
export function LessonDictationProgress({
 scores,
 total,
 savedAnswers,
}: {
 scores: ReadonlyMap<string, number>;
 total: number;
 /** Left out where answers are not saved: there is nothing to switch. */
 savedAnswers?: Pick<DictationAnswers, "status">;
}) {
 const t = useTranslations("Dictation.lesson");
 const sum = [...scores.values()].reduce((reached, score) => reached + score, 0);

 return (
  <div className="flex min-w-0 flex-col-reverse gap-x-4 gap-y-1 sm:flex-row sm:flex-wrap sm:items-center">
   {savedAnswers ? <PreviousAnswersSwitch /> : null}
   {savedAnswers?.status === "loading" ? (
    <AppLoading variant="inline" />
   ) : (
    <Typography variant="caption" tone="muted" className="tabular-nums">
     {t("checkedSummary", { checked: scores.size, total })}
     {scores.size > 0 ? ` · ${t("averageScore", { score: Math.round(sum / scores.size) })}` : ""}
    </Typography>
   )}
  </div>
 );
}
