import { describe, expect, it } from "vitest";

import {
 splitDialogueTurn,
 splitTrailingTranslation,
} from "@/features/hanzihome/reader-adapters/business-chinese.adapter";
import {
 getTextbookLesson,
 type TextbookLesson,
} from "@/features/hanzihome/static-json/business-chinese-static-content";

import {
 dictationSentenceKey,
 extractTextbookDictationSections,
 isSameDictationText,
 splitChineseSentences,
} from "./textbook-dictation-texts";

function lessonWithBlocks(blocks: TextbookLesson["sections"][number]["blocks"]): TextbookLesson {
 return {
  id: "fixture-lesson",
  bookKey: "nhip-cau",
  bookLabel: "Fixture",
  number: 1,
  rawTitle: "Fixture",
  title: "Fixture",
  intro: [],
  vocab: [],
  sections: [{ id: "fixture-section", title: "一、课文 (Bài khóa)", category: "text", blocks }],
 };
}

describe("splitChineseSentences", () => {
 it("keeps a closing quote with the sentence it ends", () => {
  expect(splitChineseSentences("他说：“我来了。”她笑了。")).toEqual([
   "他说：“我来了。”",
   "她笑了。",
  ]);
 });
});

describe("isSameDictationText", () => {
 const before = ["他买了白糖回来。", "他妈妈他，他摇摇头。", "老师问他。"];

 it("knows a text again after marks and a sentence of it were corrected", () => {
  const now = ["他买了白糖回来！", "他妈骂他，他摇摇头。", "老师问他。"];
  expect(isSameDictationText(before, now)).toBe(true);
 });

 it("takes one with mostly other sentences, or more or fewer of them, for another text", () => {
  expect(isSameDictationText(before, ["他买了白糖回来。", "他说在山西。", "错了。"])).toBe(false);
  expect(isSameDictationText(before, before.slice(0, 2))).toBe(false);
 });
});

describe("splitDialogueTurn", () => {
 it("reads a short label before the colon as the speaker", () => {
  expect(splitDialogueTurn("李允美：你好！")).toEqual({ speaker: "李允美", content: "你好！" });
 });

 it("keeps a narration clause before a quote as part of the sentence", () => {
  expect(splitDialogueTurn("他笑了笑，说：“好的。”")).toEqual({
   speaker: "",
   content: "他笑了笑，说：“好的。”",
  });
 });
});

describe("splitTrailingTranslation", () => {
 it("keeps the parentheses inside a translation", () => {
  expect(
   splitTrailingTranslation("您到ATM机(自动取款机)上操作。 (Đến máy ATM (rút tiền).)"),
  ).toEqual({ source: "您到ATM机(自动取款机)上操作。", translation: "Đến máy ATM (rút tiền)." });
 });
});

describe("extractTextbookDictationSections", () => {
 it("attaches each sentence's recording and its own Vietnamese sentence", () => {
  const [section] = extractTextbookDictationSections(
   lessonWithBlocks([
    {
     id: "block-1",
     type: "paragraph",
     text: "我们走吧。“好！”",
     rows: [],
     translation: "Chúng ta đi thôi. “Được!”",
     sentenceAudioCues: [
      { src: "/audio/a.mp3", startSec: 1, endSec: 2.5, label: "我们走吧。" },
      { src: "/audio/a.mp3", startSec: 2.5, endSec: 3, label: "“好！”" },
     ],
    },
   ]),
  );

  expect(section?.entries).toEqual([
   {
    id: "block-1:sentence-1",
    blockId: "block-1",
    zh: "我们走吧。",
    vi: "Chúng ta đi thôi.",
    audio: { src: "/audio/a.mp3", startSec: 1, endSec: 2.5 },
   },
   {
    id: "block-1:sentence-2",
    blockId: "block-1",
    zh: "“好！”",
    vi: "“Được!”",
    audio: { src: "/audio/a.mp3", startSec: 2.5, endSec: 3 },
   },
  ]);
 });

 it("gives a sentence that is said twice each its own place in the recording", () => {
  const cue = { src: "/audio/a.mp3", label: "不行。" };
  const [section] = extractTextbookDictationSections(
   lessonWithBlocks([
    {
     id: "turn",
     type: "paragraph",
     speaker: "老师",
     text: "不行。不行。",
     rows: [],
     translation: "Không được. Không được.",
     sentenceAudioCues: [
      { ...cue, startSec: 1, endSec: 2 },
      { ...cue, startSec: 2, endSec: 3 },
     ],
    },
   ]),
  );
  expect(section?.entries.map(({ speaker, audio }) => [speaker, audio?.startSec])).toEqual([
   ["老师", 1],
   ["老师", 2],
  ]);
 });

 it.each([
  ["他……来了。我走了。", "Anh ấy... đến rồi. Tôi đi đây.", ["Anh ấy... đến rồi.", "Tôi đi đây."]],
  // The straight quote at the end stands by itself.
  ['他说："好。走吧。"', 'Ông nói: "Được. Đi thôi."', ['Ông nói: "Được.', 'Đi thôi."']],
  ["好。走吧。", "Được, đi thôi.", ["Được, đi thôi.", ""]],
 ])("translates %s sentence by sentence", (text, translation, expected) => {
  const [section] = extractTextbookDictationSections(
   lessonWithBlocks([{ id: "a", type: "paragraph", text, rows: [], translation }]),
  );
  expect(section?.entries.map(({ vi }) => vi)).toEqual(expected);
 });

 it("leaves out a source note that the recording does not read", () => {
  const [section] = extractTextbookDictationSections(
   lessonWithBlocks([
    { id: "a", type: "paragraph", text: "他走了。", rows: [], translation: "" },
    {
     id: "b",
     type: "paragraph",
     text: "（选自《老舍幽默文集》。有改动。）",
     rows: [],
     translation: "",
    },
   ]),
  );
  expect(section?.entries.map((entry) => entry.zh)).toEqual(["他走了。"]);
 });

 it("gives every sentence of each recorded section its recording span and its translation", () => {
  const lessons: Array<[TextbookLesson["bookKey"], number]> = [
   ...Array.from({ length: 12 }, (_, index): [TextbookLesson["bookKey"], number] => [
    "nhip-cau",
    index + 1,
   ]),
   ...Array.from({ length: 10 }, (_, index): [TextbookLesson["bookKey"], number] => [
    "tm3",
    index + 1,
   ]),
   ...Array.from({ length: 6 }, (_, index): [TextbookLesson["bookKey"], number] => [
    "nghe-han-ngu-3",
    index + 1,
   ]),
  ];
  for (const [book, number] of lessons) {
   const lesson = getTextbookLesson(book, number);
   for (const section of extractTextbookDictationSections(lesson)) {
    if (!lesson?.sections.find((candidate) => candidate.id === section.id)?.audio) continue;
    const unrecorded = section.entries.filter((entry) => entry.audio === undefined);
    expect(unrecorded, `${book} ${number} ${section.label}`).toEqual([]);
    const translated = new Set(
     section.entries.filter(({ vi }) => vi).map(({ blockId }) => blockId),
    );
    expect(section.entries.filter(({ blockId, vi }) => translated.has(blockId) && !vi)).toEqual([]);
   }
  }
 });

 const recordedLessons: Array<[TextbookLesson["bookKey"], number, number]> = [
  ["nhip-cau", 1, 46],
  ["nhip-cau", 12, 65],
  ["tm3", 1, 29],
  ["tm3", 10, 39],
  ["nghe-han-ngu-3", 1, 29],
  ["nghe-han-ngu-3", 6, 26],
 ];

 it.each(recordedLessons)(
  "finds a recording for every aligned sentence of %s lesson %i",
  (book, number, cues) => {
   const lesson = getTextbookLesson(book, number);
   const [text] = extractTextbookDictationSections(lesson);
   const recorded = text?.entries.filter((entry) => entry.audio !== undefined) ?? [];

   expect(recorded).toHaveLength(cues);
   for (const [index, entry] of recorded.entries()) {
    const audio = entry.audio;
    expect(audio?.src).toMatch(
     /^\/audio\/(nhip-cau|han-thuong-mai-3|nghe-han-ngu-3)\/l\d{2}-(?:text|main-text)\.mp3$/,
    );
    expect(audio && audio.endSec > audio.startSec).toBe(true);
    const previous = recorded[index - 1]?.audio;
    if (previous && audio) expect(audio.startSec).toBeGreaterThanOrEqual(previous.startSec);
   }
   expect(recorded.every((entry) => dictationSentenceKey(entry.zh).length > 0)).toBe(true);
  },
 );

 it("exposes section.audio as passageAudio fallback when sentence cues are absent", () => {
  const lesson: TextbookLesson = {
   ...lessonWithBlocks([{ id: "p1", type: "paragraph", text: "你好。", rows: [] }]),
   sections: [
    {
     id: "recorded-without-cues",
     title: "一、课文",
     category: "text",
     audio: { src: "/audio/sample.mp3", label: "Audio", durationSec: 42 },
     blocks: [{ id: "p1", type: "paragraph", text: "你好。", rows: [] }],
    },
   ],
  };
  const [section] = extractTextbookDictationSections(lesson);
  expect(section?.passageAudio).toEqual({ src: "/audio/sample.mp3", startSec: 0, endSec: 42 });
  expect(section?.entries[0]?.audio).toBeUndefined();
 });
});
