"use client";

/**
 * Silent per-word grading for word dictation. Every checked answer is recorded here: wrong
 * characters, slow answers, hints and answers that wrote another word of the deck. Nothing asks the
 * learner to grade a card; weak words simply come back sooner. Stored in this browser per account;
 * `personal-learning/sync` merges a signed-in learner's gradings across devices.
 */
import { createStore, useStore } from "@tanstack/react-store";
import { useEffect } from "react";
import { z } from "zod";

import { useOptionalClientSession } from "@/components/providers/QueryProvider";
import { decodeJson } from "@/lib/schema/storage";

/** Guests use this key as it is; an account's key ends with its id. */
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
export const vocabWeaknessMapSchema = z.record(z.string(), vocabWeaknessEntrySchema);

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

export function vocabWeaknessStorageKey(userId: string) {
 return userId ? `${STORAGE_KEY}:${userId}` : STORAGE_KEY;
}

function readStoredText(storageKey: string) {
 try {
  return window.localStorage.getItem(storageKey) ?? "";
 } catch {
  return "";
 }
}

function decodeWeakness(text: string): VocabWeaknessMap {
 return decodeJson(text, vocabWeaknessMapSchema) ?? {};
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
  // Always later than the grading it builds on, whatever the clock of either device says.
  updatedAt: Math.max(now, previous.updatedAt + 1),
 };
}

function answerCounts(entry: VocabWeaknessEntry) {
 return [entry.seen, entry.wrong, entry.slow, entry.hints, entry.confused];
}

function isLaterEntry(left: VocabWeaknessEntry, right: VocabWeaknessEntry) {
 const leftValues = [left.updatedAt, ...answerCounts(left), left.score];
 const rightValues = [right.updatedAt, ...answerCounts(right), right.score];
 const index = leftValues.findIndex((value, position) => value !== rightValues[position]);
 return index < 0
  ? left.missedChars > right.missedChars
  : (leftValues[index] ?? 0) > (rightValues[index] ?? 0);
}

/**
 * One word graded on two devices. Answers only ever add to the counts, so a later grading with a
 * lower count did not know the other device's answers: the larger counts and the weaker score stay.
 */
function mergeEntries(left: VocabWeaknessEntry, right: VocabWeaknessEntry): VocabWeaknessEntry {
 const [later, earlier] = isLaterEntry(left, right) ? [left, right] : [right, left];
 const laterCounts = answerCounts(later);
 const buildsOnEarlier = answerCounts(earlier).every(
  (count, index) => count <= (laterCounts[index] ?? 0),
 );
 return {
  score: buildsOnEarlier ? later.score : Math.max(later.score, earlier.score),
  wrong: Math.max(later.wrong, earlier.wrong),
  slow: Math.max(later.slow, earlier.slow),
  hints: Math.max(later.hints, earlier.hints),
  confused: Math.max(later.confused, earlier.confused),
  seen: Math.max(later.seen, earlier.seen),
  missedChars: later.missedChars || earlier.missedChars,
  updatedAt: later.updatedAt,
 };
}

/** Joins two gradings; every word of either is kept and their order does not matter. */
export function mergeVocabWeakness(
 left: VocabWeaknessMap,
 right: VocabWeaknessMap,
): VocabWeaknessMap {
 const merged = { ...left };
 for (const [hanzi, entry] of Object.entries(right)) {
  const other = left[hanzi];
  merged[hanzi] = other ? mergeEntries(other, entry) : entry;
 }
 return merged;
}

/** Tells gradings apart without comparing them word by word; the order of the words is ignored. */
export function vocabWeaknessStamp(map: VocabWeaknessMap) {
 const entries = Object.values(map);
 const total = (value: (entry: VocabWeaknessEntry) => number) =>
  entries.reduce((sum, entry) => sum + value(entry), 0);
 return [
  entries.length,
  total((entry) => entry.seen),
  total((entry) => entry.wrong),
  total((entry) => entry.slow),
  total((entry) => entry.hints),
  total((entry) => entry.confused),
  total((entry) => entry.score),
  total((entry) => entry.missedChars.length),
  // The last digits differ between answers, and their sum stays an exact integer.
  total((entry) => entry.updatedAt % 1_000_000),
 ].join(":");
}

export function isWeakVocabEntry(entry: VocabWeaknessEntry) {
 return entry.score >= WEAK_SCORE;
}

export function isHardVocabEntry(entry: VocabWeaknessEntry) {
 return isWeakVocabEntry(entry) && entry.wrong >= HARD_WRONG_COUNT;
}

export const vocabWeaknessStore = createStore<VocabWeaknessMap>({});

/** Storage key of the grading in the store, and its text as this tab last read or wrote it. */
let openKey = "";
let latestText = "";

/** Throws when the browser refuses to store it. */
function storeWeakness(storageKey: string, map: VocabWeaknessMap) {
 const text = JSON.stringify(map);
 window.localStorage.setItem(storageKey, text);
 if (storageKey === openKey) latestText = text;
}

/** Shows the grading stored under `storageKey`; safe to call from every consumer. */
export function openVocabWeakness(storageKey: string) {
 if (typeof window === "undefined" || !storageKey || storageKey === openKey) return;
 // Answers given before the session was known belong to it; another account's grading does not.
 const unsaved = openKey ? {} : vocabWeaknessStore.state;
 openKey = storageKey;
 latestText = readStoredText(storageKey);
 // Guests and accounts used to share one key: the first account opened here takes it over.
 const sharedText = storageKey === STORAGE_KEY ? "" : readStoredText(STORAGE_KEY);
 const map = [sharedText, latestText].map(decodeWeakness).reduce(mergeVocabWeakness, unsaved);
 vocabWeaknessStore.setState(() => map);
 if (!sharedText && Object.keys(unsaved).length === 0) return;
 try {
  storeWeakness(storageKey, map);
  if (sharedText) window.localStorage.removeItem(STORAGE_KEY);
 } catch {
  // Storage full or blocked: the shared grading stays where it is for the next visit.
 }
}

/** The grading in the store, with the answers another tab has saved in the meantime. */
function currentWeakness() {
 const text = openKey ? readStoredText(openKey) : latestText;
 if (text !== latestText) {
  latestText = text;
  vocabWeaknessStore.setState((current) => mergeVocabWeakness(current, decodeWeakness(text)));
 }
 return vocabWeaknessStore.state;
}

export function recordVocabAttempt(attempt: VocabAttemptRecord, now = Date.now()) {
 if (!attempt.hanzi) return;
 const current = currentWeakness();
 const next = {
  ...current,
  [attempt.hanzi]: nextVocabWeaknessEntry(current[attempt.hanzi] ?? emptyEntry, attempt, now),
 };
 vocabWeaknessStore.setState(() => next);
 if (!openKey) return;
 try {
  storeWeakness(openKey, next);
 } catch {
  // Storage full or blocked: grading stays in memory for this visit.
 }
}

/** One account's grading, also when the store shows another one by now. */
export function readVocabWeakness(storageKey: string): VocabWeaknessMap {
 return storageKey === openKey ? currentWeakness() : decodeWeakness(readStoredText(storageKey));
}

/** Joins another device's grading into one account's. Throws when it cannot be stored. */
export function addVocabWeakness(storageKey: string, map: VocabWeaknessMap) {
 const current = readVocabWeakness(storageKey);
 const merged = mergeVocabWeakness(current, map);
 if (vocabWeaknessStamp(merged) === vocabWeaknessStamp(current)) return;
 storeWeakness(storageKey, merged);
 if (storageKey === openKey) vocabWeaknessStore.setState(() => merged);
}

/**
 * The grading as it stands now, for a session that fixes its order at start. `storageKey` opens
 * that grading first.
 */
export function readVocabWeaknessSnapshot(storageKey = ""): VocabWeaknessMap {
 openVocabWeakness(storageKey);
 return currentWeakness();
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

/** Storage key of the current learner's grading; "" until the session is known. */
export function useVocabWeaknessKey() {
 const session = useOptionalClientSession();
 if (session && !session.isResolved) return "";
 return vocabWeaknessStorageKey(session?.userId ?? "");
}

/** The current learner's grading, read from storage on first use. */
export function useVocabWeaknessMap(): VocabWeaknessMap {
 const storageKey = useVocabWeaknessKey();
 // After mount, so server HTML and the first client render agree on an empty map.
 useEffect(() => openVocabWeakness(storageKey), [storageKey]);
 return useStore(vocabWeaknessStore, (state) => state);
}
