import { describe, expect, it } from "vitest";

import type { UserLearningState } from "@/features/hanzihome/types";
import {
 defaultLessonTextDisplaySettings,
 emptyLearningState,
 normalizeLearningState,
} from "@/features/hanzihome/utils/learning-state";

import { mergeLearningStateAfterConflict } from "./learning-state-conflict-merge";

function stateWith(patch: Partial<UserLearningState>): UserLearningState {
 return normalizeLearningState({
  ...emptyLearningState,
  ...patch,
  settings: { ...emptyLearningState.settings, ...patch.settings },
  bookmarks: { ...emptyLearningState.bookmarks, ...patch.bookmarks },
 });
}

describe("mergeLearningStateAfterConflict", () => {
 it("leaves library orders absent when no generation has a saved preference", () => {
  const merged = mergeLearningStateAfterConflict({
   base: emptyLearningState,
   local: emptyLearningState,
   remote: emptyLearningState,
  });

  expect(merged.settings).not.toHaveProperty("libraryCollectionOrder");
  expect(merged.settings).not.toHaveProperty("libraryResumeOrder");
 });

 it("merges hidden collections by membership so both devices' changes survive", () => {
  const base = stateWith({ settings: { libraryHiddenCollections: ["group:boya"] } });
  const local = stateWith({
   settings: { libraryHiddenCollections: ["group:boya", "static:khau-ngu"] },
  });
  const remote = stateWith({ settings: { libraryHiddenCollections: ["group:other"] } });

  expect(
   mergeLearningStateAfterConflict({ base, local, remote }).settings.libraryHiddenCollections,
  ).toEqual(["group:other", "static:khau-ngu"]);
  expect(
   mergeLearningStateAfterConflict({
    base: stateWith({ settings: {} }),
    local: stateWith({ settings: { libraryHiddenCollections: ["group:boya"] } }),
    remote: stateWith({ settings: { libraryHiddenCollections: ["static:khau-ngu"] } }),
   }).settings.libraryHiddenCollections,
  ).toEqual(["static:khau-ngu", "group:boya"]);
 });

 it("keeps a pending dialogue voice choice while preserving unrelated remote changes", () => {
  const base = stateWith({ settings: {} });
  const local = stateWith({
   settings: { dialogueVoices: { a: "zh-CN-XiaoxiaoNeural", b: "zh-CN-YunjianNeural" } },
  });
  const remote = stateWith({
   settings: {
    density: "compact",
    dialogueVoices: { a: "zh-CN-XiaoyiNeural", b: "zh-CN-YunxiNeural" },
   },
  });

  const merged = mergeLearningStateAfterConflict({ base, local, remote });

  expect(merged.settings.dialogueVoices).toEqual({
   a: "zh-CN-XiaoyiNeural",
   b: "zh-CN-YunjianNeural",
  });
  expect(merged.settings.density).toBe("compact");
  expect(
   mergeLearningStateAfterConflict({ base, local: base, remote: base }).settings.dialogueVoices,
  ).toBeUndefined();
 });

 it("keeps remote library reorders when the cloned local sequences are unchanged", () => {
  const base = stateWith({
   settings: {
    libraryCollectionOrder: ["group:hanyu", "static:khau-ngu"],
    libraryResumeOrder: ["catalog:book-a", "static:khau-ngu"],
   },
  });
  const local = stateWith({
   settings: {
    libraryCollectionOrder: ["group:hanyu", "static:khau-ngu"],
    libraryResumeOrder: ["catalog:book-a", "static:khau-ngu"],
    density: "compact",
   },
  });
  const remote = stateWith({
   settings: {
    libraryCollectionOrder: ["static:khau-ngu", "group:hanyu", "static:nhip-cau"],
    libraryResumeOrder: ["static:khau-ngu", "catalog:book-a"],
   },
  });

  const merged = mergeLearningStateAfterConflict({ base, local, remote });

  expect(merged.settings.libraryCollectionOrder).toEqual(remote.settings.libraryCollectionOrder);
  expect(merged.settings.libraryResumeOrder).toEqual(remote.settings.libraryResumeOrder);
  expect(merged.settings.density).toBe("compact");
 });

 it("keeps complete local library reorders during concurrent reorders without losing unrelated remote state", () => {
  const base = stateWith({
   settings: {
    libraryCollectionOrder: ["group:hanyu", "static:khau-ngu", "static:nhip-cau"],
    libraryResumeOrder: ["catalog:book-a", "static:khau-ngu", "static:nhip-cau"],
   },
  });
  const local = stateWith({
   settings: {
    libraryCollectionOrder: ["static:khau-ngu", "group:hanyu", "static:nhip-cau"],
    libraryResumeOrder: ["static:khau-ngu", "catalog:book-a", "static:nhip-cau"],
   },
  });
  const remote = stateWith({
   settings: {
    libraryCollectionOrder: ["static:nhip-cau", "static:khau-ngu", "group:hanyu"],
    libraryResumeOrder: ["static:nhip-cau", "static:khau-ngu", "catalog:book-a"],
    density: "compact",
    bookResume: { "static:khau-ngu": { lessonId: "khau-ngu-review-04", module: "practice" } },
    lessonTextDisplayMode: { ...defaultLessonTextDisplaySettings, hanziSize: "lg" },
   },
   bookmarks: { vocab: ["saved"] },
  });

  const merged = mergeLearningStateAfterConflict({ base, local, remote });

  expect(merged.settings.libraryCollectionOrder).toEqual(local.settings.libraryCollectionOrder);
  expect(merged.settings.libraryResumeOrder).toEqual(local.settings.libraryResumeOrder);
  expect(merged.settings.density).toBe("compact");
  expect(merged.settings.bookResume).toEqual(remote.settings.bookResume);
  expect(merged.settings.lessonTextDisplayMode).toEqual(remote.settings.lessonTextDisplayMode);
  expect(merged.bookmarks.vocab).toEqual(["saved"]);
 });

 it("keeps explicit local empty resets over saved remote library orders", () => {
  const base = stateWith({
   settings: {
    libraryCollectionOrder: ["group:hanyu", "static:khau-ngu"],
    libraryResumeOrder: ["catalog:book-a", "static:khau-ngu"],
   },
  });
  const local = stateWith({ settings: { libraryCollectionOrder: [], libraryResumeOrder: [] } });
  const remote = stateWith({
   settings: {
    libraryCollectionOrder: ["static:khau-ngu", "group:hanyu"],
    libraryResumeOrder: ["static:khau-ngu", "catalog:book-a"],
   },
  });

  const merged = mergeLearningStateAfterConflict({ base, local, remote });

  expect(merged.settings.libraryCollectionOrder).toEqual([]);
  expect(merged.settings.libraryResumeOrder).toEqual([]);
 });

 it("distinguishes explicit empty local resets from absent legacy preferences", () => {
  const local = stateWith({ settings: { libraryCollectionOrder: [], libraryResumeOrder: [] } });
  const remote = stateWith({
   settings: {
    libraryCollectionOrder: ["static:khau-ngu", "group:hanyu"],
    libraryResumeOrder: ["static:khau-ngu", "catalog:book-a"],
   },
  });

  const merged = mergeLearningStateAfterConflict({ base: emptyLearningState, local, remote });

  expect(merged.settings.libraryCollectionOrder).toEqual([]);
  expect(merged.settings.libraryResumeOrder).toEqual([]);
 });

 it("preserves intentional local removals of saved library orders", () => {
  const base = stateWith({
   settings: {
    libraryCollectionOrder: ["group:hanyu", "static:khau-ngu"],
    libraryResumeOrder: ["catalog:book-a", "static:khau-ngu"],
   },
  });
  const remote = stateWith({
   settings: {
    libraryCollectionOrder: ["static:khau-ngu", "group:hanyu"],
    libraryResumeOrder: ["static:khau-ngu", "catalog:book-a"],
   },
  });

  const merged = mergeLearningStateAfterConflict({ base, local: emptyLearningState, remote });

  expect(merged.settings).not.toHaveProperty("libraryCollectionOrder");
  expect(merged.settings).not.toHaveProperty("libraryResumeOrder");
 });

 it("merges collection and resume reorders independently", () => {
  const base = stateWith({
   settings: {
    libraryCollectionOrder: ["group:hanyu", "static:khau-ngu"],
    libraryResumeOrder: ["catalog:book-a", "static:khau-ngu"],
   },
  });
  const collectionChange = stateWith({
   settings: {
    libraryCollectionOrder: ["static:khau-ngu", "group:hanyu"],
    libraryResumeOrder: ["catalog:book-a", "static:khau-ngu"],
   },
  });
  const resumeChange = stateWith({
   settings: {
    libraryCollectionOrder: ["group:hanyu", "static:khau-ngu"],
    libraryResumeOrder: ["static:khau-ngu", "catalog:book-a"],
   },
  });

  const localCollection = mergeLearningStateAfterConflict({
   base,
   local: collectionChange,
   remote: resumeChange,
  });
  const localResume = mergeLearningStateAfterConflict({
   base,
   local: resumeChange,
   remote: collectionChange,
  });

  expect(localCollection.settings.libraryCollectionOrder).toEqual(
   collectionChange.settings.libraryCollectionOrder,
  );
  expect(localCollection.settings.libraryResumeOrder).toEqual(
   resumeChange.settings.libraryResumeOrder,
  );
  expect(localResume.settings.libraryCollectionOrder).toEqual(
   collectionChange.settings.libraryCollectionOrder,
  );
  expect(localResume.settings.libraryResumeOrder).toEqual(resumeChange.settings.libraryResumeOrder);
 });

 it("merges lesson display preferences per nested field", () => {
  const base = stateWith({
   settings: { lessonTextDisplayMode: defaultLessonTextDisplaySettings },
  });
  const local = stateWith({
   settings: {
    lessonTextDisplayMode: {
     ...defaultLessonTextDisplaySettings,
     showPinyin: false,
     autoDetectPinyin: true,
    },
   },
  });
  const remote = stateWith({
   settings: {
    lessonTextDisplayMode: {
     ...defaultLessonTextDisplaySettings,
     hanziSize: "xl",
    },
   },
  });

  const merged = mergeLearningStateAfterConflict({ base, local, remote });

  expect(merged.settings.lessonTextDisplayMode).toEqual({
   ...defaultLessonTextDisplaySettings,
   showPinyin: false,
   autoDetectPinyin: true,
   hanziSize: "xl",
  });
 });

 it("uses product display defaults as the base for concurrent first-time preference edits", () => {
  const local = stateWith({
   settings: {
    lessonTextDisplayMode: {
     ...defaultLessonTextDisplaySettings,
     showMeaning: true,
    },
   },
  });
  const remote = stateWith({
   settings: {
    lessonTextDisplayMode: {
     ...defaultLessonTextDisplaySettings,
     hanziFont: "songti",
    },
   },
  });

  const merged = mergeLearningStateAfterConflict({
   base: emptyLearningState,
   local,
   remote,
  });

  expect(merged.settings.lessonTextDisplayMode).toEqual({
   ...defaultLessonTextDisplaySettings,
   showMeaning: true,
   hanziFont: "songti",
  });
 });

 it("merges concurrent custom vocabulary edits field by field", () => {
  const baseItem = {
   id: "custom-1",
   hanzi: "排期",
   pinyin: "páiqī",
   meaning: "Lên lịch",
   note: "Ghi chú gốc",
   createdAt: "2026-08-20T01:00:00.000Z",
  };
  const base = stateWith({ settings: { customVocab: [baseItem] } });
  const local = stateWith({
   settings: { customVocab: [{ ...baseItem, note: "Ghi chú cục bộ" }] },
  });
  const remote = stateWith({
   settings: { customVocab: [{ ...baseItem, meaning: "Lập lịch" }] },
  });

  const merged = mergeLearningStateAfterConflict({ base, local, remote });

  expect(merged.settings.customVocab).toEqual([
   {
    ...baseItem,
    meaning: "Lập lịch",
    note: "Ghi chú cục bộ",
   },
  ]);
 });

 it("merges the edits of store words word by word and place by place", () => {
  const first = "2026-12-28T08:00:00.000Z";
  const later = "2026-12-28T09:00:00.000Z";
  const base = stateWith({
   settings: {
    wordEdits: { undone: { pinyin: "a", editedAt: first }, both: { pinyin: "b", editedAt: first } },
    meaningEdits: { place: { wordId: "both", meaning: "cũ", editedAt: first } },
   },
  });
  const local = stateWith({
   settings: {
    wordEdits: { both: { pinyin: "máy này", editedAt: later } },
    meaningEdits: { place: { wordId: "both", meaning: "cũ", editedAt: first } },
   },
  });
  const remote = stateWith({
   settings: {
    wordEdits: {
     undone: { pinyin: "a", editedAt: first },
     both: { pinyin: "máy kia", editedAt: later },
     added: { hanviet: "thêm", editedAt: later },
    },
    meaningEdits: {},
   },
  });

  const { settings } = mergeLearningStateAfterConflict({ base, local, remote });

  expect(settings.wordEdits).toEqual({
   both: { pinyin: "máy này", editedAt: later },
   added: { hanviet: "thêm", editedAt: later },
  });
  expect(settings.meaningEdits).toEqual({});
  const untouched = mergeLearningStateAfterConflict({
   base: emptyLearningState,
   local: emptyLearningState,
   remote: emptyLearningState,
  });
  expect(untouched.settings).not.toHaveProperty("wordEdits");
  expect(untouched.settings).not.toHaveProperty("meaningEdits");
 });

 it("merges corrected readings one by one", () => {
  const edit = (pinyin: string, editedAt: string) => ({
   wordId: "落",
   pinyin,
   readings: ["lao4"],
   editedAt,
  });
  const [first, later] = ["2026-12-28T08:00:00.000Z", "2026-12-28T09:00:00.000Z"];
  const { settings } = mergeLearningStateAfterConflict({
   base: stateWith({ settings: { placePinyinEdits: { undone: edit("lào", first) } } }),
   local: stateWith({ settings: { placePinyinEdits: { here: edit("lào", later) } } }),
   remote: stateWith({
    settings: { placePinyinEdits: { undone: edit("lào", first), there: edit("là", later) } },
   }),
  });
  expect(Object.keys(settings.placePinyinEdits ?? {}).sort()).toEqual(["here", "there"]);
 });

 it("applies local bookmark additions over unrelated remote additions", () => {
  const base = stateWith({ bookmarks: { lessons: ["A"] } });
  const local = stateWith({ bookmarks: { lessons: ["A", "B"] } });
  const remote = stateWith({ bookmarks: { lessons: ["A", "C"] } });

  const merged = mergeLearningStateAfterConflict({ base, local, remote });

  expect(merged.bookmarks.lessons).toEqual(["A", "C", "B"]);
 });

 it("applies local bookmark removals while preserving unrelated remote additions", () => {
  const base = stateWith({ bookmarks: { lessons: ["A", "B"] } });
  const local = stateWith({ bookmarks: { lessons: ["B"] } });
  const remote = stateWith({ bookmarks: { lessons: ["A", "B", "C"] } });

  const merged = mergeLearningStateAfterConflict({ base, local, remote });

  expect(merged.bookmarks.lessons).toEqual(["B", "C"]);
 });
});

describe("mergeLearningStateAfterConflict book study recency", () => {
 it("keeps the later study time per book and unrelated remote changes", () => {
  const base = stateWith({
   settings: { bookLastStudiedAt: { "catalog:a": "2026-11-10T08:00:00.000Z" } },
  });
  const local = stateWith({
   settings: {
    bookResume: { "static:nhip-cau": { lessonId: "nhip-cau-lesson-03", module: "text" } },
    bookLastStudiedAt: {
     "catalog:a": "2026-11-10T08:00:00.000Z",
     "static:nhip-cau": "2026-11-12T08:00:00.000Z",
    },
   },
  });
  const remote = stateWith({
   settings: {
    density: "compact",
    bookResume: { "catalog:b": { lessonId: "b1", module: "vocab" } },
    bookLastStudiedAt: {
     "catalog:a": "2026-11-11T08:00:00.000Z",
     "catalog:b": "2026-11-11T09:00:00.000Z",
    },
   },
   bookmarks: { lessons: ["remote-lesson"] },
  });

  const merged = mergeLearningStateAfterConflict({ base, local, remote });

  expect(merged.settings.bookLastStudiedAt).toEqual({
   "catalog:a": "2026-11-11T08:00:00.000Z",
   "catalog:b": "2026-11-11T09:00:00.000Z",
   "static:nhip-cau": "2026-11-12T08:00:00.000Z",
  });
  expect(merged.settings.bookResume).toEqual({
   "catalog:b": { lessonId: "b1", module: "vocab" },
   "static:nhip-cau": { lessonId: "nhip-cau-lesson-03", module: "text" },
  });
  expect(merged.settings.density).toBe("compact");
  expect(merged.bookmarks.lessons).toEqual(["remote-lesson"]);
 });

 it("keeps a newer remote study time over an older local one for the same book", () => {
  const base = stateWith({});
  const local = stateWith({
   settings: { bookLastStudiedAt: { "static:khau-ngu": "2026-11-12T08:00:00.000Z" } },
  });
  const remote = stateWith({
   settings: { bookLastStudiedAt: { "static:khau-ngu": "2026-11-13T08:00:00.000Z" } },
  });
  expect(
   mergeLearningStateAfterConflict({ base, local, remote }).settings.bookLastStudiedAt,
  ).toEqual({ "static:khau-ngu": "2026-11-13T08:00:00.000Z" });
 });

 it("leaves study times absent for legacy generations", () => {
  const merged = mergeLearningStateAfterConflict({
   base: emptyLearningState,
   local: emptyLearningState,
   remote: emptyLearningState,
  });
  expect(merged.settings).not.toHaveProperty("bookLastStudiedAt");
 });
});
