import { describe, expect, it, vi } from "vitest";

vi.mock("server-only", () => ({}));

import { readerDocumentSchema } from "@/features/reader/model/reader.schemas";

import {
 getSpeakingDrillSelection,
 getSpeakingDrillsCatalog,
} from "./speaking-drills-content.server";
import { buildSpeakingDrillReaderDocument } from "./speaking-drills-reader.adapter";
import { adjacentSpeakingDrillTopics, buildDoubaoPracticeText } from "./speaking-drills-utils";

describe("Doubao speaking drills content", () => {
 it("lists both imported books with every scenario", () => {
  const catalog = getSpeakingDrillsCatalog();

  expect(catalog.map((book) => book.id)).toEqual(["giao-trinh", "trung-cap"]);
  expect(catalog.map((book) => book.lessons.flatMap((lesson) => lesson.topics).length)).toEqual([
   6, 5,
  ]);
 });

 it("resolves a requested scenario with its lesson materials", () => {
  const selection = getSpeakingDrillSelection("b2-c1");

  expect(selection.bookId).toBe("trung-cap");
  expect(selection.lesson).toMatchObject({ id: "b2", no: 2, title: "健康第一" });
  expect(selection.lesson.vocab.length).toBeGreaterThan(0);
  expect(selection.topic.v1Lines).toEqual([]);
  expect(selection.topic.changes).toEqual([]);
  expect(selection.topic.context).toContain("Khánh và Ngọc");
  expect(selection.topic.roles.map((entry) => entry.role)).toEqual(["Khánh", "Ngọc"]);
  expect(selection.topic.coveredQuestions.length).toBe(4);
 });

 it("falls back to the first scenario for an unknown id", () => {
  expect(getSpeakingDrillSelection("missing").topic.id).toBe("gt-b3-c1");
 });

 it("pages through scenarios within one book only", () => {
  const [firstBook, secondBook] = getSpeakingDrillsCatalog();
  const lastTopic = firstBook.lessons.at(-1)?.topics.at(-1)?.id ?? "";

  expect(adjacentSpeakingDrillTopics(firstBook, "gt-b3-c1").previous).toEqual([]);
  expect(adjacentSpeakingDrillTopics(firstBook, "gt-b3-c1").next[0]?.id).toBe("gt-b4-c1");
  expect(adjacentSpeakingDrillTopics(firstBook, lastTopic).next).toEqual([]);
  expect(adjacentSpeakingDrillTopics(secondBook, "b3-c1").previous[0]?.id).toBe("b2-c1");
 });

 it("maps the chosen version onto valid Reader dialogue turns", () => {
  const selection = getSpeakingDrillSelection("gt-b3-c1");
  const v2 = buildSpeakingDrillReaderDocument(selection, "v2");

  expect(readerDocumentSchema.safeParse(v2).success).toBe(true);
  expect(v2.segments[1]).toMatchObject({
   kind: "dialogue-turn",
   zh: selection.topic.v2Lines[1]?.zh,
   speaker: { label: "Ngọc" },
  });
  expect(v2.segments.map((segment) => segment.speaker?.id)).toEqual(
   selection.topic.v2Lines.map((line) => line.role),
  );
 });

 it("builds the Doubao payload from the shared prompt and the chosen version", () => {
  const selection = getSpeakingDrillSelection("b2-c1");
  const text = buildDoubaoPracticeText(selection, selection.topic.v2Lines);

  expect(text.startsWith(selection.generalPrompt)).toBe(true);
  expect(text).toContain(`【第2课 · 情景1】${selection.topic.question}\n开始对话\n[01] Khánh ｜`);
  expect(text).toContain(`[02] Ngọc ｜${selection.topic.v2Lines[1]?.zh}`);
  expect(text.endsWith("\n结束对话")).toBe(true);
 });

 it("loads all 5 official trung-cap exam themes (Lessons 2, 3, 5, 8) with Khánh-Ngọc roles and structured briefs", () => {
  const [, book] = getSpeakingDrillsCatalog();
  const catalogTopics = book.lessons.flatMap((lesson) => lesson.topics);

  expect(book.lessons.map((lesson) => lesson.id)).toEqual(["b2", "b3", "b5", "b8"]);
  expect(catalogTopics.filter((topic) => !topic.isReference).map((topic) => topic.id)).toEqual([
   "b2-c1",
   "b3-c1",
   "b5-c1",
   "b5-c2",
   "b8-c1",
  ]);
  expect(catalogTopics.filter((topic) => topic.isReference)).toEqual([]);

  const lesson8 = getSpeakingDrillSelection("b8-c1");
  expect(lesson8.topic.coveredQuestions).toEqual([
   "Câu 1: 空闲的时候你会做什么？ (Lúc rảnh rỗi bạn sẽ làm gì?)",
   "Câu 2: 周末你有什么打算？ (Cuối tuần bạn có dự định gì?)",
   "Câu 3: 节假日你有什么安排？ (Ngày lễ bạn có sắp xếp gì?)",
   "Câu 4: 明年的计划 (Kế hoạch năm tới)",
  ]);

  for (const entry of catalogTopics) {
   const selection = getSpeakingDrillSelection(entry.id);
   const { topic } = selection;
   const document = buildSpeakingDrillReaderDocument(selection, "v2");
   expect(topic.isReference).toBe(entry.isReference);
   expect(topic.v1Lines).toEqual([]);
   expect(topic.changes).toEqual([]);
   expect(topic.context.length).toBeGreaterThan(0);
   expect(topic.roles.map((role) => role.role)).toEqual(["Khánh", "Ngọc"]);
   expect(topic.coveredQuestions.length).toBeGreaterThanOrEqual(2);
   expect(topic.v2Lines.every(({ pinyin, vi }) => pinyin && vi)).toBe(true);
   expect(topic.v2Lines.map(({ role }) => role)).toEqual(
    topic.v2Lines.map((_, index) => (index % 2 === 0 ? "Khánh" : "Ngọc")),
   );
   expect(document.segments.map((segment) => segment.zh)).toEqual(
    topic.v2Lines.map(({ zh }) => zh),
   );
   expect(readerDocumentSchema.safeParse(document).success).toBe(true);
  }
 });

 it("loads all 6 consolidated communication themes with Khánh-Ngọc roles and structured briefs", () => {
  const [book] = getSpeakingDrillsCatalog();
  const topics = book.lessons.flatMap((lesson) => lesson.topics);

  expect(topics.map((topic) => topic.id)).toEqual([
   "gt-b3-c1",
   "gt-b4-c1",
   "gt-b4-c2",
   "gt-b10-c1",
   "gt-b12-c1",
   "gt-b17-c1",
  ]);

  for (const { id } of topics) {
   const selection = getSpeakingDrillSelection(id);
   const { context, coveredQuestions, roles, v1Lines, v2Lines } = selection.topic;
   const reader = buildSpeakingDrillReaderDocument(selection, "v2");
   const text = buildDoubaoPracticeText(selection, v2Lines);

   expect(v1Lines).toEqual([]);
   expect(context.length).toBeGreaterThan(0);
   expect(roles.map((entry) => entry.role)).toEqual(["Khánh", "Ngọc"]);
   expect(coveredQuestions.length).toBeGreaterThanOrEqual(1);
   expect(v2Lines.map((line) => line.role)).toEqual(
    v2Lines.map((_, index) => (index % 2 === 0 ? "Khánh" : "Ngọc")),
   );
   expect(v2Lines.every((line) => line.pinyin && line.vi)).toBe(true);
   expect(readerDocumentSchema.safeParse(reader).success).toBe(true);
   expect(reader.segments.map((segment) => segment.speaker?.label)).toEqual(
    v2Lines.map((line) => line.role),
   );
   expect(text).toContain("[编号] 角色名 ｜台词");
   expect(text).toContain("\n开始对话\n[01] Khánh ｜");
   expect(text).toContain("\n[02] Ngọc ｜");
  }
 });
});
