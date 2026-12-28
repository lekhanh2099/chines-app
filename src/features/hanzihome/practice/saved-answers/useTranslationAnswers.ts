"use client";

import { useCallback, useMemo } from "react";
import { z } from "zod";

import { practiceItemKey } from "@/features/hanzihome/practice/practice-attempt.schemas";
import type {
 TranslationAttempt,
 TranslationSegment,
} from "@/features/hanzihome/practice/translation-practice";
import { readSavedAnswers, type SavedAnswer } from "./saved-answers";
import { useSavedAnswers } from "./useSavedAnswers";

/** What the learner wrote. A blank translation only opened the reference, so it is no answer. */
const translationAnswerSchema = z.object({ answer: z.string().regex(/\S/u) });

export type TranslationAnswer = SavedAnswer<z.output<typeof translationAnswerSchema>>;

/**
 * The learner's newest translation of every segment, in both directions, by `practiceItemKey`.
 * `segments` needs a stable identity.
 */
export function useTranslationAnswers(segments: readonly TranslationSegment[]) {
 const contentIds = useMemo(() => segments.map(({ id }) => id), [segments]);
 const { status, attempts, waitingCount, save } = useSavedAnswers({
  surface: "translation",
  contentIds,
 });
 const answers: ReadonlyMap<string, TranslationAnswer> = useMemo(
  () => readSavedAnswers(attempts, translationAnswerSchema, practiceItemKey),
  [attempts],
 );
 const record = useCallback(
  ({ segmentId, direction, answer, score, responseMs }: TranslationAttempt, reference: string) =>
   save({
    contentId: segmentId,
    direction,
    answer: { answer, reference },
    scorePercent: score,
    responseMs,
   }),
  [save],
 );
 return { status, waitingCount, answers, record };
}

export type TranslationAnswers = ReturnType<typeof useTranslationAnswers>;
