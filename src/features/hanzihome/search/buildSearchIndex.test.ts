import { describe, expect, it, vi } from "vitest";

vi.mock("server-only", () => ({}));

import { HanyuLessonSchema } from "@/features/hanzihome/schemas/hanyu-lesson.schema";
import { getRadicals } from "@/features/hanzihome/static-json/radicals-static-content";
import {
 getStaticStudioAggregateItems,
 getStaticStudioLessonDetail,
} from "@/features/hanzihome/static-json/studio-static-content";
import type { HanziHomeLesson } from "@/features/hanzihome/types";
import {
 buildHanziHomeLessonSearchItems,
 buildHanziHomeRadicalSearchItems,
} from "./buildSearchIndex";

describe("canonical search index nodes", () => {
 it.each([false, true])("indexes reading once when legacy blocks are mirrored: %s", (hasItems) => {
  const readingItems = [
   { id: "reading-one", type: "reading_text", order: 1, title: "希望", text: "希望工程" },
   { id: "reading-two", type: "reading_text", order: 2, title: "学校", text: "返回学校" },
  ];
  const sourceLesson = HanyuLessonSchema.parse({
   lesson: {
    id: "lesson-one",
    title: { zh: "希望工程" },
    sections: [
     {
      id: "reading-section",
      type: "reading",
      order: 1,
      title: "阅读",
      blocks: readingItems,
      ...(hasItems ? { items: readingItems } : {}),
     },
    ],
   },
  });
  const lessons: HanziHomeLesson[] = [
   {
    id: "lesson-one",
    titleZh: "希望工程",
    title: "Hy vọng",
    lessonNumber: 1,
    vocabIds: [],
    grammarPointIds: [],
    vocab: [],
    grammar: [],
    sourceLesson,
   },
  ];
  const index = buildHanziHomeLessonSearchItems(lessons);
  const nodes = index.filter((item) => item.kind === "lesson_text");
  expect(nodes.map((item) => item.id)).toEqual([
   "lesson-text:lesson-one:reading-one",
   "lesson-text:lesson-one:reading-two",
  ]);
  expect(nodes.map((item) => item.targetId)).toEqual(["reading-section", "reading-section"]);
  expect(nodes.map((item) => item.metadata?.contentNodeId)).toEqual(["reading-one", "reading-two"]);
  expect(nodes.map((item) => item.title)).toEqual(["希望", "学校"]);
  expect(new Set(index.map((item) => item.id)).size).toBe(index.length);
 });

 it("gives a word its id in the store and the id of the row that teaches it", () => {
  const filters = { courseId: "", bookId: "", lessonId: "", q: "" };
  const [item] = getStaticStudioAggregateItems({ kind: "vocab", filters });
  if (!item || !("word" in item)) throw new Error("Missing a Studio word");
  const lesson = getStaticStudioLessonDetail(item.lessonId);
  if (!lesson) throw new Error(`Missing the Studio lesson ${item.lessonId}`);

  const [found] = buildHanziHomeLessonSearchItems([lesson]).filter(({ kind }) => kind === "vocab");
  expect(found).toMatchObject({
   title: item.word,
   word: {
    id: item.id.replace(`${item.lessonId}__`, ""),
    wordId: item.wordId,
    hanzi: item.word,
    pinyin: item.pinyin,
    hanviet: item.hanViet,
    meaning: item.meaning,
   },
  });
 });

 it("leads a radical to the radical list with that radical open", () => {
  const [item] = buildHanziHomeRadicalSearchItems(getRadicals());
  expect(item?.href).toBe("/radicals?radical=radical-001");
 });
});
