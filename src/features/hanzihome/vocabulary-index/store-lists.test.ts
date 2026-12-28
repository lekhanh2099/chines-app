import { describe, expect, it } from "vitest";

import type { CustomVocabItem } from "@/features/hanzihome/types";

import { buildStoreLists, type LearnerStoreWords } from "./store-lists";
import { VOCABULARY_PAGE_SIZE, type VocabularyEntry } from "./vocabulary-index";

const createdAt = "2026-12-28T08:00:00.000Z";

const entry = (id: string, pinyin: string, hanViet: string, meaning: string): VocabularyEntry => ({
 id,
 hanzi: id,
 pinyin,
 hanViet,
 occurrences: [
  {
   id: `row-${id}`,
   wordId: id,
   meaning,
   pos: "",
   source: { label: "BÀI 1", href: "/textbooks/hanyu-q2-shang/1?tab=vocab" },
   isCharacterNote: false,
  },
 ],
});
const register = entry("注册", "zhùcè", "chú sách", "đăng ký");
const consult = entry("咨询", "zīxún", "tư tuân", "tư vấn");
const nearby = entry("附近", "fùjìn", "phụ cận", "gần đó");

const item = (values: Partial<CustomVocabItem>): CustomVocabItem => ({
 id: "own-1",
 hanzi: "内卷",
 pinyin: "nèijuǎn",
 meaning: "cạnh tranh quá mức",
 createdAt,
 ...values,
});

const learner = (values: Partial<LearnerStoreWords>): LearnerStoreWords => ({
 learnerItems: [],
 learnerEntries: [],
 editedIds: [],
 edits: {},
 sourceLabel: "Từ của bạn",
 ...values,
});

/** The first page of the whole store, as the server answers without a query. */
const wholeStore = { query: "", page: 1, storeItems: [register, consult, nearby], storeTotal: 90 };

const hanziOf = (items: { entry: VocabularyEntry }[]) => items.map((shown) => shown.entry.hanzi);

describe("the lists of the store page", () => {
 it("shows the store alone to a learner who changed nothing", () => {
  const lists = buildStoreLists({ ...wholeStore, ...learner({}) });
  expect(lists.all).toEqual({
   items: [register, consult, nearby].map((stored) => ({
    id: stored.id,
    entry: stored,
    addedAt: "",
    isEdited: false,
   })),
   total: 90,
   hasMoreAdded: false,
  });
  expect([lists.added, lists.edited, lists.saved]).toEqual([[], [], []]);
 });

 it("leads the first page with the words the learner added, and marks those they edited", () => {
  const words = learner({
   learnerItems: [item({}), item({ id: "own-2", hanzi: "躺平", pinyin: "tǎngpíng" })],
   learnerEntries: [consult],
   editedIds: ["咨询"],
   edits: { wordEdits: { 咨询: { hanviet: "tư tuân (hỏi ý kiến)", editedAt: createdAt } } },
  });
  const { all, added, edited } = buildStoreLists({ ...wholeStore, ...words });
  expect(hanziOf(all.items)).toEqual(["躺平", "内卷", "注册", "咨询", "附近"]);
  expect(all.total).toBe(92);
  expect(added.map(({ id, addedAt }) => [id, addedAt])).toEqual([
   ["own-2", createdAt],
   ["own-1", createdAt],
  ]);
  expect(all.items[3]).toMatchObject({
   isEdited: true,
   entry: { hanViet: "tư tuân (hỏi ý kiến)" },
  });
  expect(edited).toEqual([all.items[3]]);

  // The other pages are the server's, with the edits in them.
  const second = buildStoreLists({ ...wholeStore, ...words, page: 2 }).all;
  expect(hanziOf(second.items)).toEqual(["注册", "咨询", "附近"]);
  expect(second.items[1]?.isEdited).toBe(true);
  expect(second.total).toBe(92);
 });

 it("finds a word by what the learner wrote, once", () => {
  const meaningEdits = {
   "row-注册": { wordId: "注册", meaning: "mở tài khoản", editedAt: createdAt },
  };
  const words = learner({
   learnerItems: [item({ meaning: "tài khoản ảo" }), item({ id: "own-2", hanzi: "躺平" })],
   learnerEntries: [register],
   editedIds: ["注册"],
   edits: { meaningEdits },
  });
  // The server searches the words as the content has them.
  const byNewText = buildStoreLists({
   query: "tài khoản",
   page: 1,
   storeItems: [],
   storeTotal: 0,
   ...words,
  });
  expect(hanziOf(byNewText.all.items)).toEqual(["内卷", "注册"]);
  expect(byNewText.all.total).toBe(2);
  expect(hanziOf(byNewText.edited)).toEqual(["注册"]);

  const byStoredText = buildStoreLists({
   query: "đăng ký",
   page: 1,
   storeItems: [register],
   storeTotal: 1,
   ...words,
  });
  expect(hanziOf(byStoredText.all.items)).toEqual(["注册"]);
  expect(byStoredText.all.total).toBe(1);
 });

 it("lists the saved words with the latest first, and the learner's own meaning beside the store's", () => {
  const words = learner({
   learnerItems: [
    item({ id: "saved-1", hanzi: "注册", pinyin: "zhùcè", wordId: "注册" }),
    item({ id: "typed-1", hanzi: "附近", pinyin: "fùjìn", meaning: "quanh đây" }),
   ],
   learnerEntries: [register, nearby],
  });
  const { all, added, saved } = buildStoreLists({ ...wholeStore, ...words });
  expect(added).toEqual([]);
  expect(all.total).toBe(90);
  expect(hanziOf(saved)).toEqual(["附近", "注册"]);
  expect(saved[0]?.entry.occurrences.map(({ meaning }) => meaning)).toEqual([
   "gần đó",
   "quanh đây",
  ]);
 });

 it("leaves the first page readable when the learner added very many words", () => {
  const learnerItems = Array.from({ length: VOCABULARY_PAGE_SIZE + 5 }, (_, index) =>
   item({ id: `own-${index}`, hanzi: `词${index}` }),
  );
  const { all, added } = buildStoreLists({ ...wholeStore, ...learner({ learnerItems }) });
  expect(all.items).toHaveLength(VOCABULARY_PAGE_SIZE + 3);
  expect(all.hasMoreAdded).toBe(true);
  expect(added).toHaveLength(VOCABULARY_PAGE_SIZE + 5);
 });
});
