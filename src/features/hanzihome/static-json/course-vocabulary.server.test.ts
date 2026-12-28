import { describe, expect, it, vi } from "vitest";

vi.mock("server-only", () => ({}));

import { getCourseTextbookBooks } from "./course-textbooks.server";
import { getCourseVocabularyItems } from "./course-vocabulary.server";
import vocabularyDetails from "./courses/vocab-details.json";

const everything = { courseId: "", bookId: "", lessonId: "", q: "" };
const firstLessonId = "986fa952-0ba7-4fb5-9374-abbe1eaae2ce";

describe("course vocabulary", () => {
 it("lists every word of the converted course books once, in lesson order", () => {
  const items = getCourseVocabularyItems(everything);
  const words = getCourseTextbookBooks().flatMap((book) =>
   book.lessons.flatMap((lesson) => lesson.vocab),
  );
  expect(items.map((item) => item.word)).toEqual(words.map((word) => word.hanzi));
  expect(new Set(items.map((item) => item.id)).size).toBe(items.length);
 });

 it("teaches a word with one reading only once in a lesson", () => {
  const taught = getCourseVocabularyItems(everything).map(({ lessonId, word, pinyin }) =>
   [lessonId, word, pinyin].join("|"),
  );
  expect(new Set(taught).size).toBe(taught.length);
 });

 it("keeps the ids of the former database rows, which saved reviews name", () => {
  expect(getCourseVocabularyItems(everything)[0]).toEqual({
   id: `${firstLessonId}__d7980af6-8d93-4bbc-bc88-9a5ff880430f`,
   wordId: "喂 wéi",
   courseId: "hanyu-q2",
   bookId: "hanyu-q2-shang",
   lessonId: firstLessonId,
   lessonNumber: 1,
   lessonOrder: 1,
   lessonTitle: "BÀI 1: 田芳去哪儿了",
   word: "喂",
   pinyin: "wéi / wèi",
   hanViet: "uy",
   meaning: "alo; này, ê",
   category: "Giao tiếp điện thoại / mở lời",
   level: "A",
   pos: { vi: "Thán từ / Từ gọi đáp", zh: "叹词" },
  });
 });

 it("filters by course, book, lesson and text", () => {
  const all = getCourseVocabularyItems(everything);
  const matching = (filters: Partial<typeof everything>) =>
   getCourseVocabularyItems({ ...everything, ...filters });

  expect(matching({ courseId: "hanyu-q2" })).toEqual(
   all.filter((item) => item.courseId === "hanyu-q2"),
  );
  expect(matching({ bookId: "hanyu-q2-shang" })).toEqual(
   all.filter((item) => item.bookId === "hanyu-q2-shang"),
  );
  const lesson = matching({ lessonId: firstLessonId });
  expect(lesson.length).toBeGreaterThan(0);
  expect(lesson).toEqual(all.filter((item) => item.lessonId === firstLessonId));
  expect(matching({ lessonId: firstLessonId, q: " ALO " }).map((item) => item.word)).toContain(
   "喂",
  );
  expect(matching({ courseId: "hanzihome-studio-grammar" })).toEqual([]);
 });

 it("has no details left over from a word that is gone", () => {
  const wordIds = new Set(
   getCourseTextbookBooks().flatMap((book) =>
    book.lessons.flatMap((lesson) => lesson.vocab.map((word) => word.id)),
   ),
  );
  const leftOver = Object.entries(vocabularyDetails).flatMap(([lessonId, words]) =>
   Object.keys(words)
    .map((rowId) => `${lessonId}-vocab-${rowId}`)
    .filter((wordId) => !wordIds.has(wordId)),
  );
  expect(leftOver).toEqual([]);
 });
});
