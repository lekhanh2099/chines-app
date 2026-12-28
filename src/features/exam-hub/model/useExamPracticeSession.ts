"use client";

import { useCallback, useMemo, useState } from "react";
import { z } from "zod";

import { normalizeMandarinAnswer, stripInlineExamTags } from "./exam-hub-data";
import type { TranslationParagraph, TranslationSentence } from "./exam-hub.schema";

export const SessionItemOutcomeSchema = z.enum(["correct", "reviewed"]);
export type SessionItemOutcome = z.infer<typeof SessionItemOutcomeSchema>;

export interface TranslationDraftCheck {
 isExactMatch: boolean;
 matchedKeywords: string[];
 missingKeywords: string[];
}

const KW_TAG_REGEX = /<kw>([\s\S]*?)<\/kw>/g;

export function extractExpectedKeywords(
 taggedAnswer: string,
 highlightTerms: readonly string[],
): string[] {
 const found: string[] = [];
 const regex = new RegExp(KW_TAG_REGEX.source, "g");
 let match = regex.exec(taggedAnswer);
 while (match !== null) {
  const token = match[1]?.trim() ?? "";
  if (token.length > 0 && !found.includes(token)) {
   found.push(token);
  }
  match = regex.exec(taggedAnswer);
 }
 for (const term of highlightTerms) {
  const clean = term.trim();
  if (clean.length > 0 && !found.includes(clean)) {
   found.push(clean);
  }
 }
 return found;
}

export function evaluateTranslationSentenceDraft(
 draft: string,
 item: TranslationSentence,
): TranslationDraftCheck {
 const normalizedDraft = normalizeMandarinAnswer(draft);
 const candidates = [item.answer, item.teacherModelZh, item.altAnswer].filter(
  (candidate) => candidate.trim().length > 0,
 );
 const isExactMatch =
  normalizedDraft.length > 0 &&
  candidates.some((candidate) => normalizeMandarinAnswer(candidate) === normalizedDraft);

 const keywords = extractExpectedKeywords(item.answer, item.highlightTerms);
 const plainDraft = stripInlineExamTags(draft);
 const matchedKeywords: string[] = [];
 const missingKeywords: string[] = [];
 for (const kw of keywords) {
  if (plainDraft.includes(kw)) {
   matchedKeywords.push(kw);
  } else {
   missingKeywords.push(kw);
  }
 }
 return { isExactMatch, matchedKeywords, missingKeywords };
}

export function evaluateRequiredVocabDraft(
 draft: string,
 vocabList: readonly string[],
): { matched: string[]; missing: string[] } {
 const matched: string[] = [];
 const missing: string[] = [];
 for (const word of vocabList) {
  if (draft.includes(word)) {
   matched.push(word);
  } else {
   missing.push(word);
  }
 }
 return { matched, missing };
}

/** A sentence is right when it matches an answer or has every keyword of it. */
export function isTranslationSentenceCorrect(draft: string, item: TranslationSentence): boolean {
 const { isExactMatch, matchedKeywords, missingKeywords } = evaluateTranslationSentenceDraft(
  draft,
  item,
 );
 return isExactMatch || (matchedKeywords.length > 0 && missingKeywords.length === 0);
}

/** A paragraph is right when it uses every required word. */
export function isTranslationParagraphCorrect(draft: string, para: TranslationParagraph): boolean {
 return (
  para.vocabList.length > 0 &&
  evaluateRequiredVocabDraft(draft, para.vocabList).missing.length === 0
 );
}

function shuffleArray(ids: readonly string[]): string[] {
 const copy = [...ids];
 for (let idx = copy.length - 1; idx > 0; idx -= 1) {
  const swapIdx = Math.floor(Math.random() * (idx + 1));
  const current = copy[idx];
  const target = copy[swapIdx];
  if (current !== undefined && target !== undefined) {
   copy[idx] = target;
   copy[swapIdx] = current;
  }
 }
 return copy;
}

export function useExamPracticeSession<T extends { id: string }>(items: readonly T[]) {
 const [isActive, setIsActive] = useState(false);
 const [orderedIds, setOrderedIds] = useState<string[]>([]);
 const [currentIndex, setCurrentIndex] = useState(0);
 const [isCompleted, setIsCompleted] = useState(false);
 const [outcomes, setOutcomes] = useState<Record<string, SessionItemOutcome>>({});

 const itemById = useMemo(() => {
  const map = new Map<string, T>();
  for (const item of items) {
   map.set(item.id, item);
  }
  return map;
 }, [items]);

 const sessionItems = useMemo(() => {
  const resolved: T[] = [];
  for (const id of orderedIds) {
   const found = itemById.get(id);
   if (found !== undefined) {
    resolved.push(found);
   }
  }
  return resolved;
 }, [itemById, orderedIds]);

 const safeIndex = sessionItems.length === 0 ? 0 : Math.min(currentIndex, sessionItems.length - 1);
 const currentItem = sessionItems[safeIndex];

 const stats = useMemo(() => {
  let answeredCount = 0;
  let correctCount = 0;
  const retryIds: string[] = [];
  for (const item of sessionItems) {
   const outcome = outcomes[item.id];
   if (outcome !== undefined) {
    answeredCount += 1;
    if (outcome === SessionItemOutcomeSchema.enum.correct) {
     correctCount += 1;
    } else {
     retryIds.push(item.id);
    }
   }
  }
  return {
   total: sessionItems.length,
   answeredCount,
   correctCount,
   retryIds,
  };
 }, [outcomes, sessionItems]);

 const start = useCallback((sourceItems: readonly T[]) => {
  if (sourceItems.length === 0) {
   return;
  }
  setOrderedIds(sourceItems.map((item) => item.id));
  setCurrentIndex(0);
  setOutcomes({});
  setIsCompleted(false);
  setIsActive(true);
 }, []);

 const exit = useCallback(() => {
  setIsActive(false);
  setIsCompleted(false);
 }, []);

 const markOutcome = useCallback((id: string, outcome: SessionItemOutcome) => {
  setOutcomes((prev) => ({ ...prev, [id]: outcome }));
 }, []);

 const next = useCallback(() => {
  if (safeIndex + 1 >= sessionItems.length) {
   setIsCompleted(true);
   return;
  }
  setCurrentIndex(safeIndex + 1);
 }, [safeIndex, sessionItems.length]);

 const prev = useCallback(() => {
  if (safeIndex > 0) {
   setCurrentIndex(safeIndex - 1);
  }
 }, [safeIndex]);

 const shuffle = useCallback(() => {
  setOrderedIds((prevIds) => shuffleArray(prevIds));
  setCurrentIndex(0);
  setIsCompleted(false);
 }, []);

 const restart = useCallback(() => {
  setCurrentIndex(0);
  setOutcomes({});
  setIsCompleted(false);
 }, []);

 const retryNeedsReview = useCallback(() => {
  if (stats.retryIds.length === 0) {
   return;
  }
  setOrderedIds(stats.retryIds);
  setCurrentIndex(0);
  setOutcomes({});
  setIsCompleted(false);
 }, [stats.retryIds]);

 return {
  isActive,
  isCompleted,
  currentIndex: safeIndex,
  currentItem,
  sessionItems,
  stats,
  outcomes,
  start,
  exit,
  markOutcome,
  next,
  prev,
  shuffle,
  restart,
  retryNeedsReview,
 };
}
