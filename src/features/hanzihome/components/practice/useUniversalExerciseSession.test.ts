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

 it("lets the learner edit directly or retry after a wrong check without losing typed text", () => {
  expect(practise([write("练字"), check, write("篮子")])).toMatchObject({
   currentAnswer: "篮子",
   isCurrentSubmitted: false,
  });
  expect(practise([write("练字"), check, (session) => session.handleRetryCurrent()])).toMatchObject(
   {
    currentAnswer: "练字",
    isCurrentSubmitted: false,
   },
  );
 });

 it("re-queues a wrong question later in a multi-item deck and allows skipping or shuffling", () => {
  const deck: UniversalExerciseItem[] = [
   cloze,
   {
    id: "cloze-2",
    category: "vocab_cloze",
    prompt: "他提着菜____。",
    interaction: { type: "cloze", expectedAnswer: "篮子" },
   },
   {
    id: "cloze-3",
    category: "vocab_cloze",
    prompt: "这是____的标准。",
    interaction: { type: "cloze", expectedAnswer: "检验" },
   },
  ];
  const runDeck = (steps: readonly Step[]) =>
   runHook(() => useUniversalExerciseSession({ rawItems: deck }), steps);

  // Wrong answer on index 0 re-queues it at the end of a 3-item deck
  const afterWrong = runDeck([write("错"), check]);
  expect(afterWrong.totalCount).toBe(4);
  expect(afterWrong.currentEvaluation).toBe(false);

  // Skipping works without submitting, and the re-queued copy starts blank and marked
  const atRequeued = runDeck([write("错"), check, next, next, next]);
  expect(atRequeued.currentItem?.id).toBe(cloze.id);
  expect(atRequeued.isCurrentRequeued).toBe(true);
  expect(atRequeued.currentAnswer).toBe("");
  expect(atRequeued.isCurrentSubmitted).toBe(false);

  // Shuffle toggles on and off cleanly
  expect(runDeck([(session) => session.handleToggleShuffle()])).toMatchObject({
   isShuffled: true,
   currentIndex: 0,
   totalCount: 3,
  });
 });
});
