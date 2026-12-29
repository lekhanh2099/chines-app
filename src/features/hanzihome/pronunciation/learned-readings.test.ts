import { describe, expect, it } from "vitest";

import { analyzeContextualPronunciation } from "@/lib/pronunciation/contextual-pronunciation";
import {
 createLearnedReadings,
 readingEditOf,
 type LearnedReadingSettings,
} from "./learned-readings";
import { wordReadingOf } from "./word-reading";

const editedAt = "2026-12-29T02:00:00.000Z";

/** The learner corrects `text` in `sentence`, the first time it stands there. */
function corrected(sentence: string, text: string, readings: string[], placeId = "here") {
 const start = sentence.indexOf(text);
 const choice = { text, readings, start, end: start + text.length };
 const { key, edit } = readingEditOf({ placeId, text: sentence }, choice, editedAt);
 return { [key]: edit };
}

/** The pinyin that `text` shows, character by character. */
function shown(
 settings: LearnedReadingSettings,
 text: string,
 { placeId = "elsewhere", sourcePinyin }: { placeId?: string; sourcePinyin?: string } = {},
) {
 const overrides = createLearnedReadings(settings)({ placeId, text, sourcePinyin });
 const analysis = analyzeContextualPronunciation({ text, sourcePinyin, overrides });
 return analysis.glyphs.map((glyph) => glyph.spokenPinyin).join(" ");
}

describe("learned readings", () => {
 const passage = "五十万，即使五十个人分，每人还能落两万，两元钱换一万呀！";
 const readingEdits = corrected(passage, "落", ["lao4"]);

 it("keeps a correction in its sentence, also where that is shown on its own", () => {
  expect(shown({}, passage)).toContain("néng luò");
  expect(shown({ readingEdits }, passage)).toContain("néng lào");
  expect(shown({ readingEdits }, "每人还能落两万。")).toContain("néng lào");
 });

 it("goes on between the same neighbours, but not to the character elsewhere", () => {
  expect(shown({ readingEdits }, "大家都能落两块钱")).toContain("néng lào");
  expect(shown({ readingEdits }, "树叶落了")).toBe(shown({}, "树叶落了"));
  expect(shown({ readingEdits }, "落", { placeId: "word" })).toBe("luò");
 });

 it("goes on to the same word, and only where it is that word", () => {
  const edits = { readingEdits: corrected("他在银行上班", "行", ["xing2"]) };
  expect(shown(edits, "我去银行取钱")).toContain("yín xíng");
  expect(shown(edits, "行，走吧")).toBe(shown({}, "行，走吧"));
 });

 it("leaves the pinyin of the content alone, except for the corrected words themselves", () => {
  const edits = { readingEdits: corrected("他在银行上班", "行", ["xing2"]) };
  const sourcePinyin = "yínháng";
  expect(shown(edits, "银行", { sourcePinyin })).toBe("yín háng");
  expect(shown(edits, "他在银行上班", { sourcePinyin: "tā zài yínháng shàngbān" })).toContain(
   "yín xíng",
  );
 });

 it("keeps a character without surroundings in its place", () => {
  const edits = { readingEdits: corrected("落", "落", ["lao4"], "cell") };
  expect(shown(edits, "落", { placeId: "cell" })).toBe("lào");
  expect(shown(edits, "落", { placeId: "other-cell" })).toBe("luò");
  expect(shown(edits, "落，落叶", { placeId: "other-cell" })).toBe(shown({}, "落，落叶"));
 });

 it("reads the word of a row as corrected there, before the pinyin of the store", () => {
  const row = { wordId: "落", pinyin: "lào", readings: ["lao4"], editedAt };
  const edits = { placePinyinEdits: { "row-1": row } };
  expect(shown(edits, "落", { placeId: "row-1", sourcePinyin: "luò" })).toBe("lào");
  expect(shown(edits, "落", { placeId: "row-2", sourcePinyin: "luò" })).toBe("luò");
 });

 it("spells a corrected word as the store does", () => {
  const glyphsOf = (text: string, sourcePinyin: string) =>
   analyzeContextualPronunciation({ text, sourcePinyin }).glyphs;
  const first = { text: "落", readings: ["la4"], start: 0, end: 1 };
  expect(wordReadingOf("luòxià", glyphsOf("落下", "luòxià"), first)).toEqual({
   pinyin: "làxià",
   readings: ["la4", "xia4"],
  });
  const spaced = "luòdì shēnggēn";
  expect(wordReadingOf(spaced, glyphsOf("落地生根", spaced), first).pinyin).toBe("làdì shēnggēn");
 });
});
