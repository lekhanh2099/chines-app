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
 "4b7ed3b961b95d33d2ebf8bd522262a240711327a9d6c3cf8be0737334e761c4",
 "6e95701682eabb3ff851eda09f94a2c9c74f76b9ce5f41fd3ddfe08848782eea",
 "1964b05fa9ad2ec9d8e56c14adc18bcad274287684993867278b5f5b2ff16cdb",
 "8a57e5fc984747963addcca02bb31eb006366d8722a2f4aac4fddea921ce6f37",
 "8763f8201b2b0af4f6976ddca920e4d942abf191d26c3aaf9e7e742a9632296b",
 "6b5ef741e56b259efc518d1eebe6d0a465d32b430d21341626250d51d799cbe8",
 "59e851349fa84481856a5a4c55e329df517b290c50cb36becbcb20f36ee215a0",
 "4349780fce59c3f9b2ab6f4d06ce5dce347a2f91a2404526d25a5ffb11f6e982",
 "4ae58c94823269b3e86a9e51b0dc80141c5b36ba778b4eedecbf89f110d40597",
 "ef705436a245791ccc71a65befd57598adf1fd01fd27b967cda68e9f0ec13bce",
 "1744163892fe3251bfdffd6968ec5cbb6a4fc860660fc781a48affc73f58d0c0",
 "6c07f2994e35bb3641fb1bbb6e7eca885c420af05d6722c94df9007f5655431d",
 "7b2a409f77af64b331abac04de888957e3e3b36d0a7459f1611060f4325d971c",
 "ae29daf5fbad8e83514540b0a4711483f993b400e370714d9864fc08abcbf628",
 "2fa3cf92b42e4a07df83bf3a66645191567a21027e2914ef74ba42ce61f5d93b",
 "8f168306c7144bde15779d8ef305b92f43d4761297bbfe69de2565f63afef2c8",
 "f3d9a63af8cc2794eaba827aa376030ffcd59f9e4b09c2849f6040c1406d353b",
 "632d58fc8e2f3096e5abcafff13659d98b29b02d294ccb9f745b5af4b7877e07",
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
   readingLessons.map((lesson) =>
    createHash("sha256")
     .update(JSON.stringify({ sections: lesson.sections, vocab: lesson.vocab }))
     .digest("hex"),
   ),
  ).toEqual(reviewedPayloadHashes);
 });
});
