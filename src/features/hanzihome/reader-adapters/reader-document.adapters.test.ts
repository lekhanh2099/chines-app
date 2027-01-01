import { describe, expect, it } from "vitest";

import type { ReaderDocumentResource } from "@/features/reading/model/reading-document.schemas";
import { readerResourceToDocument } from "@/features/reading/adapters/reading-resource.adapter";
import {
 buildBusinessChineseReaderDocument,
 buildRecordingPosition,
 buildTextListeningParts,
 buildTextbookHref,
} from "@/features/hanzihome/reader-adapters/business-chinese.adapter";
import {
 getTextbookCatalog,
 getTextbookLesson,
} from "@/features/hanzihome/static-json/business-chinese-static-content";
import { cookReaderData } from "@/features/reader/model/cook-reader-data";

const now = "2026-08-18T00:00:00.000Z";

function createResource(): ReaderDocumentResource {
 return {
  document: {
   id: "reader-1",
   lesson_id: "lesson-1",
   owner_id: null,
   source: "seed",
   publication_status: "published",
   kind: "hsk",
   slug: "reader-1",
   unit_id: null,
   reading_number: 1,
   title_zh: "九眼楼",
   title_pinyin: "Jiǔyǎn Lóu",
   title_vi: "Lầu Chín Mắt",
   genre_vi: "Văn bản giới thiệu di tích",
   objectives_vi: [],
   analysis: {
    mainIdeaVi: "Giới thiệu Cửu Nhãn Lâu.",
    paragraphStructureVi: [],
    logicChainVi: [],
    trapsVi: [],
    keywordsZh: [],
   },
   summary: { modelZh: "九眼楼位于北京。", rubricVi: [] },
   source_metadata: {},
   schema_version: "1",
   imported_at: null,
   created_at: now,
   updated_at: now,
   deleted_at: null,
  },
  paragraphs: [
   {
    id: "paragraph-2",
    document_id: "reader-1",
    source: "seed",
    paragraph_order: 2,
    zh: "第二段。",
    pinyin: "dì èr duàn",
    vi: "Đoạn hai.",
    role_vi: "",
    source_version: 1,
    created_at: now,
    updated_at: now,
   },
   {
    id: "paragraph-1",
    document_id: "reader-1",
    source: "seed",
    paragraph_order: 1,
    zh: "第一段。",
    pinyin: "dì yī duàn",
    vi: "Đoạn một.",
    role_vi: "Mở đầu",
    source_version: 1,
    created_at: now,
    updated_at: now,
   },
  ],
  vocabularyLinks: [],
  vocabulary: [
   { id: "vocab-1", wordId: "长城", word: "长城", pinyin: "chángchéng", meaning: "Trường Thành" },
  ],
  exerciseGroups: [
   {
    id: "group-1",
    document_id: "reader-1",
    source: "seed",
    exercise_order: 1,
    exercise_type: "short_answer",
    title_zh: "问题",
    title_vi: "Câu hỏi",
    created_at: now,
    updated_at: now,
   },
  ],
  exerciseItems: [],
  assets: [],
 };
}

describe("unified reader source adapters", () => {
 it("offers every supplementary passage once in all 15 Bridge lessons", () => {
  const readings = ["Bài đọc hiểu", "Bài hội thoại", "Bài nghe hiểu"];
  for (let number = 1; number <= 15; number++) {
   const lesson = getTextbookLesson("nhip-cau", number);
   const section = lesson?.sections.find((item) => item.title.includes("副课文"));
   if (!lesson || !section) throw new Error(`Missing supplementary reading ${number}`);
   const parts = buildTextListeningParts(lesson.bookKey, section);
   const expected =
    number === 3
     ? readings.slice(0, 2)
     : number === 8
       ? ["1. 从美人说到广告", "2. 广告妙用", ...readings.slice(1)]
       : readings;
   expect(parts.map((part) => part.title)).toEqual(
    expected.map((title) => expect.stringContaining(title)),
   );
   expect(parts.flatMap((part) => part.blocks)).toEqual(section.blocks);
   const document = buildBusinessChineseReaderDocument(lesson, "text");
   const targets = document.sections.find((item) => item.id === section.id)?.segmentIds;
   expect(new Set(parts.map((part) => part.id)).size).toBe(parts.length);
   for (const part of parts) {
    expect(targets).toContain(part.id);
    if (!section.audio) {
     expect(part.cue).toBeUndefined();
     continue;
    }
    const cues = part.blocks.flatMap((block) => block.sentenceAudioCues ?? []);
    expect(part.cue).toEqual({
     src: section.audio.src,
     startSec: cues[0]?.startSec,
     endSec: cues.at(-1)?.endSec,
    });
   }
  }
 });

 it("bounds lesson 6 playback to the selected passage of the original MP3", () => {
  const lesson = getTextbookLesson("nhip-cau", 6);
  const section = lesson?.sections.find((item) => item.title.includes("副课文"));
  if (!lesson || !section) throw new Error("Missing lesson 6 supplementary recording");
  const parts = buildTextListeningParts(lesson.bookKey, section);
  const src = "/audio/nhip-cau/l06-reading.mp3";
  expect(parts.map((part) => part.cue)).toEqual([
   { src, startSec: 0.35, endSec: 158.35 },
   { src, startSec: 160.1, endSec: 311.19 },
   { src, startSec: 312.94, endSec: 412.86 },
  ]);
  const { segmentsById } = cookReaderData(buildBusinessChineseReaderDocument(lesson, "text"));
  const dialogue = parts[1];
  if (!dialogue) throw new Error("Missing lesson 6 dialogue");
  const at = buildRecordingPosition({ ...section, blocks: dialogue.blocks }, segmentsById);
  expect(at(139).segmentId).toBeNull();
  expect(at(160.1).segmentId).toBe(dialogue.id);
  expect(at(312.94).segmentId).toBeNull();
 });

 it("keeps offsets for repeated sentences, skipping punctuation and other sources", () => {
  const src = "/audio/test.mp3";
  const label = "好，𠮷！";
  const text = label.repeat(2);
  const at = buildRecordingPosition(
   {
    id: "dialogue",
    category: "text",
    title: "Dialogue",
    audio: { src },
    blocks: [
     {
      type: "paragraph",
      id: "turn",
      text,
      rows: [],
      sentenceAudioCues: [
       { src: "/audio/other.mp3", label, startSec: 0, endSec: 1 },
       { src, label, startSec: 1, endSec: 3 },
       { src, label, startSec: 4, endSec: 6 },
      ],
     },
    ],
   },
   { turn: { id: "turn", kind: "dialogue-turn", zh: text, sectionId: "dialogue" } },
  );
  expect(at(0)).toMatchObject({ segmentId: null, nextSec: 1 });
  expect(at(2)).toEqual({ segmentId: "turn", startOffset: 2, nextSec: 3 });
  expect(at(3)).toMatchObject({ segmentId: null, nextSec: 4 });
  expect(at(4)).toEqual({ segmentId: "turn", startOffset: 5, nextSec: 5 });
  expect(at(5)).toEqual({ segmentId: "turn", startOffset: 7, nextSec: 6 });
 });

 it("follows the original lesson 12 recording inside a paragraph, through silence and backwards", () => {
  const lesson = getTextbookLesson("nhip-cau", 12);
  const section = lesson?.sections.find(
   (item) => item.audio?.src === "/audio/nhip-cau/l12-text.mp3",
  );
  if (!lesson || !section) throw new Error("Missing lesson 12 recording");
  const { segmentsById } = cookReaderData(buildBusinessChineseReaderDocument(lesson, "text"));
  const at = buildRecordingPosition(section, segmentsById);
  const first = "nhip-cau-lesson-12-pdf-text-1";
  expect(at(2).segmentId).toBeNull();
  expect(at(3.08)).toMatchObject({ segmentId: first, startOffset: 0 });
  expect(at(6)).toMatchObject({ segmentId: first, startOffset: 10 });
  expect(at(8.94)).toMatchObject({ segmentId: null, nextSec: 9.06 });
  expect(at(9.06)).toMatchObject({ segmentId: first, startOffset: 23 });
  expect(at(81.36)).toMatchObject({ segmentId: "nhip-cau-lesson-12-pdf-text-2", startOffset: 0 });
  expect(at(411.25).segmentId).toBeNull();
  expect(at(3.08)).toMatchObject({ segmentId: first, startOffset: 0 });
 });

 it.each(getTextbookCatalog())(
  "preserves canonical reading targets and a real source href for $label",
  (book) => {
   const lesson = getTextbookLesson(book.key, 1);
   if (!lesson) throw new Error("Missing textbook fixture");
   const document = buildBusinessChineseReaderDocument(lesson, "text");
   const all = buildBusinessChineseReaderDocument(lesson, "all");
   const readingSectionIds = lesson.sections
    .filter((section) => section.category === "text" && !section.title.includes("DỊCH BÀI KHÓA"))
    .map((section) => section.id);

   expect(document.id).toBe(`${lesson.id}:text`);
   expect(document.source.sourceId).toBe(lesson.id);
   expect(document.source.href).toBe(buildTextbookHref(book.key, lesson.number));
   expect(document.segments.length).toBeGreaterThan(0);
   expect(new Set(document.segments.map((segment) => segment.id)).size).toBe(
    document.segments.length,
   );
   for (const segment of document.segments) {
    expect(readingSectionIds).toContain(segment.sectionId);
    expect(all.segments.find((candidate) => candidate.id === segment.id)).toEqual(segment);
   }
  },
 );

 it("normalizes the existing Reader resource without leaking source row order", () => {
  const document = readerResourceToDocument(createResource());

  expect(document.id).toBe("reader-1");
  expect(document.source.kind).toBe("reader-resource");
  expect(document.segments.map((segment) => segment.id)).toEqual(["paragraph-1", "paragraph-2"]);
  expect(document.segments[0]?.role).toBe("Mở đầu");
  expect(document.capabilities).toEqual([
   "pinyin",
   "translation",
   "vocabulary",
   "exercises",
   "analysis",
   "summary",
  ]);
 });
});
