import { describe, expect, it } from "vitest";

import {
 getTextbookCatalog,
 isListeningSkillBookKey,
} from "@/features/hanzihome/static-json/textbook-catalog";

import { buildSkillPlaces, type SkillProgressSources } from "./skill-places";

const nothingUsed: SkillProgressSources = { visits: {}, settings: {}, readings: [] };
const listeningBook = getTextbookCatalog().find((book) => isListeningSkillBookKey(book.key));

const shadowing: SkillProgressSources["shadowing"] = {
 videoId: "aaaaaaaaaaa",
 title: "智能时代",
 positionMs: 0,
 sentenceIndex: 7,
 mode: "shadowing",
 savedAt: "2026-12-26T08:00:00.000Z",
 source: "youtube",
 isTimed: true,
 segments: Array.from({ length: 22 }, (_unused, index) => ({
  startMs: index * 1000,
  endMs: index * 1000 + 900,
  text: "你好",
 })),
 translations: [],
};

const listening: SkillProgressSources["listening"] = {
 positionSec: 134,
 queue: {
  listId: "tm3",
  listTitle: "Hán thương mại 3",
  order: ["tm3-6"],
  currentId: "tm3-6",
  tracks: [
   {
    id: "tm3-6",
    src: "/audio.mp3",
    title: "参加服装交易会",
    kind: "text",
    bookId: "tm3",
    bookTitle: "Hán thương mại 3",
    lessonNumber: 6,
    durationSec: 340,
    cover: { glyph: "商", tone: "accent" },
    href: "/hsk/han-thuong-mai/6",
   },
  ],
 },
};

describe("buildSkillPlaces", () => {
 it("has nothing to go back to before a skill was used", () => {
  expect(buildSkillPlaces({ ...nothingUsed, listeningBook })).toEqual([]);
 });

 it("goes back to the sentence, the recording and the text the learner stopped at", () => {
  const places = buildSkillPlaces({
   ...nothingUsed,
   shadowing,
   listening,
   dictation: {
    title: "Đọc hiểu · Bài 4",
    bookId: "",
    volumeId: "",
    lessonId: "",
    sectionId: "",
    readerDocumentId: "",
    documentId: "doc-4",
    clipId: "",
   },
  });

  expect(places).toMatchObject([
   {
    sectionId: "shadowing",
    href: "/shadowing?v=aaaaaaaaaaa&mode=shadowing",
    sentence: { current: 8, total: 22 },
   },
   { sectionId: "passiveListening", playback: { positionSec: 134, durationSec: 340 } },
   { sectionId: "dictation", href: "/dictation?resume=1&documentId=doc-4" },
  ]);
 });

 it("puts the skill used last first and progress without a time behind it", () => {
  const places = buildSkillPlaces({
   ...nothingUsed,
   shadowing,
   listening,
   visits: {
    conversation: { at: "2026-12-26T09:00:00.000Z", href: "/conversation" },
    speakingDrills: { at: "2026-12-25T09:00:00.000Z", href: "/speaking-drills?topic=gt-b3-c1" },
   },
  });

  expect(places.map(({ sectionId }) => sectionId)).toEqual([
   "conversation",
   "shadowing",
   "speakingDrills",
   "passiveListening",
  ]);
  expect(places[2]).toMatchObject({ href: "/speaking-drills?topic=gt-b3-c1" });
 });

 it("takes the lesson of the listening textbook from the synced study state", () => {
  const lesson = listeningBook?.lessons[4];
  if (!listeningBook || !lesson) throw new Error("The listening textbook is missing");
  const key = `static:${listeningBook.id}`;

  expect(
   buildSkillPlaces({
    ...nothingUsed,
    listeningBook,
    settings: {
     bookResume: { [key]: { lessonId: lesson.id, module: "all" } },
     bookLastStudiedAt: { [key]: "2026-12-24T09:00:00.000Z" },
    },
   }),
  ).toMatchObject([
   {
    sectionId: "listeningQ3",
    href: `/skills/nghe-han-ngu-3/${lesson.number}`,
    at: "2026-12-24T09:00:00.000Z",
    lessonNumber: lesson.number,
   },
  ]);
 });
});
