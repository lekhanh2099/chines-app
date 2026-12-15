import { describe, expect, it } from "vitest";

import { splitDialogueTurn } from "@/features/hanzihome/reader-adapters/business-chinese.adapter";
import {
 getTextbookLesson,
 type TextbookLesson,
} from "@/features/hanzihome/static-json/business-chinese-static-content";

import {
 dictationSentenceKey,
 extractTextbookDictationSections,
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
    zh: "我们走吧。",
    vi: "Chúng ta đi thôi.",
    audio: { src: "/audio/a.mp3", startSec: 1, endSec: 2.5 },
   },
   {
    id: "block-1:sentence-2",
    zh: "“好！”",
    vi: "“Được!”",
    audio: { src: "/audio/a.mp3", startSec: 2.5, endSec: 3 },
   },
  ]);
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

 it("gives every sentence of each recorded section its recording span", () => {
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
