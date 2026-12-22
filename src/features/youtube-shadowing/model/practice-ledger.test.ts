import { describe, expect, it } from "vitest";

import {
 applyPracticeRating,
 emptyPracticeLedger,
 findPracticeSession,
 mergePracticeLedgers,
 practiceLedgerSchema,
 type PracticeLedger,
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

describe("mergePracticeLedgers", () => {
 function rate(
  ledger: PracticeLedger,
  sentenceIndex: number,
  rating: "again" | "ok" | "good",
  minute: number,
  overrides: Partial<typeof base> = {},
 ) {
  const ratedAt = new Date(Date.UTC(2026, 11, 7, 3, minute)).toISOString();
  return applyPracticeRating(ledger, { ...base, ratedAt, sentenceIndex, rating, ...overrides });
 }

 const common = rate(rate(emptyPracticeLedger, 0, "again", 0), 1, "ok", 1);

 it("keeps the videos, sentences and days of both devices, in either order", () => {
  const phone = rate(common, 2, "good", 10);
  const laptop = rate(rate(common, 3, "ok", 5), 0, "good", 6, {
   videoId: "bbbbbbbbbbb",
   dateKey: "2026-12-08",
  });

  const merged = mergePracticeLedgers(phone, laptop, common);

  expect(mergePracticeLedgers(laptop, phone, common)).toEqual(merged);
  expect(merged.sessions.map((session) => session.videoId)).toEqual(["aaaaaaaaaaa", "bbbbbbbbbbb"]);
  expect(findPracticeSession(merged, "aaaaaaaaaaa")?.ratings).toEqual({
   "0": "again",
   "1": "ok",
   "2": "good",
   "3": "ok",
  });
  expect(merged.practiceDates).toEqual(["2026-12-08", "2026-12-07"]);
  expect(practiceLedgerSchema.safeParse(merged).success).toBe(true);
  // Merging again, with either copy or with itself, changes nothing.
  for (const copy of [phone, laptop, merged]) {
   expect(mergePracticeLedgers(merged, copy, common)).toEqual(merged);
  }
 });

 it("keeps a sentence rated again on one device although the other practised later", () => {
  const phone = rate(common, 0, "good", 5);
  const laptop = rate(common, 7, "ok", 30);

  const merged = mergePracticeLedgers(laptop, phone, common);

  expect(findPracticeSession(merged, "aaaaaaaaaaa")?.ratings).toEqual({
   "0": "good",
   "1": "ok",
   "7": "ok",
  });
  // Without a common version the later session decides.
  const guessed = mergePracticeLedgers(laptop, phone, emptyPracticeLedger);
  expect(findPracticeSession(guessed, "aaaaaaaaaaa")?.ratings["0"]).toBe("again");
 });

 it("lets the later device decide a sentence both have rated again", () => {
  const phone = rate(common, 0, "ok", 5);
  const laptop = rate(common, 0, "good", 6);
  for (const merged of [
   mergePracticeLedgers(phone, laptop, common),
   mergePracticeLedgers(laptop, phone, common),
  ]) {
   expect(findPracticeSession(merged, "aaaaaaaaaaa")?.ratings["0"]).toBe("good");
  }
 });

 it("keeps the ratings of the new script when one device replaced it", () => {
  const replaced = rate(common, 0, "good", 5, { sentenceCount: 10 });
  const continued = rate(common, 2, "ok", 30);

  const merged = mergePracticeLedgers(continued, replaced, common);

  expect(findPracticeSession(merged, "aaaaaaaaaaa")).toEqual(replaced.sessions[0]);
  expect(mergePracticeLedgers(replaced, continued, common)).toEqual(merged);
 });

 it("orders a rating after the one it replaces when the clock is behind", () => {
  const ahead = rate(common, 0, "ok", 50);
  const behind = rate(ahead, 0, "good", 2);

  expect(behind.sessions[0]?.updatedAt).toBe("2026-12-07T03:50:00.001Z");
  const merged = mergePracticeLedgers(behind, ahead, ahead);
  expect(findPracticeSession(merged, "aaaaaaaaaaa")?.ratings["0"]).toBe("good");
 });

 it("stays within the limits of the stored format", () => {
  const fill = (prefix: string, minute: number) => {
   let ledger = emptyPracticeLedger;
   for (let index = 0; index < 60; index += 1) {
    const day = new Date(Date.UTC(2020, 0, index + minute * 300)).toISOString().slice(0, 10);
    ledger = rate(ledger, 0, "ok", minute + index * 2, {
     videoId: `${prefix}${String(index).padStart(10, "0")}`,
     dateKey: day,
    });
   }
   return ledger;
  };
  const merged = mergePracticeLedgers(fill("a", 0), fill("b", 1), emptyPracticeLedger);

  expect(practiceLedgerSchema.safeParse(merged).success).toBe(true);
  expect(merged.sessions).toHaveLength(60);
  // The latest thirty of each device remain, latest first.
  expect(merged.sessions[0]?.videoId).toBe("b0000000059");
  expect(merged.sessions.at(-1)?.videoId).toBe("a0000000030");
 });
});
