"use client";

import { useCallback, useMemo } from "react";
import { z } from "zod";

import type { DictationAttempt } from "@/features/dictation/dictation-session";
import { itemOfContent, readSavedAnswers, type SavedAnswer } from "./saved-answers";
import { useSavedAnswers } from "./useSavedAnswers";

/** What the learner typed, and the text it was checked against. */
const dictationAnswerSchema = z.object({
 answer: z.string().regex(/\S/u),
 expectedText: z.string(),
});

export type DictationAnswer = SavedAnswer<z.output<typeof dictationAnswerSchema>>;

/**
 * The learner's newest dictation of every sentence and passage of one lesson. Attempts carry the id
 * of what was dictated in `direction`, so one request restores all of them.
 */
export function useDictationAnswers(lessonId: string) {
 const contentIds = useMemo(() => [lessonId], [lessonId]);
 const { status, attempts, waitingCount, save } = useSavedAnswers({
  surface: "dictation",
  contentIds,
 });
 const answers: ReadonlyMap<string, DictationAnswer> = useMemo(
  () => readSavedAnswers(attempts, dictationAnswerSchema, itemOfContent),
  [attempts],
 );
 const record = useCallback(
  ({ entryId, answer, expectedText, mistakeCount, score, responseMs }: DictationAttempt) =>
   save({
    contentId: lessonId,
    direction: entryId,
    answer: { answer, expectedText, mistakeCount },
    scorePercent: score,
    responseMs,
   }),
  [lessonId, save],
 );
 return { status, waitingCount, answers, record };
}

export type DictationAnswers = ReturnType<typeof useDictationAnswers>;
