"use client";

import type { ReactNode } from "react";
import { useTranslations } from "next-intl";

import { Typography } from "@/components/ui/display/typography";
import { AppLoading } from "@/components/ui/feedback/app-loading";
import { Card } from "@/components/ui/layout/card";
import { PreviousAnswersSwitch } from "./PreviousAnswersSwitch";
import type { SavedAnswersTally } from "./saved-answers";
import { SavedAnswersNotice } from "./SavedAnswersNotice";
import type { SavedAnswersStatus } from "./useSavedAnswers";

/**
 * How far the learner has come with the items below, and the switch that shows their earlier
 * answers. `children` are the actions that follow from the counts, so they wait for them.
 */
export function SavedAnswersStrip({
 status,
 tally,
 total,
 waitingCount,
 usesReviewWording = false,
 children,
}: {
 status: SavedAnswersStatus;
 tally: SavedAnswersTally;
 total: number;
 waitingCount: number;
 /** Says "to look at again" instead of "wrong", as exam practice does. */
 usesReviewWording?: boolean;
 children?: ReactNode;
}) {
 const t = useTranslations("SavedAnswers");
 if (status === "hidden") return null;

 return (
  <Card
   role="group"
   aria-label={t("label")}
   padding="sm"
   className="flex min-w-0 flex-wrap items-center justify-between gap-x-5 gap-y-1"
  >
   <div className="flex min-w-0 flex-wrap items-center gap-x-3.5 gap-y-1">
    {status === "ready" ? (
     <>
      <Typography weight="semibold">{t("done", { done: tally.done, total })}</Typography>
      {tally.correct > 0 ? (
       <Typography as="span" variant="bodySmall" tone="success">
        {t("correct", { count: tally.correct })}
       </Typography>
      ) : null}
      {tally.incorrect > 0 ? (
       <Typography as="span" variant="bodySmall" tone="warning">
        {t(usesReviewWording ? "needsReview" : "incorrect", { count: tally.incorrect })}
       </Typography>
      ) : null}
     </>
    ) : null}
    {status === "loading" ? <AppLoading variant="inline" label={t("loading")} /> : null}
    <SavedAnswersNotice
     status={status}
     waitingCount={waitingCount}
     className="basis-full sm:basis-auto"
    />
   </div>
   <div className="flex w-full flex-wrap items-center justify-between gap-x-4 gap-y-2 sm:w-auto">
    <PreviousAnswersSwitch />
    {status === "ready" ? (
     <div className="flex grow flex-wrap items-center justify-end gap-x-2 gap-y-1 sm:grow-0">
      {children}
     </div>
    ) : null}
   </div>
  </Card>
 );
}
