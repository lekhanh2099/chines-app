import { describe, expect, it, vi } from "vitest";

vi.mock("server-only", () => ({}));

import { getItWebVocabCorpus } from "@/features/hanzihome/static-json/it-web-vocab.server";
import type { BookmarkedTextbookGroup } from "./vocab-hub-adapter";
import {
 buildCustomVaultBundle,
 buildItQuickBundle,
 describeBookmarkedScope,
 filterHubVocab,
 parseSourceMode,
 selectBookmarkedLessons,
 stripLessonNumberPrefix,
} from "./vocab-hub-model";
import type { VocabWeaknessMap } from "./vocab-weakness-store";

const lessonA = {
 id: "a-1",
 bookKey: "nhip-cau",
 bookLabel: "Nhịp cầu",
 number: 1,
 title: "Bài 1",
 vocabCount: 3,
} satisfies BookmarkedTextbookGroup["lessons"][number];
const lessonB = {
 ...lessonA,
 id: "b-1",
 bookKey: "doc-hieu",
 bookLabel: "Đọc hiểu",
} satisfies BookmarkedTextbookGroup["lessons"][number];
const groups: readonly BookmarkedTextbookGroup[] = [
 { bookKey: "nhip-cau", bookLabel: "Nhịp cầu", lessons: [lessonA], totalVocabCount: 3 },
 { bookKey: "doc-hieu", bookLabel: "Đọc hiểu", lessons: [lessonB], totalVocabCount: 3 },
];
const allLessons = [lessonA, lessonB];

describe("parseSourceMode", () => {
 it("accepts known modes and falls back to bookmarked lessons", () => {
  expect(parseSourceMode("it-quick")).toBe("it-quick");
  expect(parseSourceMode("custom-vault")).toBe("custom-vault");
  expect(parseSourceMode("lessons")).toBe("lessons");
  expect(parseSourceMode("unknown")).toBe("bookmarked-lessons");
 });
});

describe("selectBookmarkedLessons", () => {
 it("returns every lesson for 'all' and unknown selections", () => {
  expect(selectBookmarkedLessons("all", groups, allLessons)).toBe(allLessons);
  expect(selectBookmarkedLessons("other", groups, allLessons)).toBe(allLessons);
 });

 it("narrows to a book or a single lesson, falling back to all when missing", () => {
  expect(selectBookmarkedLessons("book:doc-hieu", groups, allLessons)).toEqual([lessonB]);
  expect(selectBookmarkedLessons("book:missing", groups, allLessons)).toBe(allLessons);
  expect(selectBookmarkedLessons("lesson:a-1", groups, allLessons)).toEqual([lessonA]);
  expect(selectBookmarkedLessons("lesson:missing", groups, allLessons)).toBe(allLessons);
 });
});

describe("buildItQuickBundle", () => {
 const corpus = getItWebVocabCorpus();

 it("labels preset decks and falls back to core20 for an unknown preset", () => {
  expect(buildItQuickBundle("preset:core20", corpus, {}).title).toBe(
   "IT / Làm Web · 20 từ cốt lõi ngày đầu",
  );
  expect(buildItQuickBundle("preset:bogus", corpus, {}).title).toBe(
   "IT / Làm Web · 20 từ cốt lõi ngày đầu",
  );
 });

 it("builds a single-group deck labelled by the group", () => {
  const group = corpus.groups[0];
  if (!group) throw new Error("IT corpus has no groups");
  const bundle = buildItQuickBundle(`group:${group.id}`, corpus, {});
  expect(bundle.title).toBe(`IT / Làm Web · ${group.label}`);
  expect(bundle.vocabItems).toHaveLength(group.items.length);
  expect(bundle.grammarItems).toEqual([]);
 });
});

describe("buildCustomVaultBundle", () => {
 it("returns an empty private-vault deck for no custom words", () => {
  expect(buildCustomVaultBundle([])).toEqual({
   title: "Từ của bạn",
   vocabItems: [],
   sentenceDictationItems: [],
   grammarItems: [],
   practiceItems: [],
  });
 });
});

describe("describeBookmarkedScope", () => {
 it("names the checked lessons as the compact selector scope", () => {
  expect(describeBookmarkedScope(allLessons, groups, allLessons)).toBe("all");
  expect(describeBookmarkedScope([lessonB], groups, allLessons)).toBe("lesson:b-1");
  expect(describeBookmarkedScope([], groups, allLessons)).toBe("custom");
 });

 it("recognises a whole book and round-trips through selectBookmarkedLessons", () => {
  const lessonA2 = { ...lessonA, id: "a-2", number: 2 };
  const bookGroups: readonly BookmarkedTextbookGroup[] = [
   { ...groups[0], lessons: [lessonA, lessonA2], totalVocabCount: 6 },
   { bookKey: "doc-hieu", bookLabel: "Đọc hiểu", lessons: [lessonB], totalVocabCount: 3 },
  ];
  const lessons = [lessonA, lessonA2, lessonB];
  const scope = describeBookmarkedScope([lessonA, lessonA2], bookGroups, lessons);
  expect(scope).toBe("book:nhip-cau");
  expect(selectBookmarkedLessons(scope, bookGroups, lessons)).toEqual([lessonA, lessonA2]);
 });
});

describe("stripLessonNumberPrefix", () => {
 it("drops the repeated lesson number and keeps the lesson's own title", () => {
  expect(stripLessonNumberPrefix("BÀI 1: 开户汇款")).toBe("开户汇款");
  expect(stripLessonNumberPrefix("Bài 12 · 租金可以再便宜一点儿吗？")).toBe(
   "租金可以再便宜一点儿吗？",
  );
  expect(stripLessonNumberPrefix("开户汇款")).toBe("开户汇款");
 });
});

describe("filterHubVocab", () => {
 const words = [
  { hanzi: "开户", lessonId: "a-1" },
  { hanzi: "汇款", lessonId: "a-1" },
  { hanzi: "护照", lessonId: "b-1" },
 ];
 const graded = { slow: 0, hints: 0, confused: 0, missedChars: "", updatedAt: 1 };
 // One wrong answer makes a word weak; four wrong answers while still weak make it hard.
 const weaknessMap: VocabWeaknessMap = {
  开户: { ...graded, score: 1, wrong: 0, seen: 3 },
  汇款: { ...graded, score: 2, wrong: 1, seen: 1 },
  护照: { ...graded, score: 8, wrong: 4, seen: 4 },
 };

 it("keeps every word for 'all' and narrows to one lesson", () => {
  expect(filterHubVocab(words, "all", weaknessMap)).toBe(words);
  expect(filterHubVocab(words, "lesson:b-1", weaknessMap).map((word) => word.hanzi)).toEqual([
   "护照",
  ]);
 });

 it("uses the silent grading for weak and hard words", () => {
  expect(filterHubVocab(words, "weak", weaknessMap).map((word) => word.hanzi)).toEqual([
   "汇款",
   "护照",
  ]);
  expect(filterHubVocab(words, "hard", weaknessMap).map((word) => word.hanzi)).toEqual(["护照"]);
 });
});
