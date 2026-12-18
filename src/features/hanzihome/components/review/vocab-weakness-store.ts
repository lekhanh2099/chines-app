"use client";

/**
 * Silent per-word grading for word dictation. Every checked answer is recorded here: wrong
 * characters, slow answers, hints and answers that wrote another word of the deck. Nothing asks the
 * learner to grade a card; weak words simply come back sooner. Stored on this device only.
 */
import { createStore, useStore } from "@tanstack/react-store";
import { useEffect } from "react";
import { z } from "zod";

const STORAGE_KEY = "hanzihome:vocab-weakness:v1";
/** A word counts as weak from this score; one wrong answer alone is enough. */
const WEAK_SCORE = 2;
/** A word with this many wrong answers that is still weak counts as hard. */
const HARD_WRONG_COUNT = 4;

const vocabWeaknessEntrySchema = z.object({
 score: z.number().nonnegative(),
 wrong: z.number().int().nonnegative(),
 slow: z.number().int().nonnegative(),
 hints: z.number().int().nonnegative(),
 confused: z.number().int().nonnegative(),
 seen: z.number().int().nonnegative(),
 /** Characters missed in the latest wrong answer, in word order. */
 missedChars: z.string(),
 updatedAt: z.number().nonnegative(),
});
const vocabWeaknessMapSchema = z.record(z.string(), vocabWeaknessEntrySchema);

export type VocabWeaknessEntry = z.infer<typeof vocabWeaknessEntrySchema>;
export type VocabWeaknessMap = z.infer<typeof vocabWeaknessMapSchema>;

export type VocabAttemptRecord = {
 readonly hanzi: string;
 /** 0-100, as calculateChineseAccuracy reports it. */
 readonly score: number;
 readonly responseMs: number;
 readonly usedHint: boolean;
 /** Characters of `hanzi` the answer got wrong; "" when it was right. */
 readonly missedChars: string;
 /** True when the answer was exactly another word of the same deck. */
 readonly confusedWithOtherWord: boolean;
};

function readStoredWeakness(): VocabWeaknessMap {
 if (typeof window === "undefined") return {};
 try {
  const raw = window.localStorage.getItem(STORAGE_KEY);
  if (!raw) return {};
  const parsed = vocabWeaknessMapSchema.safeParse(JSON.parse(raw));
  return parsed.success ? parsed.data : {};
 } catch {
  return {};
 }
}

function writeStoredWeakness(map: VocabWeaknessMap) {
 if (typeof window === "undefined") return;
 try {
  window.localStorage.setItem(STORAGE_KEY, JSON.stringify(map));
 } catch {
  // Storage full or blocked: grading stays in memory for this visit.
 }
}

/** Slow means well past the time a learner who knows the word needs to type it. */
export function isSlowVocabAnswer(hanzi: string, responseMs: number) {
 return responseMs > 4000 + 1500 * Array.from(hanzi).length;
}

const emptyEntry: VocabWeaknessEntry = {
 score: 0,
 wrong: 0,
 slow: 0,
 hints: 0,
 confused: 0,
 seen: 0,
 missedChars: "",
 updatedAt: 0,
};

/** The entry after one more checked answer. Pure, for tests. */
export function nextVocabWeaknessEntry(
 previous: VocabWeaknessEntry,
 attempt: VocabAttemptRecord,
 now: number,
): VocabWeaknessEntry {
 const isWrong = attempt.score < 100;
 const isSlow = isSlowVocabAnswer(attempt.hanzi, attempt.responseMs);
 const isClean = !isWrong && !isSlow && !attempt.usedHint;
 const penalty =
  (isWrong ? 2 : 0) +
  (attempt.confusedWithOtherWord ? 1.5 : 0) +
  (attempt.usedHint ? 1 : 0) +
  (isSlow ? 0.5 : 0);
 return {
  score: isClean ? Math.max(0, previous.score - 1) : previous.score + penalty,
  wrong: previous.wrong + (isWrong ? 1 : 0),
  slow: previous.slow + (isSlow ? 1 : 0),
  hints: previous.hints + (attempt.usedHint ? 1 : 0),
  confused: previous.confused + (attempt.confusedWithOtherWord ? 1 : 0),
  seen: previous.seen + 1,
  missedChars: isWrong ? attempt.missedChars : previous.missedChars,
  updatedAt: now,
 };
}

export function isWeakVocabEntry(entry: VocabWeaknessEntry) {
 return entry.score >= WEAK_SCORE;
}

export function isHardVocabEntry(entry: VocabWeaknessEntry) {
 return isWeakVocabEntry(entry) && entry.wrong >= HARD_WRONG_COUNT;
}

export const vocabWeaknessStore = createStore<VocabWeaknessMap>({});

let hydrated = false;
/** Loads the stored grading once on the client; safe to call from every consumer. */
export function hydrateVocabWeakness() {
 if (hydrated || typeof window === "undefined") return;
 hydrated = true;
 const stored = readStoredWeakness();
 vocabWeaknessStore.setState((current) => ({ ...stored, ...current }));
}

export function recordVocabAttempt(attempt: VocabAttemptRecord, now = Date.now()) {
 if (!attempt.hanzi) return;
 hydrateVocabWeakness();
 vocabWeaknessStore.setState((current) => {
  const next = {
   ...current,
   [attempt.hanzi]: nextVocabWeaknessEntry(current[attempt.hanzi] ?? emptyEntry, attempt, now),
  };
  writeStoredWeakness(next);
  return next;
 });
}

/** The grading as it stands now, hydrated from storage; for a session that fixes its order at start. */
export function readVocabWeaknessSnapshot(): VocabWeaknessMap {
 hydrateVocabWeakness();
 return vocabWeaknessStore.state;
}

export function vocabWeaknessEntry(map: VocabWeaknessMap, hanzi: string): VocabWeaknessEntry {
 return map[hanzi] ?? emptyEntry;
}

/** Weak words first (weakest first), every other word after them in its original order. */
export function orderVocabByWeakness<T extends { readonly hanzi: string }>(
 items: readonly T[],
 map: VocabWeaknessMap,
): T[] {
 return items
  .map((item, index) => ({
   item,
   index,
   score: vocabWeaknessEntry(map, item.hanzi).score,
  }))
  .sort((a, b) => {
   const aWeak = a.score >= WEAK_SCORE;
   const bWeak = b.score >= WEAK_SCORE;
   if (aWeak !== bWeak) return aWeak ? -1 : 1;
   if (aWeak && a.score !== b.score) return b.score - a.score;
   return a.index - b.index;
  })
  .map((entry) => entry.item);
}

export type VocabWeaknessCounts = {
 readonly weak: number;
 readonly hard: number;
};

export function countVocabWeakness(
 items: readonly { readonly hanzi: string }[],
 map: VocabWeaknessMap,
): VocabWeaknessCounts {
 let weak = 0;
 let hard = 0;
 for (const hanzi of new Set(items.map((item) => item.hanzi))) {
  const entry = vocabWeaknessEntry(map, hanzi);
  if (isWeakVocabEntry(entry)) weak += 1;
  if (isHardVocabEntry(entry)) hard += 1;
 }
 return { weak, hard };
}

/** The grading map, hydrated from storage on first use. */
export function useVocabWeaknessMap(): VocabWeaknessMap {
 // After mount, so server HTML and the first client render agree on an empty map.
 useEffect(hydrateVocabWeakness, []);
 return useStore(vocabWeaknessStore, (state) => state);
}
