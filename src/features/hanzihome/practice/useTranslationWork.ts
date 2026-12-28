"use client";

import { useRef, useState } from "react";
import { useSelector } from "@tanstack/react-store";

import { savePracticeAttempt } from "./practice-attempt-api";
import { practiceItemKey } from "./practice-attempt.schemas";
import { previousAnswersStore } from "./saved-answers/previous-answers-store";
import { savedScorePercent } from "./saved-answers/saved-answers";
import { useRoundState } from "./saved-answers/useRoundState";
import type { TranslationAnswers } from "./saved-answers/useTranslationAnswers";
import {
 createTranslationAttempt,
 translationReferenceText,
 type TranslationAttempt,
 type TranslationDirection,
 type TranslationSegment,
} from "./translation-practice";

/** What the learner did with the translations since the workspace opened, by item key. */
type TranslationWork = {
 drafts: Readonly<Record<string, string>>;
 attempts: Readonly<Record<string, readonly TranslationAttempt[]>>;
 /** The translations that stand next to their reference: checked and not opened again since. */
 checked: Readonly<Record<string, boolean>>;
};
const NO_WORK: TranslationWork = { drafts: {}, attempts: {}, checked: {} };
const NO_ATTEMPTS: readonly TranslationAttempt[] = [];

/** One segment in one direction; saved answers use the same key. */
export function translationItemKey(segmentId: string, direction: TranslationDirection) {
 return practiceItemKey({ content_id: segmentId, direction });
}

/**
 * The translations of a workspace: the work of this visit over the answers saved before. Without
 * `saved` the workspace starts blank and only reports attempts to the practice history.
 */
export function useTranslationWork(saved?: TranslationAnswers) {
 const isShown = useSelector(previousAnswersStore, (state) => state.isShown);
 const [saveError, setSaveError] = useState("");
 const startedAtRef = useRef<Record<string, number>>({});

 const isUnsaved = ({ drafts, checked }: TranslationWork, key: string) => {
  const draft = drafts[key] ?? "";
  return (
   draft.trim() !== "" && checked[key] !== true && draft !== saved?.answers.get(key)?.answer.answer
  );
 };
 const { state: work, update } = useRoundState(NO_WORK, (last) => ({
  ...NO_WORK,
  drafts: Object.fromEntries(Object.entries(last.drafts).filter(([key]) => isUnsaved(last, key))),
 }));

 const read = (key: string) => {
  const attempts = work.attempts[key] ?? NO_ATTEMPTS;
  const isChecked = work.checked[key] === true;
  /** The newest saved answer, unless the learner practises without the earlier ones. */
  const previous = isShown ? saved?.answers.get(key) : undefined;
  return {
   draft: work.drafts[key] ?? previous?.answer.answer ?? "",
   attempts,
   isChecked,
   /** Whether the draft is the saved answer as it was brought back, not touched yet. */
   isRestored: previous !== undefined && work.drafts[key] === undefined,
   previous,
   score: isChecked
    ? (attempts.at(-1)?.score ?? null)
    : previous
      ? savedScorePercent(previous)
      : null,
  };
 };

 const setDraft = (key: string, draft: string) => {
  if (draft.trim()) startedAtRef.current[key] ??= Date.now();
  update((current) => ({
   ...current,
   drafts: { ...current.drafts, [key]: draft },
   checked: { ...current.checked, [key]: false },
  }));
 };

 /** Puts the draft next to its reference and saves it, unless that very answer was saved before. */
 const check = (segment: TranslationSegment, direction: TranslationDirection) => {
  const key = translationItemKey(segment.id, direction);
  const { draft, attempts, previous } = read(key);
  const startedAt = startedAtRef.current[key];
  delete startedAtRef.current[key];
  const attempt = createTranslationAttempt(
   segment,
   direction,
   draft,
   startedAt === undefined ? null : Math.max(0, Date.now() - startedAt),
  );
  const isRepeated = saved !== undefined && draft === attempts.at(-1)?.answer;
  update((current) => ({
   drafts: { ...current.drafts, [key]: draft },
   attempts: isRepeated ? current.attempts : { ...current.attempts, [key]: [...attempts, attempt] },
   checked: { ...current.checked, [key]: true },
  }));

  const reference = translationReferenceText(segment, direction);
  if (saved) {
   const isKnown = isRepeated || draft === previous?.answer.answer;
   if (draft.trim() && !isKnown) saved.record(attempt, reference);
   return;
  }
  setSaveError("");
  void savePracticeAttempt({
   surface: "translation",
   contentId: segment.id,
   direction,
   answer: { answer: attempt.answer, reference },
   scorePercent: attempt.score,
   responseMs: attempt.responseMs,
  }).catch((error: Error) => setSaveError(error.message));
 };

 return {
  read,
  setDraft,
  check,
  /** Hides the reference again so that the draft can be improved. */
  edit: (key: string) => setDraft(key, read(key).draft),
  saveError,
  clearSaveError: () => setSaveError(""),
  hasUnsavedDraft: Object.entries(work.drafts).some(
   ([key, draft]) => isUnsaved(work, key) || (saveError !== "" && draft.trim() !== ""),
  ),
 };
}
