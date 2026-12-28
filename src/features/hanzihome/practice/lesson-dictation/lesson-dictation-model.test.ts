import { describe, expect, it } from "vitest";

import {
 DictationReplacementKind,
 annotateDictationDiff,
 classifyReplacement,
 firstMistakeCaret,
 passageAudioSpan,
 passageEntryIndexAt,
 passageScore,
 scorePassageBySentence,
 stepPlaybackRate,
 type LessonDictationEntry,
} from "./lesson-dictation-model";
import { buildDictationDiff } from "@/features/hanzihome/practice/dictation-comparison";

const recorded: LessonDictationEntry[] = [
 {
  id: "a",
  zh: "这里的菜新鲜嫩绿。",
  pinyin: "",
  vi: "",
  audio: { src: "/audio/l11.mp3", startSec: 1, endSec: 4 },
 },
 {
  id: "b",
  zh: "老人笑了。",
  pinyin: "",
  vi: "",
  audio: { src: "/audio/l11.mp3", startSec: 4.2, endSec: 6 },
 },
];

describe("lesson dictation model", () => {
 it("steps the playback rate within the supported range", () => {
  expect(stepPlaybackRate(1, 1)).toBe(1.15);
  expect(stepPlaybackRate(1, -1)).toBe(0.9);
  expect(stepPlaybackRate(1.3, 1)).toBe(1.3);
  expect(stepPlaybackRate(0.6, -1)).toBe(0.6);
 });

 it("finds the passage span from sentence cues or falls back to section passageAudio", () => {
  expect(passageAudioSpan(recorded)).toEqual({ src: "/audio/l11.mp3", startSec: 1, endSec: 6 });
  expect(passageAudioSpan([...recorded, { id: "c", zh: "好。", pinyin: "", vi: "" }])).toBeNull();
  expect(
   passageAudioSpan([{ id: "c", zh: "好。", pinyin: "", vi: "" }], {
    src: "/audio/section.mp3",
    startSec: 0,
    endSec: 45,
   }),
  ).toEqual({ src: "/audio/section.mp3", startSec: 0, endSec: 45 });
 });

 it("maps a playback time to the sentence being heard", () => {
  expect(passageEntryIndexAt(recorded, 0.5)).toBe(0);
  expect(passageEntryIndexAt(recorded, 3.9)).toBe(0);
  expect(passageEntryIndexAt(recorded, 4.2)).toBe(1);
 });

 it("tells a homophone and a tone slip apart from an unrelated character", () => {
  expect(classifyReplacement("dài", "代")).toBe(DictationReplacementKind.Homophone);
  expect(classifyReplacement("dài", "呆")).toBe(DictationReplacementKind.Tone);
  expect(classifyReplacement("dài", "山")).toBe(DictationReplacementKind.Other);
 });

 it("annotates each target character with its reading in context", () => {
  const tokens = annotateDictationDiff("黄瓜还带着刺儿。", "黄瓜还代着刺");
  const replaced = tokens.find((token) => token.kind === "replace");
  expect(replaced).toMatchObject({
   expected: "带",
   value: "代",
   expectedPinyin: "dài",
   replacementKind: DictationReplacementKind.Homophone,
  });
  expect(tokens.at(-1)).toMatchObject({ kind: "missing", expected: "儿" });
 });

 it("scores a whole-passage answer sentence by sentence", () => {
  const results = scorePassageBySentence(recorded, "这里的菜新鲜嫩绿。老人哭了。");
  expect(results).toEqual([
   { entryId: "a", answer: "这里的菜新鲜嫩绿", score: 100, mistakeCount: 0 },
   { entryId: "b", answer: "老人哭了", score: 75, mistakeCount: 1 },
  ]);
  // Eight characters right and three of the other four.
  expect(passageScore(recorded, results)).toBe(92);
  expect(passageScore([], [])).toBe(0);
 });
});

describe("firstMistakeCaret", () => {
 it("points at the first wrong character of the raw answer, skipping punctuation", () => {
  const answer = "黄瓜，还代着刺儿。";
  const caret = firstMistakeCaret(buildDictationDiff("黄瓜还带着刺儿", answer), answer);
  expect(answer.slice(caret)).toBe("代着刺儿。");
 });

 it("points where a missing character belongs", () => {
  const answer = "黄瓜还着刺儿";
  expect(
   answer.slice(firstMistakeCaret(buildDictationDiff("黄瓜还带着刺儿", answer), answer)),
  ).toBe("着刺儿");
 });

 it("puts the caret at the end of a perfect answer", () => {
  expect(firstMistakeCaret(buildDictationDiff("你好", "你好！"), "你好！")).toBe(3);
 });
});
