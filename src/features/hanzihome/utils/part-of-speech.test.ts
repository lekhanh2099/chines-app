import { describe, expect, it } from "vitest";

import { parsePartOfSpeech, spokenPartOfSpeech } from "./part-of-speech";

const labels = (...raw: string[]) =>
 parsePartOfSpeech(...raw).map((tag) => (tag.cn ? `${tag.cn} ${tag.vi}` : tag.vi));

describe("parsePartOfSpeech", () => {
 it.each([
  ["名", ["名 Danh từ"]],
  ["Danh từ", ["名 Danh từ"]],
  ["n.", ["名 Danh từ"]],
  ["noun", ["名 Danh từ"]],
  ["v.", ["动 Động từ"]],
  ["Hình dung từ", ["形 Tính từ"]],
  ["adj.", ["形 Tính từ"]],
  ["副", ["副 Phó từ"]],
  ["Lượng từ", ["量 Lượng từ"]],
  ["Thành ngữ / cụm bốn chữ", ["成 Thành ngữ"]],
  ["Tên riêng địa danh", ["专名 Tên riêng"]],
 ])("normalizes %s", (raw, expected) => {
  expect(labels(raw)).toEqual(expected);
 });

 it("keeps every part of speech of a multi-category word, in order and without duplicates", () => {
  expect(labels("动、名")).toEqual(["动 Động từ", "名 Danh từ"]);
  expect(labels("Động từ / Danh từ / Lượng từ")).toEqual([
   "动 Động từ",
   "名 Danh từ",
   "量 Lượng từ",
  ]);
  expect(labels("名", "Danh từ")).toEqual(["名 Danh từ"]);
  expect(labels("Danh từ 【名词】")).toEqual(["名 Danh từ"]);
 });

 it("drops placeholders and qualifiers but keeps a real unknown category", () => {
  expect(labels("")).toEqual([]);
  expect(labels("Từ vựng")).toEqual([]);
  expect(labels("Danh từ / Yếu tố cấu tạo từ")).toEqual(["名 Danh từ"]);
  expect(labels("Cụm cố định")).toEqual(["Cụm cố định"]);
 });

 it("colours nouns, verbs and adjectives distinctly", () => {
  const [noun, verb, adjective] = parsePartOfSpeech("名/动/形");
  expect(noun?.tone.label).toBe("accent");
  expect(verb?.tone.label).toBe("success");
  expect(adjective?.tone.label).toBe("warning");
 });
});

describe("spokenPartOfSpeech", () => {
 it("reads Chinese abbreviations and Vietnamese labels as Vietnamese names", () => {
  expect(spokenPartOfSpeech("形")).toBe("Tính từ");
  expect(spokenPartOfSpeech("动、名")).toBe("Động từ, Danh từ");
  expect(spokenPartOfSpeech("")).toBe("");
  expect(spokenPartOfSpeech("Cốt lõi IT")).toBe("");
 });
});
