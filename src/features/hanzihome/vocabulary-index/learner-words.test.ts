import { describe, expect, it } from "vitest";

import { fillLessonWords } from "@/features/hanzihome/static-json/lesson-words";
import type { StoreWord } from "@/features/hanzihome/static-json/textbook-catalog";
import type { CustomVocabItem } from "@/features/hanzihome/types";

import {
 currentLearnerItem,
 editedWordIds,
 editReaderVocabulary,
 editTextbookLesson,
 editVocabularyEntry,
 isEditedPlace,
 isSameWord,
 joinLearnerWords,
 learnerReadings,
 savedWordOf,
 type WordEdits,
} from "./learner-words";
import { buildVocabularyEntries, type VocabularyWordEntry } from "./vocabulary-index";

const editedAt = "2026-12-28T08:00:00.000Z";

const storeWord = (id: string, pinyin: string, hanviet: string): StoreWord => ({
 id,
 hanzi: id.split(" ").at(0) ?? "",
 traditional: "",
 pinyin,
 hanviet,
});
const register = storeWord("注册", "zhùcè", "chú sách");
const minute = storeWord("分", "fēn", "phân");
const share = storeWord("分 fèn", "fèn", "phận");
const store = new Map([register, minute, share].map((word) => [word.id, word]));

const lesson = fillLessonWords(
 {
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
      rows: [["STT", "Tiếng Trung", "Pinyin", "Hán Việt", "Dịch nghĩa"]],
      listsLessonWords: true,
     },
     {
      id: "more",
      type: "table",
      text: "",
      rows: [["Từ", "Nghĩa"]],
      words: [{ word: "注册", meaning: "ghi danh" }],
     },
     { id: "text", type: "paragraph", text: "请先注册。", rows: [] },
    ],
   },
  ],
 },
 store,
);

const item = (values: Partial<CustomVocabItem>): CustomVocabItem => ({
 id: "own-1",
 hanzi: "内卷",
 pinyin: "nèijuǎn",
 meaning: "cạnh tranh vô ích",
 createdAt: editedAt,
 ...values,
});

const [registerEntry] = buildVocabularyEntries(
 lesson.vocab.slice(0, 1).map((row) => ({
  words: [register],
  occurrence: {
   id: row.id,
   wordId: row.wordId,
   meaning: row.meaning,
   pos: row.pos,
   source: { label: lesson.title, href: "/hsk/khau-ngu-tc1/1" },
   isCharacterNote: false,
  },
 })),
);

describe("the learner's words over the shared store", () => {
 it("shows an edited word in the word list of a lesson and in each of its tables", () => {
  const edits: WordEdits = {
   wordEdits: { 注册: { hanviet: "chú sách (ghi tên)", editedAt } },
   meaningEdits: { "row-1": { wordId: "注册", meaning: "mở tài khoản", editedAt } },
  };
  const edited = editTextbookLesson(lesson, edits);
  expect(edited.vocab[0]).toMatchObject({
   pinyin: "zhùcè",
   hanviet: "chú sách (ghi tên)",
   meaning: "mở tài khoản",
   pos: "动",
  });
  const [list, more, text] = edited.sections[0]?.blocks ?? [];
  expect(list?.rows[1]).toEqual(["1", "注册", "zhùcè", "chú sách (ghi tên)", "mở tài khoản"]);
  // The meaning belongs to its place; the word reads the same everywhere.
  expect(more?.words?.[0]).toMatchObject({ hanviet: "chú sách (ghi tên)", meaning: "ghi danh" });
  expect(more?.rows[1]).toEqual(["注册", "ghi danh"]);
  expect(text).toBe(lesson.sections[0]?.blocks[2]);
  expect(edited.vocab[1]).toBe(lesson.vocab[1]);
 });

 it("changes one word of a row that teaches several", () => {
  const edited = editTextbookLesson(lesson, {
   wordEdits: { "分 fèn": { pinyin: "fèn (phần)", editedAt } },
  });
  expect(edited.vocab[1]).toMatchObject({ hanzi: "分", pinyin: "fēn / fèn (phần)" });
  expect(edited.vocab[1]?.words?.map((word) => word.pinyin)).toEqual(["fēn", "fèn (phần)"]);
 });

 it("gives back the same lesson and word when no edit is for them", () => {
  const others: WordEdits = {
   wordEdits: { 咨询: { pinyin: "zīxún", editedAt } },
   // The row taught another word when the learner wrote this.
   meaningEdits: { "row-1": { wordId: "登记", meaning: "ghi sổ", editedAt } },
  };
  for (const edits of [{}, others]) {
   expect(editTextbookLesson(lesson, edits)).toBe(lesson);
   expect(registerEntry && editVocabularyEntry(registerEntry, edits)).toBe(registerEntry);
  }
 });

 it("marks a row of the content once one of its words or its meaning is edited", () => {
  const [single, several] = lesson.vocab;
  if (!single || !several) throw new Error("Missing the lesson words");
  const byWord: WordEdits = { wordEdits: { "分 fèn": { pinyin: "fèn (phần)", editedAt } } };
  expect([single, several].map((row) => isEditedPlace(row, byWord))).toEqual([false, true]);
  const byMeaning: WordEdits = {
   meaningEdits: { "row-1": { wordId: "注册", meaning: "mở tài khoản", editedAt } },
  };
  expect([single, several].map((row) => isEditedPlace(row, byMeaning))).toEqual([true, false]);
 });

 it("shows an edited word in the word list of a reading document", () => {
  const rows = [
   { id: "reader-1", wordId: "注册", word: "注册", pinyin: "zhùcè", meaning: "đăng ký" },
   { id: "reader-2", wordId: "分", word: "分", pinyin: "fēn", meaning: "phút" },
  ];
  const edited = editReaderVocabulary(rows, {
   wordEdits: { 注册: { pinyin: "zhù cè", editedAt } },
   meaningEdits: { "reader-1": { wordId: "注册", meaning: "mở tài khoản", editedAt } },
  });
  expect(edited[0]).toEqual({ ...rows[0], pinyin: "zhù cè", meaning: "mở tài khoản" });
  expect(edited[1]).toBe(rows[1]);
  expect(editReaderVocabulary(rows, {})).toBe(rows);
 });

 it("lists the edited words with the latest edit first", () => {
  expect(
   editedWordIds({
    wordEdits: {
     注册: { pinyin: "zhù cè", editedAt: "2026-12-28T08:00:00.000Z" },
     分: { pinyin: "fēn", editedAt: "2026-12-28T09:00:00.000Z" },
    },
    meaningEdits: {
     "row-1": { wordId: "注册", meaning: "mở tài khoản", editedAt: "2026-12-28T10:00:00.000Z" },
    },
   }),
  ).toEqual(["注册", "分"]);
  expect(editedWordIds({})).toEqual([]);
 });

 it("knows a word by its id or, without one, by its written form and reading", () => {
  const word = { hanzi: "长", pinyin: "cháng" };
  expect(isSameWord(word, { hanzi: " 长 ", pinyin: "chang2" })).toBe(false);
  expect(isSameWord(word, { hanzi: "长", pinyin: "Cháng" })).toBe(true);
  expect(isSameWord(word, { hanzi: "长", pinyin: "" })).toBe(true);
  expect(isSameWord(word, { hanzi: "长", pinyin: "zhǎng" })).toBe(false);
  expect(isSameWord({ ...word, wordId: "长" }, { ...word, wordId: "长 zhǎng" })).toBe(false);
 });

 it("puts a word of the learner beside the store unless the store has it", () => {
  const items = [
   item({}),
   item({ id: "saved", hanzi: "注册", pinyin: "zhùcè", wordId: "注册", placeId: "row-1" }),
   item({ id: "typed", hanzi: "注册", pinyin: "", meaning: "đăng ký tài khoản" }),
   item({ id: "own-2", hanzi: "躺平", pinyin: "tǎngpíng", exampleZh: "他想躺平。" }),
  ];
  const { added, saved } = joinLearnerWords(items, registerEntry ? [registerEntry] : [], "Bạn");
  expect(added.map(({ entry }) => entry.hanzi)).toEqual(["躺平", "内卷"]);
  expect(added[0]?.entry.occurrences).toEqual([
   expect.objectContaining({
    source: { label: "Bạn", href: "" },
    examples: [{ zh: "他想躺平。", vi: "" }],
   }),
  ]);
  expect(saved.map(({ entry }) => entry.occurrences.map(({ meaning }) => meaning))).toEqual([
   ["đăng ký", "đăng ký tài khoản"],
   ["đăng ký"],
  ]);
  // Without the store at hand a saved word still is one, and reads as it was saved.
  const offline = joinLearnerWords(items.slice(1, 2), [], "Bạn");
  expect(offline.added).toEqual([]);
  expect(offline.saved[0]?.entry).toMatchObject({ id: "注册", hanzi: "注册", pinyin: "zhùcè" });
 });

 it("opens a written form with the store's readings, then those that only the learner has", () => {
  const reading = (word: StoreWord, meaning: string): VocabularyWordEntry => ({
   id: word.id,
   hanzi: word.hanzi,
   pinyin: word.pinyin,
   hanViet: word.hanviet,
   occurrences: [
    {
     id: `row-${word.id}`,
     wordId: word.id,
     meaning,
     pos: "",
     source: { label: "BÀI 1", href: "/hsk/khau-ngu-tc1/1" },
     isCharacterNote: false,
     examples: [],
    },
   ],
  });
  const entries = [reading(minute, "phút"), reading(share, "phần")];
  const typed = item({ id: "typed", hanzi: "分", pinyin: "fèn", meaning: "thành phần" });
  const other = item({ id: "other", hanzi: "分", pinyin: "fén", meaning: "từ khác" });
  const saved = item({ id: "saved", hanzi: "分", pinyin: "fēn", wordId: "分" });
  const edits: WordEdits = { wordEdits: { 分: { hanviet: "phân (phút)", editedAt } } };

  const readings = learnerReadings("分", entries, [typed, other, saved], edits, "Bạn");
  expect(
   readings.map(({ entry, stored, ownItems }) => ({
    pinyin: entry.pinyin,
    hanViet: entry.hanViet,
    meanings: entry.occurrences.map((place) => place.meaning),
    stored: stored?.hanViet,
    own: ownItems.map(({ id }) => id),
   })),
  ).toEqual([
   { pinyin: "fēn", hanViet: "phân (phút)", meanings: ["phút"], stored: "phân", own: [] },
   {
    pinyin: "fèn",
    hanViet: "phận",
    meanings: ["phần", "thành phần"],
    stored: "phận",
    own: ["typed"],
   },
   { pinyin: "fén", hanViet: "", meanings: ["từ khác"], stored: undefined, own: ["other"] },
  ]);
 });

 it("saves a store word with its first meaning, and with its written form where it has none", () => {
  if (!registerEntry) throw new Error("Missing the store word");
  expect(savedWordOf(registerEntry)).toEqual({
   wordId: "注册",
   placeId: "row-1",
   hanzi: "注册",
   pinyin: "zhùcè",
   hanviet: "chú sách",
   meaning: "đăng ký",
   pos: "动",
  });
  expect(savedWordOf({ ...registerEntry, occurrences: [] })).toMatchObject({ meaning: "注册" });
 });

 it("studies a saved word as the store and the learner have it now", () => {
  const entries = registerEntry ? [registerEntry] : [];
  const saved = item({ hanzi: "注册", pinyin: "cũ", wordId: "注册", placeId: "row-1" });
  const edits: WordEdits = {
   wordEdits: { 注册: { hanviet: "chú sách (ghi tên)", editedAt } },
   meaningEdits: { "row-1": { wordId: "注册", meaning: "mở tài khoản", editedAt } },
  };
  expect(currentLearnerItem(saved, entries, edits)).toMatchObject({
   pinyin: "zhùcè",
   hanviet: "chú sách (ghi tên)",
   meaning: "mở tài khoản",
  });
  // Without the store at hand it reads as it was saved.
  expect(currentLearnerItem(saved, [], edits)).toBe(saved);
 });
});

describe("a reading picked at one place", () => {
 const edit = (wordId: string) => ({
  wordId,
  pinyin: "zhúcè",
  readings: ["zhu2", "ce4"],
  editedAt,
 });

 it("shows in the word list and in the tables of its lesson, and nowhere else", () => {
  const edited = editTextbookLesson(lesson, { placePinyinEdits: { "row-1": edit("注册") } });
  expect(edited.vocab[0]?.pinyin).toBe("zhúcè");
  expect(edited.sections[0]?.blocks[0]?.rows[1]).toContain("zhúcè");
  expect(edited.vocab[1]).toBe(lesson.vocab[1]);
  expect(
   isEditedPlace({ id: "row-1", wordId: "注册" }, { placePinyinEdits: { "row-1": edit("注册") } }),
  ).toBe(true);
  expect(editTextbookLesson(lesson, { placePinyinEdits: { other: edit("注册") } })).toBe(lesson);
 });

 it("does not go on to another word that the row teaches later", () => {
  expect(editTextbookLesson(lesson, { placePinyinEdits: { "row-1": edit("咨询") } })).toBe(lesson);
 });
});
