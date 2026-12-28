import { describe, expect, it, vi } from "vitest";
import { z } from "zod";

import {
 VOCABULARY_LOOKUP_SIZE,
 VOCABULARY_WORD_MAX_LENGTH,
} from "@/features/hanzihome/vocabulary-index/vocabulary-index";

vi.mock("server-only", () => ({}));

import { GET } from "./route";

const answerSchema = z.object({
 entries: z.array(z.object({ id: z.string(), pinyin: z.string() })),
});

const ask = (names: [string, string][]) =>
 GET(
  new Request(`https://app.test/api/hanzihome/vocabulary/entries?${new URLSearchParams(names)}`),
 );

describe("words of the store by id and by written form", () => {
 it("answers with the words it has, every reading of a written form among them", async () => {
  const response = ask([
   ["id", "尽管"],
   ["id", "没有这个词"],
   ["hanzi", "喂"],
  ]);
  expect(response.status).toBe(200);
  const { entries } = answerSchema.parse(await response.json());
  expect(entries.map((entry) => [entry.id, entry.pinyin])).toEqual([
   ["喂 wéi", "wéi"],
   ["喂", "wèi"],
   ["尽管", "jǐnguǎn"],
  ]);
 });

 it("refuses a request without words, with too many of them or with a text that is no word", () => {
  expect(ask([]).status).toBe(400);
  const ids = Array.from({ length: VOCABULARY_LOOKUP_SIZE + 1 }, (_, index) => `词${index}`);
  expect(ask(ids.map((id) => ["id", id])).status).toBe(400);
  expect(ask([["hanzi", "字".repeat(VOCABULARY_WORD_MAX_LENGTH + 1)]]).status).toBe(400);
 });
});
