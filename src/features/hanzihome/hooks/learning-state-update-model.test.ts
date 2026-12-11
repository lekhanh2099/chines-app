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
 applyCustomVocabToggleByHanzi,
 applyCustomVocabUpdate,
 applySettingsUpdate,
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

 it("adds, updates, removes and toggles custom vocab by hanzi", () => {
  const added = applyCustomVocabAdd(base, [
   { hanzi: " 你好 ", pinyin: "nǐ hǎo", meaning: " xin chào " },
   { hanzi: "", pinyin: "", meaning: "ignored" },
  ]);
  const [item] = added.settings.customVocab ?? [];
  expect(added.settings.customVocab).toHaveLength(1);
  expect(item?.hanzi).toBe("你好");
  expect(item?.meaning).toBe("xin chào");

  const id = item?.id ?? "";
  const updated = applyCustomVocabUpdate(added, id, { meaning: "  ", note: " lưu ý " });
  expect(updated.settings.customVocab?.[0]?.meaning).toBe("xin chào");
  expect(updated.settings.customVocab?.[0]?.note).toBe("lưu ý");

  expect(applyCustomVocabRemove(updated, id).settings.customVocab).toEqual([]);

  const toggledOff = applyCustomVocabToggleByHanzi(updated, {
   hanzi: "你好",
   pinyin: "",
   meaning: "",
  });
  expect(toggledOff.settings.customVocab).toEqual([]);
  const toggledOn = applyCustomVocabToggleByHanzi(base, { hanzi: "谢谢", pinyin: "", meaning: "" });
  expect(toggledOn.settings.customVocab?.[0]?.meaning).toBe("谢谢");
  expect(applyCustomVocabToggleByHanzi(base, { hanzi: " ", pinyin: "", meaning: "" })).toBe(base);
 });
});
