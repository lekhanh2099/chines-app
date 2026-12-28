import { describe, expect, it, vi } from "vitest";

vi.mock("server-only", () => ({}));

import {
 getReaderDocument,
 listReaderDocuments,
} from "@/features/reading/repositories/reading-content.repository";

import { VOCABULARY_WORD_MAX_LENGTH } from "./vocabulary-index";
import {
 getReusedVocabularyWords,
 getVocabularyEntries,
 getVocabularyPage,
 getVocabularyWord,
} from "./vocabulary-index.server";

describe("vocabulary store of the shipped content", () => {
 it("starts with the first course lesson and links each word to its lesson", () => {
  const { items } = getVocabularyPage({ query: "", page: 1 });
  expect(items[0]).toMatchObject({
   hanzi: "喂",
   occurrences: expect.arrayContaining([
    expect.objectContaining({
     source: {
      label: "BÀI 1: 田芳去哪儿了",
      href: "/textbooks/hanyu-q2-shang/1?tab=vocab",
     },
    }),
   ]),
  });
 });

 it("joins the words of course books and textbooks", () => {
  const books = getVocabularyWord("尽管").entries.flatMap((entry) =>
   entry.occurrences.map((occurrence) => occurrence.source.href.split("/").at(2)),
  );
  expect(books).toEqual(expect.arrayContaining(["hanyu-q3-shang", "nhip-cau-han-ngu"]));
 });

 it("lists a word as reused only when it occurs in more than one place", () => {
  const reused = new Set(getReusedVocabularyWords());
  const { items } = getVocabularyPage({ query: "", page: 1 });
  const occurrenceCount = (hanzi: string) =>
   getVocabularyWord(hanzi).entries.flatMap((entry) => entry.occurrences).length;
  expect(items.some((item) => reused.has(item.hanzi))).toBe(true);
  expect(items.some((item) => !reused.has(item.hanzi))).toBe(true);
  for (const { hanzi } of items) expect(reused.has(hanzi)).toBe(occurrenceCount(hanzi) > 1);
 });

 it("gives a word its lesson sentence, part of speech and the other words of its characters", () => {
  const word = getVocabularyWord("尽管");
  const occurrences = word.entries.flatMap((entry) => entry.occurrences);
  const examples = occurrences.flatMap((occurrence) => occurrence.examples);
  expect(examples.length).toBeGreaterThan(0);
  expect(examples.every((example) => example.zh.includes("尽管"))).toBe(true);
  expect(examples.some((example) => example.zh.startsWith("词语提示"))).toBe(false);
  expect(occurrences.some((occurrence) => occurrence.pos !== "")).toBe(true);
  expect(word.characters.map((character) => character.hanzi)).toEqual(["尽", "管"]);
  for (const character of word.characters) {
   const related = character.relatedWords.map((item) => item.hanzi);
   expect(related.length).toBeGreaterThan(0);
   expect(related.every((hanzi) => hanzi.includes(character.hanzi) && hanzi !== "尽管")).toBe(true);
  }
 });

 it("explains the characters of a word outside the store", () => {
  const word = getVocabularyWord("尽词");
  expect(word.entries).toEqual([]);
  expect(word.characters.map((character) => character.hanzi)).toEqual(["尽", "词"]);
 });

 it("opens every word of a row that teaches several", () => {
  const { entries } = getVocabularyWord("公共汽车 / 大巴");
  expect(entries.map((entry) => entry.id)).toEqual(["公共汽车", "大巴"]);
 });

 it("finds words by id, and every reading of a written form", () => {
  const found = (ids: string[], forms: string[]) =>
   getVocabularyEntries({ ids, forms }).map((entry) => entry.id);
  expect(found(["尽管", "không có", "喂 wéi"], [])).toEqual(["喂 wéi", "尽管"]);
  expect(found(["尽管"], ["喂", "không có"])).toEqual(["喂 wéi", "喂", "尽管"]);
 });

 it("keeps one id per word and per place that teaches it", () => {
  const pages = getVocabularyPage({ query: "", page: 1 }).pageCount;
  const entries = Array.from({ length: pages }, (_, index) =>
   getVocabularyPage({ query: "", page: index + 1 }),
  ).flatMap((page) => page.items);
  expect(new Set(entries.map((entry) => entry.id)).size).toBe(entries.length);
  for (const { id, hanzi, occurrences } of entries) {
   expect(id === hanzi || id.startsWith(`${hanzi} `)).toBe(true);
   expect(id.length).toBeLessThanOrEqual(VOCABULARY_WORD_MAX_LENGTH);
   expect(new Set(occurrences.map((occurrence) => occurrence.id)).size).toBe(occurrences.length);
  }
 });

 it("names a place of a Studio word as the reading documents name its row", async () => {
  const documents = await Promise.all(
   (await listReaderDocuments("core")).map(({ id }) => getReaderDocument(id)),
  );
  const rows = documents.flatMap((document) => document?.vocabulary ?? []);
  expect(rows.length).toBeGreaterThan(0);
  for (const row of rows) {
   const [entry] = getVocabularyEntries({ ids: [row.wordId], forms: [] });
   expect(entry?.occurrences).toContainEqual(
    expect.objectContaining({ id: row.id, wordId: row.wordId, meaning: row.meaning }),
   );
  }
 });

 it("adds the radical notes to the word they explain instead of listing it twice", () => {
  // The note of 都 lists "dū / dōu"; the lessons teach dōu.
  const { entries } = getVocabularyWord("都");
  expect(entries.map((entry) => entry.pinyin)).toEqual(["dōu"]);
  expect(entries[0]?.occurrences.map((occurrence) => occurrence.isCharacterNote)).toEqual([
   false,
   true,
   true,
  ]);
 });
});
