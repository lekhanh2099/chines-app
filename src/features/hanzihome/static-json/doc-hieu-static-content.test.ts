import { createHash } from "node:crypto";
import { describe, expect, it } from "vitest";

import {
 parsePracticeExerciseItem,
 splitBusinessChineseExercise,
} from "../components/business-chinese/business-chinese-study-utils";
import { getTextbookCatalog, getTextbookLesson } from "./business-chinese-static-content";

const readingLessons = Array.from({ length: 18 }, (_, index) => {
 const lesson = getTextbookLesson("doc-hieu", index + 1);
 if (!lesson) throw new Error(`Expected reading comprehension unit ${index + 1}.`);
 return lesson;
});

const reviewedPayloadHashes = [
 "022b5ecaaa855bc6c80753ceafdbcd00b6fb08caa1039b3ff3b0bcb0a12040f0",
 "9adb3030df72d8df106fc18e31505edefca972f7908c30a6e4e1ea0dcbb8c65f",
 "31fd1fc18f1ba416bbff1b4d968048742068050f1dda1a5b50af50a218f1318e",
 "164697de935011481a5f3cf29fdd52d63e9619fa03794f6dfb0de4427a07e99c",
 "019d8f37733be2ac0f510f4786260b1e275d08f13b83bbad7452deb89d49ae71",
 "55c012ef7e1e2fc7edc8c55d2efda62fa2876d86490cada33748cdf92740d1d4",
 "e1dce66522bcaba79ff908bce6e098cef65c5cf4419cdb6f84b7b09abf563618",
 "58bafa3366e3334be645f3ece6fe877fb8b899fbabce70eca89f32a2bcbdfb93",
 "151ac3ec455ba5d2c3b43558803906f71562eef3c98ace1b08f05e56232c4082",
 "93e27acdf91679a0f1d7eb74ab5a796aa89c9998f330c09c882eed6385192a75",
 "381da467375ac7fd302447387722ad34494fe6347d708c85744470d1006121c7",
 "e100958fde1dea1878ed345c971a4bda08352232b7a99d3a011f5d8467f83236",
 "9e361157fc182328dc629a14ce9dcb7e6603248ca40230de41f49b71ad829eb3",
 "2705647dba6a4fa287894faaf0687dad1cf26d44293eb8bb1d7f121372e6e230",
 "929d41f840153195a42f7cc1dc933914739ce4a08b2addfbca3a25052e50ec59",
 "167e1561a0b825aed8ccf59874e81714ca8d4c61f51811d0184e93477a9c3ddd",
 "ac0ced4ff9b7fde6f86d620e9a38e4b4b76e8ff0b0d745f5867c7734cf60f05f",
 "d4ec2b9ed2dafa4e37972488d94b48f4a0736519647cdee60d0f9e5867dfd7bc",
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
   hanviet: "Bạch thiên",
   meaning: "ban ngày",
   pos: "",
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
   readingLessons.map((lesson) =>
    createHash("sha256")
     .update(JSON.stringify({ sections: lesson.sections, vocab: lesson.vocab }))
     .digest("hex"),
   ),
  ).toEqual(reviewedPayloadHashes);
 });
});
