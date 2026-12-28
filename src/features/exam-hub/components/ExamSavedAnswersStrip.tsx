"use client";

import { useTranslations } from "next-intl";

import { Button } from "@/components/ui/actions/button";
import { PreviousResultBadge } from "@/features/hanzihome/practice/saved-answers/PreviousResultBadge";
import { tallySavedAnswers } from "@/features/hanzihome/practice/saved-answers/saved-answers";
import { SavedAnswersStrip } from "@/features/hanzihome/practice/saved-answers/SavedAnswersStrip";
import type { ExerciseAnswer } from "@/features/hanzihome/practice/saved-answers/useExerciseAnswers";
import type { ExamResults } from "../model/useExamResults";

/** The learner's progress with the items that the list shows, and sessions for what is left of them. */
export function ExamSavedAnswersStrip<T extends { id: string }>({
 results: { status, waitingCount, answers },
 items,
 onContinue,
 onRedo,
}: {
 results: Pick<ExamResults, "status" | "waitingCount" | "answers">;
 items: readonly T[];
 onContinue: (undoneItems: readonly T[]) => void;
 onRedo: (needsReviewItems: readonly T[]) => void;
}) {
 const t = useTranslations("SavedAnswers");
 if (items.length === 0) return null;

 const tally = tallySavedAnswers(
  items.map(({ id }) => id),
  answers,
 );
 const undoneItems = items.filter(({ id }) => !answers.has(id));
 const needsReviewItems = items.filter(({ id }) => answers.get(id)?.score === 0);

 return (
  <SavedAnswersStrip
   status={status}
   tally={tally}
   total={items.length}
   waitingCount={waitingCount}
   usesReviewWording
  >
   {needsReviewItems.length > 0 ? (
    <Button type="button" variant="ghost" onClick={() => onRedo(needsReviewItems)}>
     {t("redoNeedsReview", { count: needsReviewItems.length })}
    </Button>
   ) : null}
   {tally.done > 0 && undoneItems.length > 0 ? (
    <Button type="button" variant="cardAction" onClick={() => onContinue(undoneItems)}>
     {t("continue")}
    </Button>
   ) : null}
  </SavedAnswersStrip>
 );
}

/** Marks an item of the list that still stands at its last saved answer. */
export function ExamPreviousResult({ answer }: { answer?: ExerciseAnswer }) {
 if (!answer) return null;
 return (
  <PreviousResultBadge usesReviewWording score={answer.score} answeredAt={answer.created_at} />
 );
}
