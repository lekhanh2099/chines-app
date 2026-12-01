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
   13, 30,
  ]);
 });

 it("resolves a requested scenario with its lesson materials", () => {
  const selection = getSpeakingDrillSelection("b2-c1");

  expect(selection.bookId).toBe("trung-cap");
  expect(selection.lesson).toMatchObject({ id: "b2", no: 2, title: "健康第一" });
  expect(selection.lesson.vocab.length).toBeGreaterThan(0);
  expect(selection.topic.v1Lines).toEqual([]);
  expect(selection.topic.changes).toEqual([]);
 });

 it("falls back to the first scenario for an unknown id", () => {
  expect(getSpeakingDrillSelection("missing").topic.id).toBe("gt-b3-c1");
 });

 it("pages through scenarios within one book only", () => {
  const [firstBook, secondBook] = getSpeakingDrillsCatalog();
  const lastTopic = firstBook.lessons.at(-1)?.topics.at(-1)?.id ?? "";

  expect(adjacentSpeakingDrillTopics(firstBook, "gt-b3-c1").previous).toEqual([]);
  expect(adjacentSpeakingDrillTopics(firstBook, "gt-b3-c1").next[0]?.id).toBe("gt-b3-c2");
  expect(adjacentSpeakingDrillTopics(firstBook, lastTopic).next).toEqual([]);
  expect(adjacentSpeakingDrillTopics(secondBook, "b2-q3").previous[0]?.id).toBe("b2-c1");
 });

 it("maps the chosen version onto valid Reader dialogue turns", () => {
  const selection = getSpeakingDrillSelection("gt-b3-c1");
  const v1 = buildSpeakingDrillReaderDocument(selection, "v1");
  const v2 = buildSpeakingDrillReaderDocument(selection, "v2");

  expect(readerDocumentSchema.safeParse(v1).success).toBe(true);
  expect(v1.segments.map((segment) => segment.zh)).toEqual(
   selection.topic.v1Lines.map((line) => line.zh),
  );
  expect(v2.segments[1]).toMatchObject({
   kind: "dialogue-turn",
   zh: selection.topic.v2Lines[1]?.zh,
   speaker: { label: "阮小兰" },
  });
  expect(v2.segments.map((segment) => segment.speaker?.id)).toEqual(
   selection.topic.v2Lines.map((line) => line.role),
  );
 });

 it("builds the Doubao payload from the shared prompt and the chosen version", () => {
  const selection = getSpeakingDrillSelection("b2-c1");
  const text = buildDoubaoPracticeText(selection, selection.topic.v2Lines);

  expect(text.startsWith(selection.generalPrompt)).toBe(true);
  expect(text).toContain(`【第2课 · 情景1】${selection.topic.question}\n开始对话\n[01] 林悦 ｜`);
  expect(text).toContain(`[02] 周宇 ｜${selection.topic.v2Lines[1]?.zh}`);
  expect(text.endsWith("\n结束对话")).toBe(true);
 });

 it("keeps all slide questions verbatim and tags the questions inferred for practice", () => {
  const [, book] = getSpeakingDrillsCatalog();
  const catalogTopics = book.lessons.flatMap((lesson) => lesson.topics);
  const confirmedQuestions = catalogTopics
   .filter((topic) => !topic.isReference)
   .map(({ id }) => getSpeakingDrillSelection(id).topic.question);
  expect(confirmedQuestions).toEqual([
   "怎么才能保持健康？",
   "身体不舒服时去看医生吗？",
   "很多人生病了但不吃药，相信自然会恢复",
   "你选择哪一种锻炼？",
   "你相信补药吗？",
   "有人送补药，你会吃吗？",
   "天然的补药和补药片你怎么选？",
   "你喜欢吃什么样的饭菜？",
   "介绍一下你的口味。",
   "你会做饭吗？介绍你的拿手菜。",
   "介绍你家的饮食习惯。",
   "介绍一个国家／地区一般人的饮食习惯。",
   "请客时，怎么点菜？",
   "女生都认为男生应该付钱，你怎么看？",
   "参加朋友的婚礼怎么送礼？",
   "送礼时有什么禁忌的吗？",
   "去看朋友应该带什么礼物？",
   "说一下你的购物习惯。",
   "你喜欢买二手货吗？为什么",
   "便宜的但质量一般和贵的但质量好，你会怎么选？",
   "你想买东西，你会请谁来参谋？",
   "遇到问题时，你会找谁来帮忙？",
  ]);
  expect(catalogTopics.filter((topic) => topic.isReference).map((topic) => topic.id)).toEqual([
   "b2-q4",
   "b5-c2",
   "b7-c1",
   "b7-c2",
   "b8-c1",
   "b8-c2",
   "b9-c1",
   "b9-c2",
  ]);

  for (const entry of catalogTopics) {
   const selection = getSpeakingDrillSelection(entry.id);
   const { topic } = selection;
   const document = buildSpeakingDrillReaderDocument(selection, "v2");
   expect(topic.isReference).toBe(entry.isReference);
   expect(topic.v1Lines).toEqual([]);
   expect(topic.changes).toEqual([]);
   expect(topic.v2Lines.every(({ pinyin, vi }) => pinyin && vi)).toBe(true);
   expect(new Set(topic.v2Lines.map(({ role }) => role)).size).toBe(2);
   expect(document.segments.map((segment) => segment.zh)).toEqual(
    topic.v2Lines.map(({ zh }) => zh),
   );
   expect(readerDocumentSchema.safeParse(document).success).toBe(true);
  }
 });

 it("loads all 13 communication scenarios with named turns and bilingual study text", () => {
  const [book] = getSpeakingDrillsCatalog();
  const topics = book.lessons.flatMap((lesson) => lesson.topics);

  for (const { id } of topics) {
   const selection = getSpeakingDrillSelection(id);
   const { outline, v1Lines, v2Lines } = selection.topic;
   const names = v2Lines.slice(0, 2).map((line) => line.role);
   const reader = buildSpeakingDrillReaderDocument(selection, "v2");
   const text = buildDoubaoPracticeText(selection, v2Lines);

   expect(new Set(names).size).toBe(2);
   expect(outline).toContain("Bối cảnh");
   for (const name of names) {
    expect(name).toMatch(/^\p{Script=Han}+$/u);
    expect(outline).toContain(name);
   }
   expect(v1Lines.map((line) => line.role)).toEqual(
    v1Lines.map((_, index) => (index % 2 === 0 ? "A" : "B")),
   );
   expect(v2Lines.map((line) => line.role)).toEqual(v2Lines.map((_, index) => names[index % 2]));
   expect(v2Lines.every((line) => line.pinyin && line.vi)).toBe(true);
   expect(readerDocumentSchema.safeParse(reader).success).toBe(true);
   expect(reader.segments.map((segment) => segment.speaker?.label)).toEqual(
    v2Lines.map((line) => line.role),
   );
   expect(text).toContain("[编号] 角色名 ｜台词");
   expect(text).toContain(`\n开始对话\n[01] ${names[0]} ｜`);
   expect(text).toContain(`\n[02] ${names[1]} ｜`);
  }
 });
});
