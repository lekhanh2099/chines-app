"use client";

import { useCallback, useMemo } from "react";
import { z } from "zod";

import { itemOfContent, readSavedAnswers, type SavedAnswer } from "./saved-answers";
import { useSavedAnswers, type NewSavedAnswer } from "./useSavedAnswers";

/** What the learner typed or put together, or the letter of the option they chose. */
const exerciseAnswerSchema = z.object({ text: z.string().regex(/\S/u) });

export type ExerciseAnswer = SavedAnswer<z.output<typeof exerciseAnswerSchema>>;

/**
 * The learner's newest answer to every exercise of one lesson or collection. Attempts carry the
 * exercise id in `direction`, so one request restores all of them.
 */
export function useExerciseAnswers({
 contentId,
 isEnabled,
}: {
 contentId: string;
 isEnabled?: boolean;
}) {
 const contentIds = useMemo(() => [contentId], [contentId]);
 const { status, attempts, waitingCount, save } = useSavedAnswers({
  surface: "exercise",
  contentIds,
  isEnabled,
 });
 const answers: ReadonlyMap<string, ExerciseAnswer> = useMemo(
  () => readSavedAnswers(attempts, exerciseAnswerSchema, itemOfContent),
  [attempts],
 );
 /** Saves a checked answer. An open question has no score. */
 const record = useCallback(
  (exerciseId: string, text: string, scorePercent: NewSavedAnswer["scorePercent"]) =>
   save({ contentId, direction: exerciseId, answer: { text }, scorePercent }),
  [contentId, save],
 );
 return useMemo(
  () => ({ status, waitingCount, answers, record }),
  [answers, record, status, waitingCount],
 );
}
