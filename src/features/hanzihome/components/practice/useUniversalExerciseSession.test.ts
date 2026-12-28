import { beforeEach, describe, expect, it, vi } from "vitest";

vi.mock("@/features/hanzihome/hooks/useFastMandarinSpeech", () => ({
 useFastMandarinSpeech: () => ({ speak: vi.fn(), stop: vi.fn() }),
}));

import { runHook } from "@/features/hanzihome/practice/saved-answers/run-hook.fixture";
import type { UniversalExerciseItem } from "./universal-exercise.types";
import { useUniversalExerciseSession } from "./useUniversalExerciseSession";

const cloze: UniversalExerciseItem = {
 id: "cloze",
 category: "practice_cloze",
 prompt: "我们____合作。",
 interaction: { type: "cloze", expectedAnswer: "长期" },
};
const open: UniversalExerciseItem = {
 id: "open",
 category: "practice_open",
 prompt: "你为什么学习汉语？",
 interaction: { type: "open", suggestedAnswer: "因为我喜欢中国。" },
};
const items = [cloze, open];
const previousAnswers = new Map([[cloze.id, "长"]]);
const onAnswer = vi.fn();

type Step = (session: ReturnType<typeof useUniversalExerciseSession>) => void;
const write =
 (text: string): Step =>
 (session) =>
  session.handleAnswerChange(text);
const check: Step = (session) => session.handleCheckCurrent();
const next: Step = (session) => session.handleNext();

const practise = (steps: readonly Step[]) =>
 runHook(
  () =>
   useUniversalExerciseSession({
    rawItems: items,
    onComplete: undefined,
    previousAnswers,
    onAnswer,
   }),
  steps,
 );

describe("step-by-step practice over earlier answers", () => {
 beforeEach(() => vi.clearAllMocks());

 it("starts with the earlier answer, not checked, and does not save it again as it was", () => {
  expect(practise([])).toMatchObject({ currentAnswer: "长", isCurrentSubmitted: false });
  expect(practise([check])).toMatchObject({ isCurrentSubmitted: true, currentEvaluation: false });
  expect(onAnswer).not.toHaveBeenCalled();
 });

 it("reports what the learner answers; an open question has no score", () => {
  practise([write("长期"), check, next, write("因为工作。"), check]);
  expect(onAnswer.mock.calls).toEqual([
   [cloze, "长期", 100],
   [open, "因为工作。", null],
  ]);
 });

 it("starts blank when the mistakes or the whole deck are done again", () => {
  const finish = [check, next, write("因为工作。"), check, next];
  expect(practise([...finish, (session) => session.handleRetryMistakes()])).toMatchObject({
   totalCount: 1,
   currentAnswer: "",
  });
  expect(practise([...finish, (session) => session.handleRestartAll()])).toMatchObject({
   totalCount: 2,
   currentAnswer: "",
  });
 });
});
