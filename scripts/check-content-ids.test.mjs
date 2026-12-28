import { describe, expect, it } from "vitest";

import { contentTexts, findBrokenIds, newExceptions } from "./check-content-ids.mjs";
import { fillContentWords } from "./content-words.mjs";

const LINES = [
 "她昨天下午去图书馆借了两本书。",
 "我们一边喝茶，一边聊天儿。",
 "这件事情让大家感到非常意外。",
 "他把钥匙忘在办公室里了。",
];

/** A lesson whose block ids are positional, like the imported textbooks. */
function lesson(lines, idOf = (index) => `lesson-01-block-${index + 1}`) {
 return {
  id: "lesson-01",
  title: "第一课",
  sections: [
   {
    id: "lesson-01-section-1",
    title: "练习",
    blocks: lines.map((text, index) => ({
     id: idOf(index),
     type: "paragraph",
     text,
     rows: [],
    })),
   },
  ],
 };
}

const brokenIds = (before, after, exceptions) =>
 findBrokenIds(contentTexts(before), contentTexts(after), exceptions).map((item) => item.id);

describe("content id check", () => {
 it("rejects a line inserted by renumbering the ones after it", () => {
  const inserted = [LINES[0], "新加的一句话。", ...LINES.slice(1)];

  const broken = findBrokenIds(contentTexts(lesson(LINES)), contentTexts(lesson(inserted)));

  expect(broken.map((item) => item.id)).toEqual([
   "lesson-01-block-2",
   "lesson-01-block-3",
   "lesson-01-block-4",
  ]);
  expect(broken[0]).toMatchObject({ now: "新加的一句话。", movedTo: "lesson-01-block-3" });
 });

 it("accepts the same line when it gets an id of its own", () => {
  const inserted = [LINES[0], "新加的一句话。", ...LINES.slice(1)];
  const ids = [1, "1a", 2, 3, 4];

  expect(
   brokenIds(
    lesson(LINES),
    lesson(inserted, (index) => `lesson-01-block-${ids[index]}`),
   ),
  ).toEqual([]);
 });

 it("rejects a removed id, even when the text is still in the lesson", () => {
  expect(
   brokenIds(
    lesson(LINES),
    lesson(LINES, (index) => (index === 2 ? "renamed" : `lesson-01-block-${index + 1}`)),
   ),
  ).toEqual(["lesson-01-block-3"]);
 });

 it("rejects two exchanged questions that look almost the same", () => {
  const drills = ["我比他高一点儿。", "他比我高一点儿。"];

  expect(brokenIds(lesson(drills), lesson(drills.toReversed()))).toEqual([
   "lesson-01-block-1",
   "lesson-01-block-2",
  ]);
 });

 it("accepts corrections, new translations and punctuation", () => {
  const corrected = lesson([
   "她昨天下午去图书馆借了三本书。",
   "我们一边喝茶,一边聊天。",
   ...LINES.slice(2),
  ]);
  corrected.sections[0].blocks[2].translation = "Chuyện này khiến mọi người rất bất ngờ.";

  expect(brokenIds(lesson(LINES), corrected)).toEqual([]);
 });

 it("compares table rows and items without Chinese text", () => {
  const table = (rows, note) => [
   { id: "table", type: "table", text: "", rows },
   { id: "note", type: "paragraph", text: note, rows: [] },
  ];
  const before = table([["生词", "意思"]], "Trọng tâm: câu có bổ ngữ chỉ kết quả");

  expect(
   brokenIds(before, table([["语法", "例句"]], "Hãy nghe đoạn văn rồi trả lời câu hỏi")),
  ).toEqual(["table", "note"]);
  expect(
   brokenIds(
    before,
    table(
     [
      ["生词", "意思"],
      ["茶", "trà"],
     ],
     "Trọng tâm: câu có bổ ngữ kết quả",
    ),
   ),
  ).toEqual([]);
 });

 it("compares a word a lesson names by id as the word learners see", () => {
  const words = [
   { id: "注册", hanzi: "注册", pinyin: "zhùcè", hanviet: "chú sách" },
   { id: "登记", hanzi: "登记", pinyin: "dēngjì", hanviet: "đăng ký" },
  ];
  const bookWith = (row) => ({
   lessons: [{ id: "lesson-01", vocab: [{ id: "lesson-01-vocab-1", ...row, meaning: "ghi tên" }] }],
  });
  const written = bookWith({ hanzi: "注册", pinyin: "zhù cè", hanviet: "chú sát" });

  expect(brokenIds(written, fillContentWords(bookWith({ word: "注册" }), words))).toEqual([]);
  expect(brokenIds(written, fillContentWords(bookWith({ word: "登记" }), words))).toEqual([
   "lesson-01-vocab-1",
  ]);
 });

 it("lets a listed exception through, for one id or a whole group", () => {
  const exceptions = (id) => [{ id, reason: "The lesson was replaced." }];
  const before = lesson(LINES);
  const after = lesson(LINES.slice(0, 2));

  expect(brokenIds(before, after, exceptions("lesson-01-block-3"))).toEqual(["lesson-01-block-4"]);
  expect(brokenIds(before, after, exceptions("lesson-01-block-*"))).toEqual([]);
 });

 it("ignores exceptions of an earlier change and refuses one without a reason", () => {
  const old = { id: "lesson-01-block-3", reason: "Removed in March." };
  const added = { id: "lesson-02-*", reason: "Replaced by the second edition." };

  expect(newExceptions([old, added], [old])).toEqual([added]);
  expect(() => newExceptions([{ id: "lesson-01-block-3", reason: " " }], [])).toThrow("reason");
 });
});
