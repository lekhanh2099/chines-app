import { beforeEach, describe, expect, it, vi } from "vitest";

const repository = vi.hoisted(() => ({
 getAggregateItems: vi.fn(),
 getAggregateVocabRevision: vi.fn(),
}));

vi.mock("server-only", () => ({}));
vi.mock("@/features/hanzihome/repositories/hanzihome-content-repository", () => ({
 hanzihomeContentRepository: repository,
}));

import {
 getReusedVocabularyWords,
 getVocabularyWord,
 getVocabularyPage,
} from "./vocabulary-index.server";

const courseWord = (meaning: string) => ({
 id: "lesson-1__vocab-1",
 wordId: "word-1",
 courseId: "course-1",
 bookId: "book-1",
 lessonId: "lesson-1",
 lessonNumber: 1,
 lessonOrder: 1,
 lessonTitle: "第一课",
 word: "仅课程词",
 pinyin: "jǐn kèchéng cí",
 hanViet: "",
 meaning,
 category: "Từ vựng",
 level: null,
 pos: { vi: null, zh: null },
});

describe("vocabulary store course cache", () => {
 beforeEach(() => {
  repository.getAggregateItems.mockReset();
  repository.getAggregateVocabRevision.mockReset();
 });

 it("reads course vocabulary once per content revision", async () => {
  repository.getAggregateVocabRevision.mockResolvedValue("revision-1");
  repository.getAggregateItems.mockResolvedValue([courseWord("nghĩa cũ")]);
  await getVocabularyPage({ ownerId: "owner-1", query: "", page: 1 });
  await getVocabularyPage({ ownerId: "owner-1", query: "", page: 2 });
  const {
   entries: [cached],
  } = await getVocabularyWord({ ownerId: "owner-1", hanzi: "仅课程词" });
  expect(repository.getAggregateItems).toHaveBeenCalledTimes(1);
  expect(cached?.occurrences[0]?.meaning).toBe("nghĩa cũ");

  repository.getAggregateVocabRevision.mockResolvedValue("revision-2");
  repository.getAggregateItems.mockResolvedValue([courseWord("nghĩa mới")]);
  const {
   entries: [edited],
  } = await getVocabularyWord({ ownerId: "owner-1", hanzi: "仅课程词" });
  expect(repository.getAggregateItems).toHaveBeenCalledTimes(2);
  expect(edited?.occurrences[0]?.meaning).toBe("nghĩa mới");
 });

 it("lists a word as reused only when it occurs in more than one place", async () => {
  repository.getAggregateVocabRevision.mockResolvedValue("revision-reuse");
  repository.getAggregateItems.mockResolvedValue([
   courseWord("một nơi"),
   { ...courseWord("bài một"), id: "lesson-1__vocab-2", word: "两处词" },
   {
    ...courseWord("bài hai"),
    id: "lesson-2__vocab-3",
    word: "两处词",
    lessonId: "lesson-2",
    lessonNumber: 2,
   },
  ]);
  const reused = await getReusedVocabularyWords({ ownerId: "owner-reuse" });
  expect(reused).toContain("两处词");
  expect(reused).not.toContain("仅课程词");
 });

 it("gives a word its lesson sentence, part of speech and the other words of its characters", async () => {
  const word = await getVocabularyWord({ ownerId: "", hanzi: "尽管" });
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

 it("has no entries for a word outside the store", async () => {
  expect(await getVocabularyWord({ ownerId: "", hanzi: "不在库里的词" })).toEqual({
   entries: [],
   characters: [],
  });
 });

 it("does not read course vocabulary for a signed-out visitor", async () => {
  await getVocabularyPage({ ownerId: "", query: "", page: 1 });
  expect(repository.getAggregateVocabRevision).not.toHaveBeenCalled();
  expect(repository.getAggregateItems).not.toHaveBeenCalled();
 });
});
