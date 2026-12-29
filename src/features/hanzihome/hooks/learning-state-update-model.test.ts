import { describe, expect, it } from "vitest";

import {
 emptyLearningState,
 markBookStudied,
 mostRecentStudiedBookKey,
 normalizeLearningState,
} from "@/features/hanzihome/utils/learning-state";

import {
 applyBookmarkToggle,
 applyCustomVocabAdd,
 applyCustomVocabRemove,
 applyCustomVocabRestore,
 applyCustomVocabToggle,
 applyCustomVocabUpdate,
 applyPlacePinyinEdit,
 applyReadingRemove,
 applySettingsUpdate,
 applyWordEdit,
} from "./learning-state-update-model";

const base = normalizeLearningState(emptyLearningState);

describe("learning state update model", () => {
 it("merges nested per-book settings without replacing siblings", () => {
  const first = applySettingsUpdate(base, {
   bookResume: { a: { lessonId: "lesson-1", module: "text" } },
  });
  const second = applySettingsUpdate(first, {
   bookResume: { b: { lessonId: "lesson-2", module: "vocab" } },
  });
  expect(second.settings.bookResume).toEqual({
   a: { lessonId: "lesson-1", module: "text" },
   b: { lessonId: "lesson-2", module: "vocab" },
  });
 });

 it("records book study times per book and keeps A → B → A recency", () => {
  const studyA = applySettingsUpdate(base, {
   ...markBookStudied(base.settings, "catalog:a", new Date("2026-11-12T08:00:00.000Z")),
  });
  const studyB = applySettingsUpdate(studyA, {
   ...markBookStudied(studyA.settings, "static:nhip-cau", new Date("2026-11-12T09:00:00.000Z")),
  });
  expect(mostRecentStudiedBookKey(studyB.settings)).toBe("static:nhip-cau");
  const backToA = applySettingsUpdate(studyB, {
   ...markBookStudied(studyB.settings, "catalog:a", new Date("2026-11-12T10:00:00.000Z")),
  });
  expect(mostRecentStudiedBookKey(backToA.settings)).toBe("catalog:a");
  expect(backToA.settings.bookLastStudiedAt).toEqual({
   "catalog:a": "2026-11-12T10:00:00.000Z",
   "static:nhip-cau": "2026-11-12T09:00:00.000Z",
  });
 });

 it("marks a book as most recent even when another device's clock ran ahead", () => {
  const ahead = applySettingsUpdate(base, {
   bookLastStudiedAt: { "static:khau-ngu": "2030-01-01T00:00:00.000Z" },
  });
  const patch = markBookStudied(ahead.settings, "catalog:a", new Date("2026-11-12T08:00:00.000Z"));
  expect(patch.bookLastStudiedAt?.["catalog:a"]).toBe("2030-01-01T00:00:00.001Z");
  expect(mostRecentStudiedBookKey(applySettingsUpdate(ahead, patch).settings)).toBe("catalog:a");
  expect(mostRecentStudiedBookKey(base.settings)).toBe("");
 });

 it("toggles bookmarks on and off", () => {
  const added = applyBookmarkToggle(base, "lessons", "l1");
  expect(added.bookmarks.lessons).toContain("l1");
  expect(applyBookmarkToggle(added, "lessons", "l1").bookmarks.lessons).not.toContain("l1");
 });

 it("adds, updates and removes a word of the learner's own", () => {
  const added = applyCustomVocabAdd(base, [
   { hanzi: " 你好 ", pinyin: "nǐ hǎo", meaning: " xin chào ", hanviet: "nhĩ hảo" },
   { hanzi: "", pinyin: "", meaning: "ignored" },
   { hanzi: "没有义", pinyin: "", meaning: " " },
  ]);
  const [word] = added.settings.customVocab ?? [];
  expect(added.settings.customVocab).toHaveLength(1);
  expect(word).toMatchObject({ hanzi: "你好", meaning: "xin chào", hanviet: "nhĩ hảo" });

  const id = word?.id ?? "";
  const updated = applyCustomVocabUpdate(added, id, {
   meaning: "  ",
   note: " lưu ý ",
   hanviet: "",
  });
  expect(updated.settings.customVocab?.[0]).toMatchObject({ meaning: "xin chào", note: "lưu ý" });
  expect(updated.settings.customVocab?.[0]?.hanviet).toBeUndefined();

  expect(applyCustomVocabRemove(updated, id).settings.customVocab).toEqual([]);
 });

 it("adds a word again as new text of the same word, and another reading as another word", () => {
  const first = applyCustomVocabAdd(base, [
   { hanzi: "长", pinyin: "cháng", meaning: "dài", exampleZh: "这条路很长。" },
  ]);
  const again = applyCustomVocabAdd(first, [
   { hanzi: "长", pinyin: "", meaning: "dài (kích thước)" },
   { hanzi: "长", pinyin: "zhǎng", meaning: "lớn lên" },
  ]);
  const [before] = first.settings.customVocab ?? [];
  expect(again.settings.customVocab).toMatchObject([
   { ...before, meaning: "dài (kích thước)" },
   { hanzi: "长", pinyin: "zhǎng", meaning: "lớn lên" },
  ]);
 });

 it("puts a deleted word back where it was", () => {
  const word = (id: string, createdAt: string) => ({
   id,
   hanzi: id,
   pinyin: "",
   meaning: id,
   createdAt,
  });
  const first = word("一", "2026-12-28T08:00:00.000Z");
  const second = word("二", "2026-12-28T09:00:00.000Z");
  const third = word("三", "2026-12-28T10:00:00.000Z");
  const current = applySettingsUpdate(base, { customVocab: [first, second, third] });
  const removed = applyCustomVocabRemove(current, second.id);
  expect(removed.settings.customVocab).toEqual([first, third]);
  expect(applyCustomVocabRestore(removed, second).settings.customVocab).toEqual([
   first,
   second,
   third,
  ]);
 });

 it("saves a store word by its id and takes it out again", () => {
  const row = { hanzi: "注册", pinyin: "zhùcè", meaning: "đăng ký", wordId: "注册" };
  const saved = applyCustomVocabToggle(base, { ...row, placeId: "row-1" });
  expect(saved.settings.customVocab).toMatchObject([{ ...row, placeId: "row-1" }]);

  const elsewhere = { ...row, pinyin: "zhù cè", meaning: "ghi danh", placeId: "row-2" };
  expect(applyCustomVocabToggle(saved, elsewhere).settings.customVocab).toEqual([]);
  // A news article knows the written form only.
  const inNews = { hanzi: "注册", pinyin: "", meaning: "đăng ký" };
  expect(applyCustomVocabToggle(saved, inNews).settings.customVocab).toEqual([]);

  const withoutMeaning = applyCustomVocabToggle(base, { hanzi: "谢谢", pinyin: "", meaning: "" });
  expect(withoutMeaning.settings.customVocab?.[0]?.meaning).toBe("谢谢");
  expect(applyCustomVocabToggle(base, { hanzi: " ", pinyin: "", meaning: "" })).toBe(base);
 });

 it("keeps only what differs from the store when a word is edited, and nothing once it is undone", () => {
  const occurrence = (id: string, meaning: string) => ({
   id,
   wordId: "注册",
   meaning,
   pos: "",
   source: { label: id, href: id },
   isCharacterNote: false,
  });
  const entry = {
   id: "注册",
   pinyin: "zhùcè",
   hanViet: "chú sách",
   occurrences: [occurrence("row-1", "đăng ký, register"), occurrence("row-2", "đăng ký")],
  };
  const other = applyWordEdit(
   base,
   { ...entry, id: "咨询", occurrences: [] },
   {
    pinyin: "zīxún",
    hanViet: "",
    meanings: new Map(),
   },
  );

  const edited = applyWordEdit(other, entry, {
   pinyin: " zhùcè ",
   hanViet: "chú sách (ghi tên)",
   meanings: new Map([
    ["row-1", "đăng ký, mở tài khoản"],
    ["row-2", " "],
   ]),
  });
  const editedAt = expect.any(String);
  expect(edited.settings.wordEdits).toEqual({
   咨询: { pinyin: "zīxún", editedAt },
   注册: { hanviet: "chú sách (ghi tên)", editedAt },
  });
  expect(edited.settings.meaningEdits).toEqual({
   "row-1": { wordId: "注册", meaning: "đăng ký, mở tài khoản", editedAt },
  });

  const undone = applyWordEdit(edited, entry, { pinyin: "", hanViet: "", meanings: new Map() });
  expect(undone.settings.wordEdits).toEqual({ 咨询: { pinyin: "zīxún", editedAt } });
  expect(undone.settings.meaningEdits).toEqual({});
 });

 it("keeps a reading of one place until it is taken back or the word is written anew", () => {
  const entry = { id: "落", pinyin: "luò", hanViet: "lạc", occurrences: [] };
  const reading = { wordId: "落", pinyin: "lào", readings: ["lao4"] };
  const picked = applyPlacePinyinEdit(base, "row-1", reading);
  expect(picked.settings.placePinyinEdits).toEqual({
   "row-1": { ...reading, editedAt: expect.any(String) },
  });
  expect(applyReadingRemove(picked, "row-1").settings.placePinyinEdits).toEqual({});

  const draft = { pinyin: "luò", hanViet: "lạc", meanings: new Map() };
  const untouched = applyWordEdit(picked, entry, { ...draft, hanViet: "lạc, rơi" });
  expect(untouched.settings.placePinyinEdits).toEqual(picked.settings.placePinyinEdits);
  const rewritten = applyWordEdit(picked, entry, { ...draft, pinyin: "là" });
  expect(rewritten.settings.placePinyinEdits).toEqual({});
 });

 it("changes the learner's own meaning of a store word in their own item", () => {
  const typed = applyCustomVocabAdd(base, [
   { hanzi: "注册", pinyin: "zhùcè", meaning: "đăng ký tài khoản" },
   { hanzi: "内卷", pinyin: "nèijuǎn", meaning: "cạnh tranh vô ích" },
  ]);
  const [own, other] = typed.settings.customVocab ?? [];
  const entry = { id: "注册", pinyin: "zhùcè", hanViet: "chú sách", occurrences: [] };
  const draft = (meaning: string) => ({
   pinyin: entry.pinyin,
   hanViet: entry.hanViet,
   meanings: new Map([[own?.id ?? "", meaning]]),
  });
  const edited = applyWordEdit(typed, entry, draft(" mở tài khoản "));
  expect(edited.settings.customVocab).toEqual([{ ...own, meaning: "mở tài khoản" }, other]);
  expect(edited.settings.meaningEdits).toEqual({});
  // An own word always says something.
  expect(applyWordEdit(edited, entry, draft(" ")).settings.customVocab).toEqual(
   edited.settings.customVocab,
  );
 });
});
