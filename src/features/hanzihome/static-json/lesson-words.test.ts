import { describe, expect, it } from "vitest";

import { fillLessonWords, fillWordColumns, placeWords, wordsOfPlace } from "./lesson-words";
import type { StoreWord } from "./textbook-catalog";
import type { TextbookLessonSource } from "./textbook-source";

const storeWord = (id: string, pinyin: string, hanviet: string, traditional = ""): StoreWord => ({
 id,
 hanzi: id.split(" ").at(0) ?? "",
 traditional,
 pinyin,
 hanviet,
});
const store = new Map(
 [
  storeWord("注册", "zhùcè", "chú sách", "註冊"),
  storeWord("分", "fēn", "phân"),
  storeWord("分 fèn", "fèn", "phận"),
 ].map((word) => [word.id, word]),
);

const lessonSource: TextbookLessonSource = {
 id: "lesson",
 bookKey: "nhip-cau",
 bookLabel: "Nhịp cầu",
 number: 1,
 rawTitle: "Bài 1",
 title: "Bài 1",
 intro: [],
 vocab: [
  { id: "row-1", word: "注册", meaning: "đăng ký", pos: "动" },
  { id: "row-2", word: "分", otherWords: ["分 fèn"], meaning: "phút; phần", pos: "" },
 ],
 sections: [
  {
   id: "words",
   title: "Từ mới",
   category: "vocab",
   blocks: [
    {
     id: "list",
     type: "table",
     text: "",
     rows: [["STT", "Giản thể", "Phồn thể", "Pinyin", "Từ loại", "Hán Việt", "Dịch nghĩa"]],
     listsLessonWords: true,
    },
    {
     id: "more",
     type: "table",
     text: "",
     rows: [["Từ", "Ghi chú", "Nghĩa"]],
     words: [{ word: "注册", meaning: "ghi danh", cells: { "Ghi chú": "hay gặp" } }],
    },
   ],
  },
 ],
};

describe("lessons that point at the shared words", () => {
 it("writes the words into the word list and into every table that lists words", () => {
  const { vocab, sections } = fillLessonWords(lessonSource, store);
  expect(vocab).toMatchObject([
   { id: "row-1", wordId: "注册", hanzi: "注册", traditional: "註冊", pos: "动" },
   { id: "row-2", wordId: "分", hanzi: "分", pinyin: "fēn / fèn", hanviet: "phân / phận" },
  ]);
  const [list, more] = sections[0]?.blocks ?? [];
  expect(list?.rows.slice(1)).toEqual([
   ["1", "注册", "註冊", "zhùcè", "动", "chú sách", "đăng ký"],
   ["2", "分", "", "fēn / fèn", "", "phân / phận", "phút; phần"],
  ]);
  // A table of its own words keeps the cells that its lesson adds.
  expect(more?.rows[1]).toEqual(["注册", "hay gặp", "ghi danh"]);
  expect(more?.words).toMatchObject([{ id: "more-vocab-1", wordId: "注册", meaning: "ghi danh" }]);
 });

 it("keeps the words of a row that teaches several, and one word as it is", () => {
  const [single, several] = fillLessonWords(lessonSource, store).vocab;
  expect(single?.words).toBeUndefined();
  expect(single && wordsOfPlace(single)).toMatchObject([{ id: "注册", pinyin: "zhùcè" }]);
  expect(several && wordsOfPlace(several).map((word) => word.id)).toEqual(["分", "分 fèn"]);
 });

 it("leaves a table without words for its rows alone", () => {
  const rows = [
   ["Từ", "Nghĩa"],
   ["đầu", "một"],
  ];
  expect(fillWordColumns(rows, [])).toEqual(rows);
 });

 it("says which word a content file asks for that the store does not have", () => {
  expect(() => placeWords({ word: "咨询" }, store)).toThrow('words.json has no word "咨询"');
 });
});
