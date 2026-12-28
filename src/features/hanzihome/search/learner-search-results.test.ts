import { describe, expect, it } from "vitest";

import type { LearnerStoreWords } from "@/features/hanzihome/vocabulary-index/store-lists";

import { addLearnerWords } from "./learner-search-results";
import { countSearchResultCategories } from "./search-results";
import type { HanziHomeSearchCategory, HanziHomeSearchResponse } from "./types";

const editedAt = "2026-12-28T08:00:00.000Z";

const register = {
 id: "tm3-01-vocab-1",
 wordId: "注册",
 hanzi: "注册",
 traditional: "",
 pinyin: "zhùcè",
 hanviet: "chú sách",
 meaning: "đăng ký",
};

const learner: LearnerStoreWords = {
 learnerItems: [
  {
   id: "own-1",
   hanzi: "内卷",
   pinyin: "nèijuǎn",
   hanviet: "nội quyển",
   meaning: "cạnh tranh quá mức",
   createdAt: editedAt,
  },
 ],
 learnerEntries: [
  {
   id: "注册",
   hanzi: "注册",
   pinyin: "zhùcè",
   hanViet: "chú sách",
   occurrences: [
    {
     id: register.id,
     wordId: "注册",
     meaning: "đăng ký",
     pos: "",
     source: { label: "Hán thương mại 3 · BÀI 1", href: "/hsk/han-thuong-mai/1?tab=vocab" },
     isCharacterNote: false,
    },
   ],
  },
 ],
 editedIds: ["注册"],
 edits: {
  meaningEdits: { [register.id]: { wordId: "注册", meaning: "mở tài khoản", editedAt } },
 },
 sourceLabel: "Từ của bạn",
};

function serverAnswer(
 query: string,
 category: HanziHomeSearchCategory,
 results: HanziHomeSearchResponse["results"] = [],
): HanziHomeSearchResponse {
 return {
  query,
  category,
  results,
  counts: countSearchResultCategories(results.map(({ item }) => item.kind)),
 };
}

describe("the learner's words in the global search", () => {
 it("leads with a word that only the learner has, on its own page", () => {
  const { results, counts } = addLearnerWords(serverAnswer("内卷", "all"), learner);
  expect(results.map(({ item }) => item)).toEqual([
   expect.objectContaining({
    kind: "vocab",
    title: "内卷",
    subtitle: "Từ của bạn",
    href: `/inspector/${encodeURIComponent("内卷")}`,
    word: expect.objectContaining({ pinyin: "nèijuǎn", meaning: "cạnh tranh quá mức" }),
   }),
  ]);
  expect(counts).toMatchObject({ all: 1, vocab: 1 });
 });

 it("finds a store word by the meaning the learner wrote", () => {
  const { results } = addLearnerWords(serverAnswer("mở tài khoản", "vocab"), learner);
  expect(results.map(({ item }) => [item.title, item.word?.meaning, item.subtitle])).toEqual([
   ["注册", "mở tài khoản", "Hán thương mại 3 · BÀI 1"],
  ]);
 });

 it("shows the words the server found as the learner has them, without listing them twice", () => {
  const found = serverAnswer("đăng ký", "all", [
   { item: { id: "textbook-vocab:1", kind: "vocab", title: "注册", word: register }, score: 90 },
   { item: { id: "textbook-lesson:1", kind: "navigation", title: "注册账号" }, score: 60 },
  ]);
  const { results, counts } = addLearnerWords(found, learner);
  expect(results).toEqual([
   {
    item: {
     id: "textbook-vocab:1",
     kind: "vocab",
     title: "注册",
     word: { ...register, meaning: "mở tài khoản" },
    },
    score: 90,
   },
   found.results[1],
  ]);
  expect(counts).toEqual(found.counts);
 });

 it("only counts the learner's words on the tabs of other content", () => {
  const { results, counts } = addLearnerWords(serverAnswer("内卷", "grammar"), learner);
  expect(results).toEqual([]);
  expect(counts).toMatchObject({ all: 1, vocab: 1, grammar: 0 });
 });
});
