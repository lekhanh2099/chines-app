import { beforeEach, describe, expect, it, vi } from "vitest";

import { previousAnswersStore } from "@/features/hanzihome/practice/saved-answers/previous-answers-store";
import { runHook } from "@/features/hanzihome/practice/saved-answers/run-hook.fixture";
import type {
 DictationAnswer,
 DictationAnswers,
} from "@/features/hanzihome/practice/saved-answers/useDictationAnswers";
import type { LessonDictationEntry } from "./lesson-dictation-model";
import { useDictationWork } from "./useDictationWork";

const passageId = "text:passage";
const first: LessonDictationEntry = { id: "text:1", zh: "这里的菜新鲜嫩绿。", pinyin: "", vi: "" };
const second: LessonDictationEntry = { id: "text:2", zh: "老人笑了。", pinyin: "", vi: "" };
const entries = [first, second];

const answered = (answer: string, expectedText: string, score: number): DictationAnswer => ({
 answer: { answer, expectedText },
 score,
 created_at: "2026-12-27T03:00:00Z",
 attempt_count: 4,
});
const record = vi.fn();
const savedWith = (...answers: [string, DictationAnswer][]): DictationAnswers => ({
 status: "ready",
 waitingCount: 0,
 answers: new Map(answers),
 record,
});

type Step = (work: ReturnType<typeof useDictationWork>) => void;
const write =
 (id: string, answer: string): Step =>
 (work) =>
  work.setAnswer(id, answer);
const checkFirst: Step = (work) => work.checkSentence(first);
const checkPassage: Step = (work) => work.checkPassage();
const moveSwitch = () => previousAnswersStore.actions.setShown(!previousAnswersStore.get().isShown);

const dictate = (saved: DictationAnswers | undefined, steps: readonly Step[]) =>
 runHook(() => useDictationWork({ entries, passageId, saved }), steps);

describe("useDictationWork", () => {
 beforeEach(() => {
  vi.clearAllMocks();
  previousAnswersStore.actions.setShown(true);
 });

 it("opens with the last answers and scores without giving the text of a sentence away", () => {
  const work = dictate(savedWith([first.id, answered("这里的菜新鲜", first.zh, 0.75)]), []);
  expect(work.read(first.id)).toMatchObject({
   answer: "这里的菜新鲜",
   isChecked: false,
   attemptCount: 4,
  });
  expect(work.scores).toEqual(new Map([[first.id, 75]]));
  expect(work.checkedScores.size).toBe(0);
 });

 it("brings an answer back after a correction of its sentence, not for another sentence", () => {
  const saved = savedWith(
   [first.id, answered("这里的菜新鲜嫩", "这里的菜新鲜又嫩绿。", 0.8)],
   [second.id, answered("我去买菜", "明天我去市场买菜。", 0.5)],
  );
  const work = dictate(saved, []);
  expect(work.read(first.id).answer).toBe("这里的菜新鲜嫩");
  expect(work.read(second.id)).toMatchObject({ answer: "", previous: undefined, attemptCount: 0 });
 });

 it("saves a changed answer once and an untouched one not at all", () => {
  const saved = savedWith([first.id, answered("这里的菜", first.zh, 0.5)]);
  dictate(saved, [checkFirst]);
  expect(record).not.toHaveBeenCalled();

  const work = dictate(saved, [
   write(first.id, first.zh),
   checkFirst,
   (current) => current.edit(first.id),
   checkFirst,
  ]);
  expect(work.checkedScores).toEqual(new Map([[first.id, 100]]));
  expect(record).toHaveBeenCalledOnce();
  expect(record).toHaveBeenCalledWith(
   expect.objectContaining({ entryId: first.id, expectedText: first.zh, score: 100 }),
  );
 });

 it("scores a whole passage by sentence and saves it as one answer of its own", () => {
  const work = dictate(savedWith(), [write(passageId, first.zh), checkPassage]);
  expect(work.checkedScores).toEqual(
   new Map([
    [first.id, 100],
    [second.id, 0],
   ]),
  );
  // Eight of the twelve characters.
  expect(record).toHaveBeenCalledWith(expect.objectContaining({ entryId: passageId, score: 67 }));

  const reopened = dictate(savedWith([passageId, answered(first.zh, "", 0.67)]), []);
  expect(reopened.read(passageId).answer).toBe(first.zh);
  expect(reopened.scores.size).toBe(0);
 });

 it("starts blank once the learner hides the earlier answers, but keeps what is not checked", () => {
  const saved = savedWith([first.id, answered("这里的菜", first.zh, 0.5)]);
  const work = dictate(saved, [write(second.id, "老人"), moveSwitch]);
  expect(work.read(first.id)).toMatchObject({ answer: "", attemptCount: 0 });
  expect(work.scores.size).toBe(0);
  expect(work.unsaved).toEqual(new Map([[second.id, "老人"]]));
 });

 it("only hands its attempts to the caller where answers are not brought back", () => {
  const work = dictate(undefined, [write(first.id, first.zh), checkFirst]);
  expect(work.read(first.id)).toMatchObject({ isChecked: true, attemptCount: 1 });
  expect(record).not.toHaveBeenCalled();
 });
});
