import { describe, expect, it } from "vitest";

import { fillContentWords } from "./content-words.mjs";
import { createWordStore, findWordProblems, linkContent } from "./link-content-words.mjs";

const WORDS = [
 { id: "喂", hanzi: "喂", pinyin: "wèi", hanviet: "uy" },
 { id: "注册", hanzi: "注册", traditional: "註冊", pinyin: "zhùcè", hanviet: "chú sách" },
];
const TABLE_HEADER = ["STT", "Từ", "Pinyin", "Hán Việt", "Từ loại", "Nghĩa"];

/** A lesson as an author writes it: whole words in the vocabulary, and tables that show words. */
function lesson(vocab, tables = []) {
 return {
  id: "lesson-01",
  vocab: vocab.map((row, index) => ({ id: `lesson-01-vocab-${index + 1}`, ...row })),
  sections: [
   {
    id: "lesson-01-words",
    blocks: tables.map((rows, index) => ({
     id: `lesson-01-table-${index + 1}`,
     type: "table",
     text: "",
     rows,
    })),
   },
  ],
 };
}

function link(content, words = WORDS) {
 const store = createWordStore(structuredClone(words));
 const linked = structuredClone(content);
 linkContent(linked, store);
 return { linked, store, words: [...store.byId.values()] };
}

const linkedLesson = (content, words) => link({ lessons: [content] }, words).linked.lessons[0];

describe("linking content to the shared words", () => {
 it("points a lesson at the store and reports the values the store replaces", () => {
  const { linked, store } = link({
   lessons: [
    lesson([
     { hanzi: "注册", pinyin: "zhùcè", hanviet: "chú sát", pos: "động từ", meaning: "ghi" },
    ]),
   ],
  });

  expect(linked.lessons[0].vocab).toEqual([
   { id: "lesson-01-vocab-1", word: "注册", pos: "động từ", meaning: "ghi" },
  ]);
  expect(store.differences).toEqual([
   { where: "lesson-01-vocab-1", id: "注册", field: "hanviet", was: "chú sát", now: "chú sách" },
  ]);
  expect(store.added).toEqual([]);
 });

 it("adds a new word, and a new reading of a known character under an id of its own", () => {
  const { linked, store } = link({
   lessons: [
    lesson([
     { hanzi: "内卷", pinyin: "nèijuǎn", hanviet: "nội quyển", meaning: "cạnh tranh" },
     { hanzi: "喂", pinyin: "wéi", hanviet: "uy", meaning: "a lô" },
    ]),
   ],
  });

  expect(linked.lessons[0].vocab.map((row) => row.word)).toEqual(["内卷", "喂 wéi"]);
  expect(store.added.map(({ id, pinyin }) => [id, pinyin])).toEqual([
   ["内卷", "nèijuǎn"],
   ["喂 wéi", "wéi"],
  ]);
 });

 it("keeps spellings of one reading as one word, and every reading a row teaches", () => {
  const vocab = linkedLesson(
   lesson([
    { hanzi: "学生", pinyin: "xuésheng", meaning: "học sinh" },
    { hanzi: "学生", pinyin: "xué sheng", meaning: "sinh viên" },
    { hanzi: "学生", pinyin: "xuéshēng", meaning: "học trò" },
    { hanzi: "分", pinyin: "fēn / fèn", hanviet: "phân / phận", meaning: "chia" },
    { hanzi: "样子 / 样", pinyin: "yàngzi / yàng", meaning: "dáng" },
   ]),
  ).vocab;

  expect(vocab.map(({ word, otherWords }) => [word, ...(otherWords ?? [])])).toEqual([
   ["学生"],
   ["学生"],
   ["学生"],
   ["分", "分 fèn"],
   ["样子", "样"],
  ]);
 });

 it("lets a table follow the lesson's words only when it repeats them in order", () => {
  const vocab = [
   { hanzi: "喂", pinyin: "wèi", meaning: "a lô" },
   { hanzi: "注册", pinyin: "zhùcè", meaning: "đăng ký" },
  ];
  const [hello, register] = vocab.map(({ hanzi, pinyin, meaning }) => [
   hanzi,
   pinyin,
   "",
   "",
   meaning,
  ]);
  const { vocab: rows, sections } = linkedLesson(
   lesson(vocab, [
    [TABLE_HEADER, ["1", ...hello], ["2", ...register]],
    [TABLE_HEADER, ["1", ...register], ["2", ...hello]],
    [
     ["Từ", "Pinyin", "Ví dụ"],
     ["喂", "wèi", "喂，你好！"],
     ["注册", "zhùcè", "请先注册。"],
    ],
   ]),
  );
  const [sameOrder, otherOrder, withExamples] = sections[0].blocks;

  expect(sameOrder).toMatchObject({ rows: [TABLE_HEADER], listsLessonWords: true });
  expect(otherOrder.words.map((row) => row.word)).toEqual(["注册", "喂"]);
  expect(otherOrder.listsLessonWords).toBeUndefined();
  // What a table adds beside its words moves to the lesson's rows.
  expect(withExamples.listsLessonWords).toBe(true);
  expect(rows.map((row) => row.cells)).toEqual([
   { "Ví dụ": "喂，你好！" },
   { "Ví dụ": "请先注册。" },
  ]);
 });

 it("leaves a table alone that does not list words", () => {
  const prices = [
   ["Loại phòng", "Giá"],
   ["Phòng đơn", "200"],
  ];
  const [table] = linkedLesson(lesson([], [prices])).sections[0].blocks;

  expect(table).toMatchObject({ rows: prices });
  expect(table.words).toBeUndefined();
 });

 it("links the word lists of the IT collection and of Studio lessons", () => {
  const { linked } = link({
   groups: [
    { id: "it-01", items: [{ id: "it-01-01", hanzi: "注册", pinyin: "zhùcè", meaning: "a" }] },
   ],
   canonical: {
    vocabItems: [{ id: "v1", word: "喂", pinyin: "wèi", han_viet: "uy", meaning: "b" }],
   },
  });

  expect(linked.groups[0].items).toEqual([{ id: "it-01-01", word: "注册", meaning: "a" }]);
  expect(linked.canonical.vocabItems).toEqual([{ id: "v1", word_id: "喂", meaning: "b" }]);
 });

 it("changes nothing the second time and shows the same words as before", () => {
  const written = lesson(
   [
    {
     hanzi: "注册",
     traditional: "註冊",
     pinyin: "zhùcè",
     hanviet: "chú sách",
     pos: "động từ",
     meaning: "đăng ký",
    },
   ],
   [
    [TABLE_HEADER, ["1", "注册", "zhùcè", "chú sách", "động từ", "đăng ký"]],
    [TABLE_HEADER, ["1", "喂", "wèi", "uy", "thán từ", "a lô"], ["2", "注册", "zhùcè", "", "", ""]],
   ],
  );
  const { linked, words } = link({ lessons: [written] });

  expect(link(linked, words).linked).toEqual(linked);
  const [shown] = fillContentWords(linked, words).lessons;
  expect(shown.vocab[0]).toMatchObject(written.vocab[0]);
  expect(shown.sections[0].blocks.map((block) => block.rows)).toEqual([
   written.sections[0].blocks[0].rows,
   [
    TABLE_HEADER,
    ["1", "喂", "wèi", "uy", "thán từ", "a lô"],
    // The store fills in what this table left out.
    ["2", "注册", "zhùcè", "chú sách", "", ""],
   ],
  ]);
 });
});

describe("problems of the shared words", () => {
 it("finds a word that is listed twice, has no pinyin or an id that does not name it", () => {
  const problems = findWordProblems(
   [
    ...WORDS,
    WORDS[0],
    { id: "đăng ký", hanzi: "登记", pinyin: "dēngjì", hanviet: "" },
    { id: "DVD", hanzi: "DVD", pinyin: "", hanviet: "" },
   ],
   [],
  );

  expect(problems).toEqual([
   'words.json lists "喂" twice',
   "words.json has two copies of 喂 wèi",
   'words.json: the id "đăng ký" must start with its written form 登记',
   "words.json: DVD has no pinyin",
  ]);
 });

 it("finds a missing word, a table that still has rows and a cell without a column", () => {
  const content = {
   lessons: [
    {
     id: "lesson-01",
     vocab: [{ id: "lesson-01-vocab-1", word: "没有", meaning: "không có" }],
     sections: [
      {
       blocks: [
        {
         id: "table-1",
         rows: [
          ["Từ", "Pinyin"],
          ["喂", "wèi"],
         ],
         words: [{ word: "喂", cells: { "Ví dụ": "喂！" } }],
        },
       ],
      },
     ],
    },
   ],
  };

  expect(findWordProblems(WORDS, [["book.json", content]])).toEqual([
   'book.json: lesson-01-vocab-1 points at "没有", which words.json lacks',
   "book.json: table-1 must keep its header only, its words are listed as ids",
   'book.json: table-1 has a "Ví dụ" its table has no column for',
  ]);
 });
});
