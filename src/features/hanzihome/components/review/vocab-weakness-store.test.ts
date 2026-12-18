import { describe, expect, it } from "vitest";
import {
 countVocabWeakness,
 isHardVocabEntry,
 isSlowVocabAnswer,
 isWeakVocabEntry,
 nextVocabWeaknessEntry,
 orderVocabByWeakness,
 readVocabWeaknessSnapshot,
 recordVocabAttempt,
 vocabWeaknessEntry,
 type VocabAttemptRecord,
 type VocabWeaknessMap,
} from "./vocab-weakness-store";

const empty = vocabWeaknessEntry({}, "存款");

function attempt(overrides: Partial<VocabAttemptRecord> = {}): VocabAttemptRecord {
 return {
  hanzi: "存款",
  score: 100,
  responseMs: 2000,
  usedHint: false,
  missedChars: "",
  confusedWithOtherWord: false,
  ...overrides,
 };
}

describe("vocab weakness grading", () => {
 it("makes a word weak after one wrong answer and keeps the missed characters", () => {
  const entry = nextVocabWeaknessEntry(empty, attempt({ score: 50, missedChars: "款" }), 10);
  expect(entry).toMatchObject({
   score: 2,
   wrong: 1,
   seen: 1,
   missedChars: "款",
   updatedAt: 10,
  });
  expect(isWeakVocabEntry(entry)).toBe(true);
 });

 it("adds penalties for hints, slow answers and writing another deck word", () => {
  const slowMs = 4000 + 1500 * 2 + 1;
  expect(isSlowVocabAnswer("存款", slowMs)).toBe(true);
  expect(isSlowVocabAnswer("存款", slowMs - 1)).toBe(false);
  const entry = nextVocabWeaknessEntry(
   empty,
   attempt({
    score: 0,
    usedHint: true,
    responseMs: slowMs,
    confusedWithOtherWord: true,
   }),
   1,
  );
  expect(entry).toMatchObject({
   score: 5,
   wrong: 1,
   slow: 1,
   hints: 1,
   confused: 1,
  });
 });

 it("recovers one point per clean answer and keeps the last missed characters", () => {
  const weak = nextVocabWeaknessEntry(empty, attempt({ score: 50, missedChars: "款" }), 1);
  const better = nextVocabWeaknessEntry(weak, attempt(), 2);
  expect(better).toMatchObject({
   score: 1,
   wrong: 1,
   seen: 2,
   missedChars: "款",
  });
  expect(isWeakVocabEntry(better)).toBe(false);
  expect(nextVocabWeaknessEntry(better, attempt(), 3).score).toBe(0);
  expect(nextVocabWeaknessEntry(empty, attempt(), 3).score).toBe(0);
 });

 it("does not count a hinted right answer as clean", () => {
  expect(nextVocabWeaknessEntry(empty, attempt({ usedHint: true }), 1)).toMatchObject({
   score: 1,
   wrong: 0,
   hints: 1,
  });
 });

 it("marks a word hard after four wrong answers while still weak", () => {
  let entry = empty;
  for (let i = 0; i < 3; i += 1) entry = nextVocabWeaknessEntry(entry, attempt({ score: 0 }), i);
  expect(isHardVocabEntry(entry)).toBe(false);
  entry = nextVocabWeaknessEntry(entry, attempt({ score: 0 }), 4);
  expect(isHardVocabEntry(entry)).toBe(true);
 });

 it("orders weak words first, weakest first, others in their original order", () => {
  const map: VocabWeaknessMap = {
   B: { ...empty, score: 2 },
   C: { ...empty, score: 1 },
   D: { ...empty, score: 6 },
  };
  const items = ["A", "B", "C", "D", "E"].map((hanzi) => ({ hanzi }));
  expect(orderVocabByWeakness(items, map).map((item) => item.hanzi)).toEqual([
   "D",
   "B",
   "A",
   "C",
   "E",
  ]);
  expect(orderVocabByWeakness(items, {})).toEqual(items);
 });

 it("counts weak and hard words once per distinct Hanzi", () => {
  const map: VocabWeaknessMap = {
   A: { ...empty, score: 3, wrong: 5 },
   B: { ...empty, score: 2, wrong: 1 },
  };
  expect(
   countVocabWeakness([{ hanzi: "A" }, { hanzi: "A" }, { hanzi: "B" }, { hanzi: "C" }], map),
  ).toEqual({
   weak: 2,
   hard: 1,
  });
 });

 it("records attempts into the shared store", () => {
  recordVocabAttempt(attempt({ hanzi: "汇款", score: 0, missedChars: "汇" }), 5);
  recordVocabAttempt(attempt({ hanzi: "汇款", score: 50, missedChars: "款" }), 6);
  recordVocabAttempt(attempt({ hanzi: "" }), 7);
  const snapshot = readVocabWeaknessSnapshot();
  expect(snapshot["汇款"]).toMatchObject({
   score: 4,
   wrong: 2,
   seen: 2,
   missedChars: "款",
   updatedAt: 6,
  });
  expect(snapshot[""]).toBeUndefined();
 });
});
