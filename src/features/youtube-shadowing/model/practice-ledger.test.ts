import { describe, expect, it } from "vitest";

import {
 applyPracticeRating,
 emptyPracticeLedger,
 findPracticeSession,
 practiceLedgerSchema,
} from "./practice-ledger";

const base = {
 videoId: "aaaaaaaaaaa",
 sentenceCount: 42,
 dateKey: "2026-12-07",
 ratedAt: "2026-12-07T03:00:00.000Z",
};

describe("applyPracticeRating", () => {
 it("creates a session and records the practice day", () => {
  const next = applyPracticeRating(emptyPracticeLedger, {
   ...base,
   sentenceIndex: 0,
   rating: "good",
  });

  expect(next.practiceDates).toEqual(["2026-12-07"]);
  expect(findPracticeSession(next, "aaaaaaaaaaa")?.ratings).toEqual({ "0": "good" });
  expect(practiceLedgerSchema.safeParse(next).success).toBe(true);
 });

 it("overwrites a sentence's rating and keeps one entry per day", () => {
  const first = applyPracticeRating(emptyPracticeLedger, {
   ...base,
   sentenceIndex: 3,
   rating: "again",
  });
  const second = applyPracticeRating(first, { ...base, sentenceIndex: 3, rating: "ok" });

  expect(findPracticeSession(second, "aaaaaaaaaaa")?.ratings).toEqual({ "3": "ok" });
  expect(second.practiceDates).toEqual(["2026-12-07"]);
 });

 it("moves the touched video to the front and sorts days newest first", () => {
  const first = applyPracticeRating(emptyPracticeLedger, {
   ...base,
   sentenceIndex: 0,
   rating: "good",
  });
  const second = applyPracticeRating(first, {
   ...base,
   videoId: "bbbbbbbbbbb",
   dateKey: "2026-12-08",
   sentenceIndex: 0,
   rating: "good",
  });
  const third = applyPracticeRating(second, {
   ...base,
   dateKey: "2026-12-06",
   sentenceIndex: 1,
   rating: "ok",
  });

  expect(third.sessions.map((session) => session.videoId)).toEqual(["aaaaaaaaaaa", "bbbbbbbbbbb"]);
  expect(third.practiceDates).toEqual(["2026-12-08", "2026-12-07", "2026-12-06"]);
 });

 it("starts over when the script's sentence count changed", () => {
  const first = applyPracticeRating(emptyPracticeLedger, {
   ...base,
   sentenceIndex: 0,
   rating: "good",
  });
  const second = applyPracticeRating(first, {
   ...base,
   sentenceCount: 10,
   sentenceIndex: 5,
   rating: "ok",
  });

  expect(findPracticeSession(second, "aaaaaaaaaaa")?.ratings).toEqual({ "5": "ok" });
 });

 it("ignores a position outside the supported range", () => {
  expect(
   applyPracticeRating(emptyPracticeLedger, { ...base, sentenceIndex: -1, rating: "good" }),
  ).toBe(emptyPracticeLedger);
 });
});
