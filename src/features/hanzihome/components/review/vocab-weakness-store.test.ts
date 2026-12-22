import { afterEach, describe, expect, it, vi } from "vitest";
import {
 countVocabWeakness,
 isHardVocabEntry,
 isSlowVocabAnswer,
 isWeakVocabEntry,
 mergeVocabWeakness,
 nextVocabWeaknessEntry,
 orderVocabByWeakness,
 readVocabWeaknessSnapshot,
 recordVocabAttempt,
 vocabWeaknessEntry,
 vocabWeaknessStamp,
 vocabWeaknessStorageKey,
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

const wrong = { score: 0, missedChars: "款" };

/** The grading after the given answers of 存款, on top of `map`. */
function answer(map: VocabWeaknessMap, at: number, ...answers: Partial<VocabAttemptRecord>[]) {
 return answers.reduce<VocabWeaknessMap>(
  (current, overrides, index) => ({
   ...current,
   存款: nextVocabWeaknessEntry(
    vocabWeaknessEntry(current, "存款"),
    attempt(overrides),
    at + index,
   ),
  }),
  map,
 );
}

/** Joins two devices' gradings and checks what every merge has to guarantee. */
function mergeBothWays(left: VocabWeaknessMap, right: VocabWeaknessMap) {
 const merged = mergeVocabWeakness(left, right);
 expect(mergeVocabWeakness(right, left)).toEqual(merged);
 for (const copy of [left, right, merged]) {
  expect(mergeVocabWeakness(merged, copy)).toEqual(merged);
  expect(vocabWeaknessStamp(merged) === vocabWeaknessStamp(copy)).toBe(
   JSON.stringify(Object.entries(merged).toSorted()) ===
    JSON.stringify(Object.entries(copy).toSorted()),
  );
 }
 return merged;
}

describe("vocab weakness of several devices", () => {
 it("keeps the words of both", () => {
  const phone = answer({}, 10, wrong);
  const laptop = { 汇款: { ...empty, score: 2, wrong: 1, seen: 1, updatedAt: 5 } };
  expect(mergeBothWays(phone, laptop)).toEqual({ ...laptop, ...phone });
 });

 it("takes the later grading of a word when it builds on the other", () => {
  const phone = answer({}, 10, wrong);
  const laptop = answer(phone, 20, {});
  expect(mergeBothWays(phone, laptop)).toEqual(laptop);
 });

 it("keeps a word weak when only the other device saw the wrong answers", () => {
  const phone = answer({}, 10, wrong, wrong, wrong, wrong);
  const laptop = answer({}, 1000, { usedHint: true }, {});
  const merged = mergeBothWays(phone, laptop)["存款"] ?? empty;
  expect(merged).toEqual({
   score: 8,
   wrong: 4,
   slow: 0,
   hints: 1,
   confused: 0,
   seen: 4,
   missedChars: "款",
   updatedAt: 1001,
  });
  expect(isHardVocabEntry(merged)).toBe(true);
 });

 it("grades after a copy from a device whose clock is ahead", () => {
  const ahead = answer({}, 5000, wrong);
  const later = answer(ahead, 10, {});
  expect(later["存款"]).toMatchObject({ seen: 2, updatedAt: 5001 });
  expect(mergeBothWays(ahead, later)).toEqual(later);
 });
});

describe("vocab weakness storage", () => {
 const guestKey = vocabWeaknessStorageKey("");
 const ownKey = vocabWeaknessStorageKey("user-1");
 const otherKey = vocabWeaknessStorageKey("user-2");

 /** A browser whose storage outlives the pages opened in it. */
 function openBrowser() {
  const stored = new Map<string, string>();
  const setItem = vi.fn((key: string, value: string) => void stored.set(key, value));
  vi.stubGlobal("window", {
   localStorage: {
    getItem: (key: string) => stored.get(key) ?? null,
    setItem,
    removeItem: (key: string) => void stored.delete(key),
   },
  });
  return {
   setItem,
   wordsIn: (key: string) => Object.keys(JSON.parse(stored.get(key) ?? "{}")).toSorted(),
   /** A new tab or page load: the module starts over, the storage stays. */
   openPage() {
    vi.resetModules();
    return import("./vocab-weakness-store");
   },
  };
 }

 afterEach(() => {
  vi.unstubAllGlobals();
 });

 it("keeps every account's grading to itself", async () => {
  const browser = openBrowser();
  const page = await browser.openPage();
  page.openVocabWeakness(ownKey);
  page.recordVocabAttempt(attempt(wrong));

  page.openVocabWeakness(guestKey);
  expect(page.readVocabWeaknessSnapshot()).toEqual({});
  page.openVocabWeakness(otherKey);
  expect(page.readVocabWeaknessSnapshot()).toEqual({});
  // A merge that comes in late still goes to the account it was fetched for.
  page.addVocabWeakness(ownKey, { 汇款: { ...empty, seen: 1, updatedAt: 1 } });
  expect(page.vocabWeaknessStore.state).toEqual({});
  expect(browser.wordsIn(otherKey)).toEqual([]);
  expect(browser.wordsIn(ownKey)).toEqual(["存款", "汇款"]);
 });

 it("hands the grading that guests and accounts used to share to the first account", async () => {
  const browser = openBrowser();
  const guestPage = await browser.openPage();
  guestPage.openVocabWeakness(guestKey);
  guestPage.recordVocabAttempt(attempt(wrong));
  expect(browser.wordsIn(guestKey)).toEqual(["存款"]);

  const page = await browser.openPage();
  page.openVocabWeakness(ownKey);
  expect(Object.keys(page.readVocabWeaknessSnapshot())).toEqual(["存款"]);
  expect(browser.wordsIn(ownKey)).toEqual(["存款"]);
  expect(browser.wordsIn(guestKey)).toEqual([]);

  page.openVocabWeakness(otherKey);
  expect(page.readVocabWeaknessSnapshot()).toEqual({});
 });

 it("leaves the shared grading alone while the browser refuses to store its copy", async () => {
  const browser = openBrowser();
  const guestPage = await browser.openPage();
  guestPage.openVocabWeakness(guestKey);
  guestPage.recordVocabAttempt(attempt(wrong));

  const page = await browser.openPage();
  browser.setItem.mockImplementation(() => {
   throw new Error("QuotaExceededError");
  });
  page.openVocabWeakness(ownKey);
  expect(Object.keys(page.readVocabWeaknessSnapshot())).toEqual(["存款"]);
  expect(browser.wordsIn(guestKey)).toEqual(["存款"]);
  // Practising goes on in memory, but a merged copy that is not stored must not count as merged.
  page.recordVocabAttempt(attempt({ hanzi: "汇款" }));
  expect(Object.keys(page.readVocabWeaknessSnapshot())).toEqual(["存款", "汇款"]);
  expect(() =>
   page.addVocabWeakness(ownKey, { 取款: { ...empty, seen: 1, updatedAt: 1 } }),
  ).toThrow();
 });

 it("keeps the answers of two tabs", async () => {
  const browser = openBrowser();
  const first = await browser.openPage();
  first.openVocabWeakness(ownKey);
  const second = await browser.openPage();
  second.openVocabWeakness(ownKey);

  first.recordVocabAttempt(attempt(wrong));
  second.recordVocabAttempt(attempt({ hanzi: "汇款" }));

  expect(browser.wordsIn(ownKey)).toEqual(["存款", "汇款"]);
  expect(Object.keys(first.readVocabWeaknessSnapshot()).toSorted()).toEqual(["存款", "汇款"]);
 });

 it("keeps answers given before the account is known", async () => {
  const browser = openBrowser();
  const page = await browser.openPage();
  page.openVocabWeakness("");
  page.recordVocabAttempt(attempt(wrong));
  page.openVocabWeakness(ownKey);
  expect(browser.wordsIn(ownKey)).toEqual(["存款"]);
 });
});
