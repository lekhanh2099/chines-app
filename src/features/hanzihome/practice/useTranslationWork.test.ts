import { beforeEach, describe, expect, it, vi } from "vitest";

const api = vi.hoisted(() => ({ savePracticeAttempt: vi.fn() }));
vi.mock("./practice-attempt-api", () => api);

import { previousAnswersStore } from "./saved-answers/previous-answers-store";
import { runHook } from "./saved-answers/run-hook.fixture";
import type { TranslationAnswers } from "./saved-answers/useTranslationAnswers";
import type { TranslationSegment } from "./translation-practice";
import { translationItemKey, useTranslationWork } from "./useTranslationWork";

const segment: TranslationSegment = {
 id: "segment-1",
 order: 1,
 sourceLabel: "Bài 1",
 zh: "你好",
 pinyin: "",
 vi: "Xin chào",
};
const key = translationItemKey(segment.id, "vi-zh");
const record = vi.fn();
const saved: TranslationAnswers = {
 status: "ready",
 waitingCount: 0,
 answers: new Map([
  [
   key,
   { answer: { answer: "你号" }, score: 0.5, created_at: "2026-12-27T03:00:00Z", attempt_count: 1 },
  ],
 ]),
 record,
};
type Step = (work: ReturnType<typeof useTranslationWork>) => void;
const write =
 (draft: string): Step =>
 (work) =>
  work.setDraft(key, draft);
const check: Step = (work) => work.check(segment, "vi-zh");
const hideEarlierAnswers = () => previousAnswersStore.actions.setShown(false);

const translate = (steps: readonly Step[], answers = saved) =>
 runHook(() => useTranslationWork(answers), steps);

describe("useTranslationWork", () => {
 beforeEach(() => {
  vi.clearAllMocks();
  api.savePracticeAttempt.mockResolvedValue({});
  previousAnswersStore.actions.setShown(true);
 });

 it("opens with the last saved translation and its score, the reference still hidden", () => {
  expect(translate([]).read(key)).toMatchObject({
   draft: "你号",
   isRestored: true,
   isChecked: false,
   score: 50,
  });
 });

 it("does not save a restored translation again when it is only compared", () => {
  expect(translate([check]).read(key)).toMatchObject({ isChecked: true, score: 50 });
  expect(record).not.toHaveBeenCalled();
 });

 it("saves a new translation once, however often it is compared", () => {
  const work = translate([write("你好"), check, (current) => current.edit(key), check]);
  expect(work.read(key)).toMatchObject({ isChecked: true, score: 100 });
  expect(record).toHaveBeenCalledOnce();
  expect(record).toHaveBeenCalledWith(
   expect.objectContaining({
    segmentId: "segment-1",
    direction: "vi-zh",
    answer: "你好",
    score: 100,
   }),
   "你好",
  );
  expect(work.hasUnsavedDraft).toBe(false);
 });

 it("shows the reference for a blank translation without saving it", () => {
  expect(translate([write("  "), check]).read(key).isChecked).toBe(true);
  expect(record).not.toHaveBeenCalled();
 });

 it("starts blank once the learner hides the earlier answers, but keeps what is not saved", () => {
  expect(translate([hideEarlierAnswers]).read(key)).toMatchObject({ draft: "", score: null });
  previousAnswersStore.actions.setShown(true);
  expect(translate([write("你好"), check, hideEarlierAnswers]).read(key).draft).toBe("");
  previousAnswersStore.actions.setShown(true);
  const unfinished = translate([write("你"), hideEarlierAnswers]);
  expect(unfinished.read(key).draft).toBe("你");
  expect(unfinished.hasUnsavedDraft).toBe(true);
 });

 it("only reports to the practice history where answers are not brought back", () => {
  const work = runHook(() => useTranslationWork(), [write("你好"), check]);
  expect(work.read(key)).toMatchObject({ isChecked: true, previous: undefined });
  expect(record).not.toHaveBeenCalled();
  expect(api.savePracticeAttempt).toHaveBeenCalledOnce();
 });
});
