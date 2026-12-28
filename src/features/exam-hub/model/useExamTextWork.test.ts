import { beforeEach, describe, expect, it, vi } from "vitest";

const practice = vi.hoisted(() => ({
 record: vi.fn(),
 answers: new Map(),
}));

vi.mock("@/features/hanzihome/practice/saved-answers/useExerciseAnswers", () => ({
 useExerciseAnswers: () => ({ status: "ready", waitingCount: 0, ...practice }),
}));

import { previousAnswersStore } from "@/features/hanzihome/practice/saved-answers/previous-answers-store";
import { runHook } from "@/features/hanzihome/practice/saved-answers/run-hook.fixture";
import { useExamTextWork } from "./useExamTextWork";

const itemId = "ec-rev-01";
type Step = (work: ReturnType<typeof useExamTextWork>) => void;
const write =
 (draft: string): Step =>
 (work) =>
  work.setDraft(itemId, draft);
const check =
 (isCorrect: boolean): Step =>
 (work) =>
  work.check(itemId, isCorrect);
const hideEarlierAnswers = () => previousAnswersStore.actions.setShown(false);

const answer = (steps: readonly Step[], isSession = false) =>
 runHook(() => useExamTextWork({ isSession }), steps);

describe("useExamTextWork", () => {
 beforeEach(() => {
  vi.clearAllMocks();
  previousAnswersStore.actions.setShown(true);
  practice.answers = new Map([
   [
    itemId,
    { answer: { text: "旧答案" }, score: 0, created_at: "2026-12-27T03:00:00Z", attempt_count: 1 },
   ],
  ]);
 });

 it("fills in the last answer in the list, while a session starts blank", () => {
  const list = answer([]);
  expect(list.draftOf(itemId)).toBe("旧答案");
  expect(list.previousAnswerOf(itemId)?.score).toBe(0);
  expect(list.isOpen(itemId)).toBe(false);

  const session = answer([], true);
  expect(session.draftOf(itemId)).toBe("");
  expect(session.previousAnswerOf(itemId)).toBeUndefined();
 });

 it("saves a new answer once and one that is known not at all", () => {
  answer([check(false)]);
  answer([write("   "), check(false)]);
  expect(practice.record).not.toHaveBeenCalled();

  const checked = answer([write("新答案"), check(true), (work) => work.close(itemId), check(true)]);
  expect(practice.record).toHaveBeenCalledOnce();
  expect(practice.record).toHaveBeenCalledWith(itemId, "新答案", 100);
  expect(checked.isChecked(itemId)).toBe(true);
  // The badge of the earlier result makes way for the result of this visit.
  expect(checked.previousAnswerOf(itemId)).toBeUndefined();
 });

 it("asks for another check after the text has changed", () => {
  const changed = answer([write("新答案"), check(false), write("新答案吧")]);
  expect(changed.isOpen(itemId)).toBe(true);
  expect(changed.isChecked(itemId)).toBe(false);
 });

 it("starts blank once the learner hides the earlier answers, but keeps what is not saved", () => {
  expect(answer([hideEarlierAnswers]).draftOf(itemId)).toBe("");
  previousAnswersStore.actions.setShown(true);
  expect(answer([write("写了一半"), hideEarlierAnswers]).draftOf(itemId)).toBe("写了一半");
 });

 it("clears the drafts of the items that are done again and keeps the others", () => {
  const other = "ec-rev-02";
  const work = answer(
   [
    write("新答案"),
    (current) => current.setDraft(other, "另一句"),
    (current) => current.startBlank([{ id: itemId }]),
   ],
   true,
  );
  expect(work.draftOf(itemId)).toBe("");
  expect(work.draftOf(other)).toBe("另一句");
 });
});
