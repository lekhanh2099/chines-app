import { describe, expect, it } from "vitest";
import { textbookLessonToReviewLesson } from "@/features/hanzihome/components/business-chinese/business-chinese-study-utils";
import { getTextbookLesson } from "@/features/hanzihome/static-json/business-chinese-static-content";
import {
 type AttemptResult,
 initialPipDictationMode,
 isPipDictationOtherDeckWord,
 nextPipDictationSpeechRate,
 pipDictationMissedChars,
 pipDictationRequeuePosition,
 pipDictationSummaryStats,
 shiftPipDictationAttempts,
 shuffledPipDictationIndices,
} from "./pip-dictation-utils";
import { buildDictationDiff } from "@/features/hanzihome/practice/dictation-comparison";

function result(score: number, responseMs: number): AttemptResult {
 return { score, responseMs, diff: [] };
}

describe("pip dictation helpers", () => {
 it("prefers the explicit initial mode", () => {
  expect(initialPipDictationMode("vi-to-zh")).toBe("vi-to-zh");
  expect(initialPipDictationMode("zh-to-zh")).toBe("zh-to-zh");
  expect(initialPipDictationMode("meaning-to-zh")).toBe("meaning-to-zh");
 });

 it("cycles speech rate 1.0 → 1.2 → 0.8 → 1.0", () => {
  expect(nextPipDictationSpeechRate(1.0)).toBe(1.2);
  expect(nextPipDictationSpeechRate(1.2)).toBe(0.8);
  expect(nextPipDictationSpeechRate(0.8)).toBe(1.0);
 });

 it("returns a permutation of every index", () => {
  const order = shuffledPipDictationIndices(6, () => 0);
  expect([...order].sort((a, b) => a - b)).toEqual([0, 1, 2, 3, 4, 5]);
  expect(order).toEqual([1, 2, 3, 4, 5, 0]);
  expect(shuffledPipDictationIndices(0)).toEqual([]);
 });

 it("summarises accuracy, typing speed and remaining mistakes", () => {
  const lesson = getTextbookLesson("nhip-cau", 5);
  if (lesson === null) throw new Error("fixture lesson missing");
  const items = textbookLessonToReviewLesson(lesson).vocab.slice(0, 3);
  const [first, second, third] = items;
  if (!first || !second || !third) throw new Error("fixture vocab missing");

  expect(pipDictationSummaryStats(items, new Map())).toEqual({
   accuracy: 100,
   avgCpm: 0,
   perfectCount: 0,
   wordCount: 3,
   mistakes: [],
  });

  const stats = pipDictationSummaryStats(
   items,
   new Map([
    [0, result(100, 1000)],
    [1, result(50, 0)],
   ]),
  );
  expect(stats.accuracy).toBe(75);
  expect(stats.avgCpm).toBe(first.hanzi.length * 60);
  expect(stats.mistakes).toEqual([second, third]);
  expect(stats.perfectCount).toBe(0);
 });

 it("counts a word queued again once, graded by its first answer", () => {
  const lesson = getTextbookLesson("nhip-cau", 5);
  if (lesson === null) throw new Error("fixture lesson missing");
  const [first, second] = textbookLessonToReviewLesson(lesson).vocab;
  if (!first || !second) throw new Error("fixture vocab missing");

  const stats = pipDictationSummaryStats(
   [first, second, first],
   new Map([
    [0, result(0, 0)],
    [1, result(100, 0)],
    [2, result(100, 0)],
   ]),
  );
  expect(stats.wordCount).toBe(2);
  expect(stats.accuracy).toBe(50);
  expect(stats.mistakes).toEqual([first]);
  expect(stats.perfectCount).toBe(1);
 });

 it("lists the expected characters an answer got wrong", () => {
  expect(pipDictationMissedChars(buildDictationDiff("存款", "存歀"))).toBe("款");
  expect(pipDictationMissedChars(buildDictationDiff("护照", "护"))).toBe("照");
  expect(pipDictationMissedChars(buildDictationDiff("护照", "护照了"))).toBe("");
  expect(pipDictationMissedChars(buildDictationDiff("护照", "护照"))).toBe("");
 });

 it("recognises an answer that is another word of the deck", () => {
  const deck = new Set(["存款", "取款"]);
  expect(isPipDictationOtherDeckWord(" 取款 ", "存款", deck)).toBe(true);
  expect(isPipDictationOtherDeckWord("存款", "存款", deck)).toBe(false);
  expect(isPipDictationOtherDeckWord("存歀", "存款", deck)).toBe(false);
 });

 it("queues a wrong word four cards later and shifts later attempts", () => {
  expect(pipDictationRequeuePosition(2, 10)).toBe(6);
  expect(pipDictationRequeuePosition(8, 10)).toBe(10);
  const shifted = shiftPipDictationAttempts(
   new Map([
    [1, result(100, 0)],
    [6, result(50, 0)],
   ]),
   6,
  );
  expect(Array.from(shifted.keys())).toEqual([1, 7]);
 });
});
