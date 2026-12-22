import { describe, expect, it } from "vitest";

import {
 mergeShadowingProgress,
 newestProgressFirst,
 shadowingProgressStamp,
} from "./shadowing-progress-merge";
import { nextSaveTime } from "./save-time";
import type { ShadowingProgress } from "./youtube-transcript.schemas";

function script(texts: string[], withTimings = false) {
 return texts.map((text, index) => ({
  startMs: index * 1000,
  endMs: index * 1000 + 900,
  text,
  ...(withTimings && {
   wordTimings: [{ startMs: index * 1000, endMs: index * 1000 + 900, startIndex: 0, endIndex: 1 }],
  }),
 }));
}

const common: ShadowingProgress = {
 videoId: "aaaaaaaaaaa",
 title: "智能时代",
 positionMs: 0,
 sentenceIndex: 0,
 mode: "echo",
 savedAt: "2026-12-07T03:00:00.000Z",
 source: "youtube",
 isTimed: true,
 segments: script(["你好", "再见"]),
 translations: [],
};
const commonStamp = shadowingProgressStamp(common);

/** Both orders of the two copies, which must agree on the content. */
function merge(left: ShadowingProgress, right: ShadowingProgress, agreedStamp = commonStamp) {
 const merged = mergeShadowingProgress(left, right, agreedStamp);
 expect(mergeShadowingProgress(right, left, agreedStamp)).toEqual(merged);
 for (const copy of [left, right, merged]) {
  expect(shadowingProgressStamp(mergeShadowingProgress(merged, copy, agreedStamp))).toBe(
   shadowingProgressStamp(merged),
  );
 }
 return merged;
}

describe("mergeShadowingProgress", () => {
 it("resumes where the learner practised last", () => {
  const phone = { ...common, sentenceIndex: 1, savedAt: "2026-12-07T04:00:00.000Z" };
  const laptop = { ...common, sentenceIndex: 5, savedAt: "2026-12-07T03:30:00.000Z" };
  expect(merge(phone, laptop)).toEqual(phone);
 });

 it("does not take a video that was only opened for a return to its start", () => {
  const practised: ShadowingProgress = {
   ...common,
   positionMs: 41_000,
   sentenceIndex: 40,
   mode: "shadowing",
   source: "gemini",
   segments: script(["你好！", "再见"]),
   translations: ["Xin chào", "Tạm biệt"],
  };
  const opened = { ...common, title: "", savedAt: "2026-12-07T04:00:00.000Z" };
  // The position belongs to the sentences it was reached in, so both stay together.
  expect(merge(practised, opened, "")).toEqual(practised);
  // A common version that was only opened as well is no progress either.
  expect(merge(practised, opened, commonStamp)).toEqual(practised);
  expect(merge(practised, opened, shadowingProgressStamp(opened))).toEqual(practised);

  // Going back to the start of a video that both devices practised is meant.
  const restarted = { ...practised, positionMs: 0, sentenceIndex: 0, savedAt: opened.savedAt };
  const continued = { ...practised, sentenceIndex: 41, savedAt: "2026-12-07T03:30:00.000Z" };
  expect(merge(continued, restarted, shadowingProgressStamp(practised))).toEqual(restarted);
 });

 it("keeps a script that was pasted for a video practised elsewhere", () => {
  const practised: ShadowingProgress = { ...common, sentenceIndex: 1, source: "manual" };
  const pasted: ShadowingProgress = {
   ...common,
   source: "manual",
   segments: script(["大家好", "再见"]),
   savedAt: "2026-12-07T04:00:00.000Z",
  };
  const joined = { ...practised, segments: pasted.segments };
  expect(mergeShadowingProgress(practised, pasted, "")).toEqual(joined);
  expect(mergeShadowingProgress(pasted, practised, "")).toEqual(joined);
 });

 it("notices a correction that leaves the script as long as it was", () => {
  const corrected = { ...common, segments: script(["您好", "再见"]) };
  const practised = { ...common, sentenceIndex: 1, savedAt: "2026-12-07T04:00:00.000Z" };
  expect(merge(corrected, practised)).toEqual({ ...practised, segments: corrected.segments });
  expect(merge({ ...corrected, savedAt: "2026-12-07T05:00:00.000Z" }, practised).segments).toEqual(
   corrected.segments,
  );
 });

 it("keeps a translation finished on one device while the other practised on", () => {
  const translated = { ...common, translations: ["Xin chào", "Tạm biệt"] };
  const practised = { ...common, sentenceIndex: 1, savedAt: "2026-12-07T04:00:00.000Z" };
  expect(merge(translated, practised)).toEqual({
   ...practised,
   translations: ["Xin chào", "Tạm biệt"],
  });
  // Also when the common version is unknown.
  expect(merge(translated, practised, "").translations).toHaveLength(2);
 });

 it("keeps the script that was replaced, not the one that was only practised", () => {
  const replaced: ShadowingProgress = {
   ...common,
   source: "manual",
   isTimed: false,
   segments: script(["你好吗", "我很好", "再见"]),
  };
  const practised = { ...common, sentenceIndex: 1, savedAt: "2026-12-07T04:00:00.000Z" };
  expect(merge(replaced, practised)).toEqual({
   ...practised,
   source: "manual",
   isTimed: false,
   segments: replaced.segments,
  });
 });

 it("keeps a pasted script when it is unknown which copy changed", () => {
  const pasted: ShadowingProgress = { ...common, source: "manual", segments: script(["你们好"]) };
  const later = { ...common, savedAt: "2026-12-07T04:00:00.000Z" };
  expect(merge(pasted, later, "")).toMatchObject({
   source: "manual",
   savedAt: later.savedAt,
   segments: pasted.segments,
  });
  // Of two pasted scripts the later one stays.
  const laterPasted: ShadowingProgress = {
   ...later,
   source: "manual",
   segments: script(["大家好", "再见"]),
  };
  expect(merge(pasted, laterPasted, "")).toEqual(laterPasted);
 });

 it("never replaces a script with an empty one", () => {
  const empty = { ...common, segments: [], savedAt: "2026-12-07T04:00:00.000Z" };
  expect(merge(empty, common, "").segments).toEqual(common.segments);
 });

 it("keeps this device's word timings, which synced copies lack", () => {
  const withTimings = { ...common, segments: script(["你好", "再见"], true) };
  const synced = { ...common, sentenceIndex: 1, savedAt: "2026-12-07T04:00:00.000Z" };
  expect(shadowingProgressStamp(withTimings)).toBe(commonStamp);
  expect(merge(withTimings, synced)).toEqual({ ...synced, segments: withTimings.segments });
  // Timings of another cut of the same text do not belong to it.
  const shifted = {
   ...synced,
   segments: synced.segments.map((segment) => ({ ...segment, endMs: segment.endMs + 50 })),
  };
  expect(merge(withTimings, shifted).segments).toEqual(shifted.segments);
 });

 it("lists the latest save first", () => {
  const later = { ...common, videoId: "bbbbbbbbbbb", savedAt: "2026-12-07T04:00:00.000Z" };
  expect([common, later].toSorted(newestProgressFirst)).toEqual([later, common]);
 });
});

describe("nextSaveTime", () => {
 it("is the current time, or just after the replaced save when the clock is behind it", () => {
  const previous = "2026-12-07T03:00:00.000Z";
  expect(nextSaveTime(previous, "2026-12-07T04:00:00.000Z")).toBe("2026-12-07T04:00:00.000Z");
  expect(nextSaveTime(previous, "2026-12-07T02:00:00.000Z")).toBe("2026-12-07T03:00:00.001Z");
  expect(nextSaveTime(previous, previous)).toBe("2026-12-07T03:00:00.001Z");
 });
});
