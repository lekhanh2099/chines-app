"use client";

import { useMemo } from "react";
import { useSelector } from "@tanstack/react-store";

import {
 createDictationAttempt,
 type DictationAttempt,
} from "@/features/dictation/dictation-session";
import { previousAnswersStore } from "@/features/hanzihome/practice/saved-answers/previous-answers-store";
import { savedScorePercent } from "@/features/hanzihome/practice/saved-answers/saved-answers";
import type {
 DictationAnswer,
 DictationAnswers,
} from "@/features/hanzihome/practice/saved-answers/useDictationAnswers";
import { useRoundState } from "@/features/hanzihome/practice/saved-answers/useRoundState";
import { calculateChineseAccuracy } from "@/features/hanzihome/practice/text-comparison";

import {
 passageScore,
 scorePassageBySentence,
 type LessonDictationEntry,
 type PassageSentenceResult,
} from "./lesson-dictation-model";

/** What the learner did since the practice opened, by sentence id; the whole passage has its own id. */
type DictationWork = {
 answers: ReadonlyMap<string, string>;
 attempts: ReadonlyMap<string, DictationAttempt>;
 attemptCounts: ReadonlyMap<string, number>;
 checkedIds: ReadonlySet<string>;
 /** The sentences of the last passage check, which count while the passage stays checked. */
 passageResults: readonly PassageSentenceResult[];
};
const NO_WORK: DictationWork = {
 answers: new Map(),
 attempts: new Map(),
 attemptCounts: new Map(),
 checkedIds: new Set(),
 passageResults: [],
};
const NO_RESULTS: DictationWork["passageResults"] = [];

/** From here on, two texts are the same sentence with a correction and not two sentences. */
const SAME_SENTENCE_PERCENT = 50;

/**
 * The earlier answers that still belong to their sentence. Sentences are numbered inside their
 * paragraph, so an edit there can hand the number to another sentence.
 */
function answersOfEntries(
 entries: readonly LessonDictationEntry[],
 passageId: string,
 answers: ReadonlyMap<string, DictationAnswer> | undefined,
): ReadonlyMap<string, DictationAnswer> {
 const known = new Map<string, DictationAnswer>();
 if (!answers) return known;
 const passage = answers.get(passageId);
 if (passage) known.set(passageId, passage);
 for (const { id, zh } of entries) {
  const saved = answers.get(id);
  if (saved && calculateChineseAccuracy(zh, saved.answer.expectedText) >= SAME_SENTENCE_PERCENT) {
   known.set(id, saved);
  }
 }
 return known;
}

/**
 * The answers of a dictation: the work of this visit over the answers saved before. Without `saved`
 * the practice starts blank and only its caller hears of the attempts.
 */
export function useDictationWork({
 entries,
 passageId,
 saved,
}: {
 entries: readonly LessonDictationEntry[];
 passageId: string;
 saved?: DictationAnswers;
}) {
 const isShown = useSelector(previousAnswersStore, (state) => state.isShown);
 const savedAnswers = saved?.answers;
 const savedById = useMemo(
  () => answersOfEntries(entries, passageId, savedAnswers),
  [entries, passageId, savedAnswers],
 );

 const isUnsaved = ({ answers, checkedIds }: DictationWork, id: string) => {
  const answer = answers.get(id) ?? "";
  return answer.trim() !== "" && !checkedIds.has(id) && answer !== savedById.get(id)?.answer.answer;
 };
 const unsavedAnswers = (work: DictationWork) =>
  new Map([...work.answers].filter(([id]) => isUnsaved(work, id)));
 const { state: work, update } = useRoundState(NO_WORK, (last) => ({
  ...NO_WORK,
  answers: unsavedAnswers(last),
 }));

 const read = (id: string) => {
  const isChecked = work.checkedIds.has(id);
  const attempt = work.attempts.get(id);
  /** The newest saved answer, unless the learner practises without the earlier ones. */
  const previous = isShown ? savedById.get(id) : undefined;
  return {
   answer: work.answers.get(id) ?? previous?.answer.answer ?? "",
   attempt,
   attemptCount:
    attempt || previous
     ? Math.max(work.attemptCounts.get(id) ?? 0, savedById.get(id)?.attempt_count ?? 0)
     : 0,
   isChecked,
   previous,
  };
 };

 /** Shows the attempt as checked and saves it, unless that very answer was saved before. */
 const keep = (attempt: DictationAttempt, passageResults: DictationWork["passageResults"]) => {
  const { entryId: id, answer } = attempt;
  const isRepeated = saved !== undefined && answer === work.attempts.get(id)?.answer;
  if (!isRepeated && answer !== read(id).previous?.answer.answer) saved?.record(attempt);
  update((current) => ({
   answers: new Map(current.answers).set(id, answer),
   attempts: new Map(current.attempts).set(id, attempt),
   attemptCounts: isRepeated
    ? current.attemptCounts
    : new Map(current.attemptCounts).set(id, (current.attemptCounts.get(id) ?? 0) + 1),
   checkedIds: new Set(current.checkedIds).add(id),
   passageResults,
  }));
 };

 const passageResults = work.checkedIds.has(passageId) ? work.passageResults : NO_RESULTS;
 const passageScores = new Map(passageResults.map(({ entryId, score }) => [entryId, score]));
 /** The scores of this visit. Only these may show the text of their sentence. */
 const checkedScores = new Map<string, number>();
 /** The last score of every sentence, with the earlier ones unless the learner hides them. */
 const scores = new Map<string, number>();
 for (const { id } of entries) {
  const { attempt, isChecked, previous } = read(id);
  const checkedScore = isChecked && attempt ? attempt.score : passageScores.get(id);
  if (checkedScore !== undefined) checkedScores.set(id, checkedScore);
  const score = checkedScore ?? (previous ? savedScorePercent(previous) : null);
  if (score !== null) scores.set(id, score);
 }

 return {
  read,
  passageResults,
  checkedScores,
  scores,
  /** What was typed and not checked yet, by id. */
  unsaved: unsavedAnswers(work),
  /** Puts back what was typed and not checked in an earlier visit. */
  restore: (answers: ReadonlyMap<string, string>) => update((current) => ({ ...current, answers })),
  setAnswer: (id: string, answer: string) =>
   update((current) => ({ ...current, answers: new Map(current.answers).set(id, answer) })),
  checkSentence: (entry: LessonDictationEntry) => {
   const attempt = createDictationAttempt(entry.id, entry.zh, read(entry.id).answer, null);
   keep(attempt, work.passageResults);
   return attempt;
  },
  checkPassage: () => {
   const { answer } = read(passageId);
   const results = scorePassageBySentence(entries, answer);
   const attempt: DictationAttempt = {
    entryId: passageId,
    expectedText: entries.map(({ zh }) => zh).join(""),
    answer,
    score: passageScore(entries, results),
    mistakeCount: results.reduce((sum, { mistakeCount }) => sum + mistakeCount, 0),
    responseMs: null,
   };
   keep(attempt, results);
  },
  /** Opens a checked answer again so that it can be improved. */
  edit: (id: string) =>
   update((current) => {
    const checkedIds = new Set(current.checkedIds);
    checkedIds.delete(id);
    return { ...current, checkedIds };
   }),
 };
}

export type DictationWorkItem = ReturnType<ReturnType<typeof useDictationWork>["read"]>;
