import { describe, expect, it } from "vitest";

import {
 getTextbookLesson,
 type TextbookLesson,
} from "@/features/hanzihome/static-json/business-chinese-static-content";

import { lineIndexAt, textLines } from "./track-lines";

const src = "/audio/a.mp3";

/** A paragraph whose sentences last a second each. */
function paragraph(
 id: string,
 startSec: number,
 sentences: readonly string[],
 translation: string,
 speaker?: string,
): TextbookLesson["sections"][number]["blocks"][number] {
 return {
  id,
  type: "paragraph",
  text: sentences.join(""),
  rows: [],
  translation,
  speaker,
  sentenceAudioCues: sentences.map((label, index) => ({
   src,
   startSec: startSec + index,
   endSec: startSec + index + 1,
   label,
  })),
 };
}

function lessonWith(blocks: TextbookLesson["sections"][number]["blocks"]): TextbookLesson {
 return {
  id: "fixture-lesson",
  bookKey: "nhip-cau",
  bookLabel: "Fixture",
  number: 1,
  rawTitle: "Fixture",
  title: "Fixture",
  intro: [],
  vocab: [],
  sections: [
   {
    id: "fixture-section",
    title: "一、课文 (Bài khóa)",
    category: "text",
    audio: { src, label: "Audio", durationSec: 60 },
    blocks,
   },
  ],
 };
}

describe("textLines", () => {
 it("gives each sentence its place in the recording, and names a speaker once per turn", () => {
  const lesson = lessonWith([
   paragraph("a", 1, ["你好！", "去哪儿？"], "Chào bạn! Bạn đi đâu?", "秘 书"),
   paragraph("b", 3, ["上课。"], "Đi học."),
  ]);
  expect(textLines(lesson, src)).toEqual([
   {
    startSec: 1,
    hanzi: "你好！",
    translation: "Chào bạn!",
    speaker: "秘书",
    startsParagraph: true,
   },
   { startSec: 2, hanzi: "去哪儿？", translation: "Bạn đi đâu?", startsParagraph: false },
   { startSec: 3, hanzi: "上课。", translation: "Đi học.", startsParagraph: true },
  ]);
 });

 it("pairs the quotes of a paragraph, and ends a line with the marks that belong to it", () => {
  const lesson = lessonWith([
   paragraph(
    "a",
    1,
    ['他说："好。', "走吧。", '"他走了。', "除了“再见！”", "，还有呢？"],
    'Ông nói: "Được. Đi thôi." Ông đi. Ngoài “Tạm biệt!”, còn gì nữa?',
   ),
  ]);
  expect(textLines(lesson, src).map(({ hanzi, translation }) => [hanzi, translation])).toEqual([
   ["他说：“好。", "Ông nói: “Được."],
   ["走吧。”", "Đi thôi.”"],
   ["他走了。", "Ông đi."],
   ["除了“再见！”，", "Ngoài “Tạm biệt!”,"],
   ["还有呢？", "còn gì nữa?"],
  ]);
 });

 it("reads the translation of a heading in the heading itself", () => {
  const lesson = lessonWith([paragraph("a", 1, ["(一) 阅读课文 (Bài đọc hiểu)"], "")]);
  expect(textLines(lesson, src)).toMatchObject([
   { hanzi: "(一) 阅读课文", translation: "Bài đọc hiểu" },
  ]);
 });

 it("has no line for a recording without a text", () => {
  expect(textLines(lessonWith([]), src)).toEqual([]);
  expect(textLines(lessonWith([paragraph("a", 1, ["你好！"], "")]), "/audio/b.mp3")).toEqual([]);
 });

 const recordedBooks: Array<[TextbookLesson["bookKey"], number]> = [
  ["nhip-cau", 12],
  ["tm3", 10],
  ["nghe-han-ngu-3", 6],
 ];

 it.each(recordedBooks)("knows the text of every recording of %s", (book, lessonCount) => {
  for (let number = 1; number <= lessonCount; number += 1) {
   const lesson = getTextbookLesson(book, number);
   for (const { audio, category } of lesson?.sections ?? []) {
    if (!lesson || !audio || category !== "text") continue;
    const lines = textLines(lesson, audio.src);
    expect(lines.length, audio.src).toBeGreaterThan(3);
    for (const [index, { startSec, hanzi, translation }] of lines.entries()) {
     expect(startSec).toBeGreaterThan(lines[index - 1]?.startSec ?? -1);
     expect(hanzi).toMatch(/^[“‘（(《\p{L}\p{N}…—]/u);
     expect(hanzi + translation).not.toContain('"');
    }
   }
  }
 });
});

describe("lineIndexAt", () => {
 const lines = [1, 4].map((startSec) => ({
  startSec,
  hanzi: "好",
  translation: "",
  startsParagraph: false,
 }));

 it.each([
  [0, -1],
  [1, 0],
  [3.5, 0],
  // As good as there: the player only says every quarter of a second where it is.
  [3.9, 1],
  [99, 1],
 ])("finds the line at second %d", (positionSec, index) => {
  expect(lineIndexAt(lines, positionSec)).toBe(index);
 });
});
