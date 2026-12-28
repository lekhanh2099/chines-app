"use client";

import { useMemo } from "react";
import { useTranslations } from "next-intl";

import { Button } from "@/components/ui/actions/button";
import { tallySavedAnswers } from "@/features/hanzihome/practice/saved-answers/saved-answers";
import { SavedAnswersStrip } from "@/features/hanzihome/practice/saved-answers/SavedAnswersStrip";
import type { TextbookLesson } from "@/features/hanzihome/static-json/textbook-catalog";
import { useLessonExerciseResults } from "./LessonExerciseResults";
import { answerableExerciseIds } from "./textbook-exercises";

/**
 * The learner's progress with the exercises between the texts of a lesson. For a listening book,
 * which has no exercise tab with a header of its own.
 */
export function LessonExercisesStrip({
 sections,
 canonicalVocabularyTableIds,
 onSelectSection,
}: {
 /** The sections on the screen. */
 sections: TextbookLesson["sections"];
 canonicalVocabularyTableIds: readonly string[];
 onSelectSection: (sectionId: string) => void;
}) {
 const t = useTranslations("SavedAnswers");
 const { status, answers, waitingCount } = useLessonExerciseResults();
 const exerciseIds = useMemo(
  () => [...answerableExerciseIds(sections, canonicalVocabularyTableIds)],
  [canonicalVocabularyTableIds, sections],
 );
 if (exerciseIds.length === 0) return null;

 const tally = tallySavedAnswers(exerciseIds, answers);
 const nextId = exerciseIds.find((id) => !answers.has(id));

 return (
  <SavedAnswersStrip
   status={status}
   tally={tally}
   total={exerciseIds.length}
   waitingCount={waitingCount}
  >
   {tally.done > 0 && nextId ? (
    <Button type="button" variant="cardAction" onClick={() => onSelectSection(nextId)}>
     {t("continue")}
    </Button>
   ) : null}
  </SavedAnswersStrip>
 );
}
