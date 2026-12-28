import { createHash } from "node:crypto";
import { describe, expect, it } from "vitest";

import {
 parsePracticeExerciseItem,
 splitBusinessChineseExercise,
} from "../components/business-chinese/business-chinese-study-utils";
import { getTextbookCatalog, getTextbookLesson } from "./business-chinese-static-content";
import readingComprehensionSeed from "./doc-hieu.json";
import { textbookBookSourceSchema } from "./textbook-source";

const readingLessons = Array.from({ length: 18 }, (_, index) => {
 const lesson = getTextbookLesson("doc-hieu", index + 1);
 if (!lesson) throw new Error(`Expected reading comprehension unit ${index + 1}.`);
 return lesson;
});

/**
 * The lessons as their file has them: which word stands where and what it means there. How a word is
 * written and read belongs to words.json and may be corrected there without changing a lesson.
 */
const sourceLessons = textbookBookSourceSchema.parse(readingComprehensionSeed).lessons;

const reviewedPayloadHashes = [
 "d0637941cf053b69465803324aaa329d6def0947200fbd0a4a4e9422507dbca9",
 "ab76bce2b965a06d7b429774bcf203f462a6a1431c6a6d92e07ca77fb1d23f7f",
 "4e6e86c04abcbb93da573a9108bd8d417455eab6edac78da5b9dc7c1691bd145",
 "c35f71840c8aebe04c0db89eb1a9086be54ab649848bd53b598fe981e30f6d11",
 "83788b753a4cc086026ffc4f5331a376a11dc77bf1d80d324335312e1b96d8d8",
 "de7ae1f48604c1c3aa2f79ca84d9e65a7a4f27a01c320c262c5ffd125f925c07",
 "37b08a7ccec23a0a1d201743d0eab526ab86e3bf786d6faf05b412bfdf5d7231",
 "33421a60ab344a1c6146836763bc071272463d508bdf30be53b24ecd3905a7e0",
 "d6e518d766a44d3d879ded76fd38c9ead6083bf609901f165e118889babfadd9",
 "8eaf8c83e523771fedb7a0098b5c941afbe540d8c73fe5e07f7ea5ae26a9d76c",
 "780fe66526336523b8ff3027cabff6d23f41fd8b45f845cbc18cc532223a7e60",
 "51742aa0dce99d21dc3ca0826c7304fb24a839a63a9c669f189c5f2914d5b79f",
 "87048ad916ec18b7ec946886d6f0c3537999acd497884fceaca5f52eed35f2ce",
 "13952d968d8c1ceaa9c7b992ea934c69ee071f4f74e7270ff332c4f288cf1ec8",
 "261a007f93d8663fa4e3f6935bc2a4135aa2aa36a626f238d1d404a2f4992cf5",
 "13474f273b7a1ef361984c12da02b3253d6227bca2b3efb676f0729328b653f6",
 "066022641aa71e39d2a5117fd3e00757de5ce209d9c7244338e80fd23f42a0ec",
 "fb6dcd3fe29327eeb31d396e97061dabacceec42f63fe5716d6250281bcdc5c6",
];

describe("Đọc hiểu static content", () => {
 it("keeps all eighteen units, seventy-three articles, and the Excel vocabulary inventory", () => {
  expect(getTextbookCatalog().find((book) => book.key === "doc-hieu")?.lessons).toHaveLength(18);
  expect(
   readingLessons.map(
    (lesson) => lesson.sections.filter((section) => section.category === "text").length,
   ),
  ).toEqual([5, 4, 4, 4, 4, 4, 4, 4, 4, 4, 4, 4, 4, 4, 4, 4, 4, 4]);
  expect(readingLessons.map((lesson) => lesson.vocab.length)).toEqual([
   49, 58, 80, 78, 66, 67, 79, 80, 79, 51, 50, 52, 59, 61, 84, 94, 76, 77,
  ]);
  const sections = readingLessons.flatMap((lesson) => lesson.sections);
  const blocks = sections.flatMap((section) => section.blocks);
  const vocabulary = readingLessons.flatMap((lesson) => lesson.vocab);
  expect(sections).toHaveLength(165);
  expect(blocks).toHaveLength(2251);
  expect(vocabulary).toHaveLength(1240);
  const ids = [...readingLessons, ...sections, ...blocks, ...vocabulary].map((node) => node.id);
  expect(new Set(ids).size).toBe(ids.length);
 });

 it("uses the same spreadsheet rows for the vocabulary list and its complete article-labelled table", () => {
  for (const lesson of readingLessons) {
   const table = lesson.sections.find((section) => section.category === "vocab")?.blocks[0];
   expect(table?.rows[0]).toEqual([
    "Tên bài",
    "Nghĩa tên bài",
    "STT",
    "Từ",
    "Pinyin",
    "Từ loại",
    "Hán Việt",
    "Nghĩa",
   ]);
   expect(table?.rows.slice(1).map((row) => row.slice(3))).toEqual(
    lesson.vocab.map((word) => [word.hanzi, word.pinyin, word.pos, word.hanviet, word.meaning]),
   );
   expect(table?.rows.slice(1).every((row) => row[0].length > 0 && row[1].length > 0)).toBe(true);
  }
  expect(readingLessons[0].vocab[0]).toMatchObject({
   hanzi: "白天",
   pinyin: "báitiān",
   hanviet: "bạch thiên",
   meaning: "ban ngày",
   pos: "名",
   traditional: "",
  });
 });

 it("preserves aligned meanings, untranslated notes, and both numeric tuition tables", () => {
  const textBlocks = readingLessons.flatMap((lesson) =>
   lesson.sections
    .filter((section) => section.category === "text")
    .flatMap((section) => section.blocks),
  );
  expect(textBlocks).toHaveLength(418);
  expect(textBlocks.every((block) => typeof block.translation === "string")).toBe(true);
  expect(textBlocks.filter((block) => block.translation)).toHaveLength(415);
  expect(textBlocks.filter((block) => block.translation === "").map((block) => block.text)).toEqual(
   ["注释：", "大专：大学专科的简称，一般学习时间是2～3年。", "函照：信件和照片。"],
  );
  const taibai = readingLessons[10].sections.find(
   (section) => section.id === "doc-hieu-unit-11-article-01-text",
  );
  expect(taibai?.blocks).toHaveLength(1);
  expect(taibai?.blocks[0].translation?.split("\n\n")).toHaveLength(4);
  const fees = readingLessons[0].sections.find(
   (section) => section.id === "doc-hieu-unit-01-article-04-fees",
  );
  expect(fees?.category).toBe("overview");
  expect(fees?.blocks.map((block) => block.rows)).toEqual([
   [
    ["四周", "八周", "十二周", "一学期", "一学年"],
    ["$420", "$760", "$920", "$1300", "$2300"],
   ],
   [
    ["4 tuần", "8 tuần", "12 tuần", "1 học kỳ", "1 năm"],
    ["420", "760", "920", "1300", "2300"],
   ],
  ]);
 });

 it("separates all annotated answers from prompts and marks answer-bearing table columns", () => {
  const practice = readingLessons.flatMap((lesson) =>
   lesson.sections
    .filter((section) => section.category === "practice")
    .flatMap((section) => section.blocks),
  );
  const exercises = practice.filter(
   (block) => block.type === "paragraph" && block.text.includes("→"),
  );
  expect(exercises).toHaveLength(1564);
  for (const block of exercises) {
   const separator = block.text.indexOf("→");
   expect(block.text.slice(0, separator)).not.toMatch(/[✓✔✅❌]|Đáp án/iu);
   expect(block.text.slice(separator + 1).trim().length).toBeGreaterThan(0);
  }
  const tables = practice.filter((block) => block.type === "table");
  expect(tables).toHaveLength(6);
  expect(tables.every((block) => block.answerColumnIndexes?.length && block.text.length)).toBe(
   true,
  );
  for (const table of tables) {
   expect(practice.filter((block) => block.text === table.text)).toEqual([table]);
  }
  expect(
   tables.find((block) => block.id === "doc-hieu-unit-08-article-01-practice-block-211")
    ?.answerColumnIndexes,
  ).toEqual([2, 3]);
  expect(
   exercises.find((block) => block.id === "doc-hieu-unit-02-article-01-practice-block-193")?.text,
  ).toBe("她去 ____ 给公婆买礼物。 → 她去 超市 给公婆买礼物。");
 });

 it("renders each existing multiple-choice key as a selectable choice across all units", () => {
  const exercises = readingLessons.flatMap((lesson) =>
   lesson.sections
    .filter((section) => section.category === "practice")
    .flatMap((section) => section.blocks),
  );
  const choices = exercises.filter((block) => {
   if (!block.text.includes("→")) return false;
   const { prompt } = splitBusinessChineseExercise(block.text);
   return /(?:^|\s)A[.．、]/u.test(prompt) && /(?:^|\s)B[.．、]/u.test(prompt);
  });
  expect(choices).toHaveLength(746);
  for (const block of choices) {
   const { prompt, answer } = splitBusinessChineseExercise(block.text);
   const parsed = parsePracticeExerciseItem(prompt, answer);
   expect(
    parsed.choices.some((choice) => choice.key === parsed.correctChoice),
    block.id,
   ).toBe(true);
  }
 });

 it("keeps both matching word banks visible while hiding the key", () => {
  const tables = readingLessons.flatMap((lesson) =>
   lesson.sections.flatMap((section) =>
    section.blocks.filter((block) => block.rows[0]?.[2] === "Gợi ý nối"),
   ),
  );
  expect(tables).toHaveLength(3);
  for (const table of tables) {
   const rows = table.rows.slice(1);
   expect(table.answerColumnIndexes).toEqual([2, 3]);
   expect(rows.map((row) => row[1]).toSorted()).toEqual(rows.map((row) => row[2]).toSorted());
   expect(rows.every((row) => row[0] && row[1] && row[2] && row[3] && row[1] !== row[2])).toBe(
    true,
   );
  }
 });

 it("includes every cooking step in the Unit 9 ordering prompt and answer", () => {
  const steps = readingLessons[8].sections
   .flatMap((section) => section.blocks)
   .find((block) => block.text.startsWith("① 撒上花椒粉"));
  if (!steps) throw new Error("Expected the Unit 9 cooking exercise.");
  const { prompt, answer } = splitBusinessChineseExercise(steps.text);
  expect(prompt).toContain("② 豆腐切成方块");
  expect(answer).toContain("⑥ → ② → ④");
 });

 it("excludes export progress chatter but retains the source's incomplete-exercise notice", () => {
  const serialized = JSON.stringify(readingLessons);
  expect(serialized).not.toContain("Đã xong toàn bộ");
  expect(serialized).not.toContain("Bạn muốn tiếp Unit");
  expect(serialized).not.toContain("Chúc mừng! Bạn đã hoàn thành");
  expect(serialized).not.toContain("Chưa học");
  expect(serialized).not.toContain("Mức nhớ");
  expect(serialized).toContain("Do sách scan có thể bị lỗi một phần");
 });

 it("locks the ordered reviewed source and spreadsheet payload for every unit", () => {
  expect(
   sourceLessons.map((lesson) =>
    createHash("sha256")
     .update(JSON.stringify({ sections: lesson.sections, vocab: lesson.vocab }))
     .digest("hex"),
   ),
  ).toEqual(reviewedPayloadHashes);
 });
});
