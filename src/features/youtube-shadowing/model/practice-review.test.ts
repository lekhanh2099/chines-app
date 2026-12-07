import { describe, expect, it } from "vitest";

import { echoRatingSchema } from "./echo-practice";
import {
 chaseLengthSchema,
 measureSpeakingRate,
 resolveChaseRange,
 resolveMarkedRange,
 resolvePracticeWeek,
 summarizePracticeRatings,
} from "./practice-review";

const rating = echoRatingSchema.enum;
const segments = [
 { startMs: 0, endMs: 2000, text: "大家好" },
 { startMs: 2500, endMs: 6500, text: "欢迎收看今天的节目！" },
 { startMs: 7000, endMs: 9000, text: "AI 时代" },
 { startMs: 9000, endMs: 12_000, text: "未来已来" },
];

describe("summarizePracticeRatings", () => {
 it("groups rated sentences and ignores ratings beyond the script", () => {
  const summary = summarizePracticeRatings(
   { "0": rating.good, "1": rating.again, "3": rating.ok, "9": rating.good },
   4,
  );
  expect(summary.indexesByRating).toEqual({ again: [1], ok: [3], good: [0] });
  expect(summary.ratedCount).toBe(3);
  expect(summary.isComplete).toBe(false);
 });

 it("is complete once every sentence has a rating", () => {
  expect(summarizePracticeRatings({ "0": rating.ok, "1": rating.good }, 2).isComplete).toBe(true);
  expect(summarizePracticeRatings({}, 0).isComplete).toBe(false);
 });
});

describe("measureSpeakingRate", () => {
 it("counts Chinese characters per minute of spoken time", () => {
  // 3 + 9 + 2 + 4 characters in 2 + 4 + 2 + 3 seconds.
  expect(measureSpeakingRate(segments)).toBe(Math.round((18 * 60) / 11));
 });

 it("is 0 without timed sentences", () => {
  expect(measureSpeakingRate([{ startMs: 0, endMs: 0, text: "大家好" }])).toBe(0);
 });
});

describe("resolveChaseRange", () => {
 it("covers the chosen number of sentences and stops at the end of the script", () => {
  expect(resolveChaseRange(segments, 1, chaseLengthSchema.enum["3"])).toEqual({
   startMs: 2500,
   endMs: 12_000,
   firstIndex: 1,
   lastIndex: 3,
  });
  expect(resolveChaseRange(segments, 2, chaseLengthSchema.enum["8"])?.lastIndex).toBe(3);
 });

 it("starts at the first sentence when none is active and runs to the end for all", () => {
  expect(resolveChaseRange(segments, -1, chaseLengthSchema.enum.all)).toEqual({
   startMs: 0,
   endMs: 12_000,
   firstIndex: 0,
   lastIndex: 3,
  });
  expect(resolveChaseRange([], 0, chaseLengthSchema.enum["3"])).toBeUndefined();
 });
});

describe("resolveMarkedRange", () => {
 it("needs both marks in order", () => {
  expect(resolveMarkedRange(4000, 9000)).toEqual({
   startMs: 4000,
   endMs: 9000,
   firstIndex: -1,
   lastIndex: -1,
  });
  expect(resolveMarkedRange(-1, 9000)).toBeUndefined();
  expect(resolveMarkedRange(9000, 4000)).toBeUndefined();
 });
});

describe("resolvePracticeWeek", () => {
 it("lists Monday to Sunday and marks practised days", () => {
  // 2026-12-09 is a Wednesday.
  const week = resolvePracticeWeek(
   ["2026-12-09", "2026-12-07", "2026-11-30"],
   new Date(2026, 11, 9),
  );
  expect(week.map((day) => day.dateKey)).toEqual([
   "2026-12-07",
   "2026-12-08",
   "2026-12-09",
   "2026-12-10",
   "2026-12-11",
   "2026-12-12",
   "2026-12-13",
  ]);
  expect(week.map((day) => day.practised)).toEqual([true, false, true, false, false, false, false]);
  expect(week.findIndex((day) => day.isToday)).toBe(2);
 });

 it("keeps Sunday in the week that started on Monday", () => {
  const week = resolvePracticeWeek([], new Date(2026, 11, 13));
  expect(week[0]?.dateKey).toBe("2026-12-07");
  expect(week[6]?.isToday).toBe(true);
 });
});
