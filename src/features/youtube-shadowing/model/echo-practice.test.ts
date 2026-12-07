import { describe, expect, it } from "vitest";

import {
 clampSentenceIndex,
 compareEchoPace,
 echoRecordingLimitSeconds,
 resolveEchoStep,
} from "./echo-practice";

describe("resolveEchoStep", () => {
 const untouched = {
  heardModel: false,
  hasRecording: false,
  comparedRecording: false,
 };

 it("walks listen, speak, compare, rate in order", () => {
  expect(resolveEchoStep(untouched)).toBe("listen");
  expect(resolveEchoStep({ ...untouched, heardModel: true })).toBe("speak");
  expect(resolveEchoStep({ ...untouched, heardModel: true, hasRecording: true })).toBe("compare");
  expect(
   resolveEchoStep({ ...untouched, heardModel: true, hasRecording: true, comparedRecording: true }),
  ).toBe("rate");
 });
});

describe("compareEchoPace", () => {
 it("counts a small difference as matched", () => {
  expect(compareEchoPace(4.2, 4.5).pace).toBe("matched");
 });

 it("reports how much slower or faster the learner was", () => {
  const slower = compareEchoPace(4.2, 4.9);
  expect(slower.pace).toBe("slower");
  expect(slower.differenceSeconds).toBeCloseTo(0.7);
  expect(compareEchoPace(4.2, 3.2).pace).toBe("faster");
 });

 it("widens the tolerance for long sentences", () => {
  expect(compareEchoPace(10, 11).pace).toBe("matched");
 });
});

describe("clampSentenceIndex", () => {
 it("keeps the index inside the script", () => {
  expect(clampSentenceIndex(-1, 3)).toBe(0);
  expect(clampSentenceIndex(9, 3)).toBe(2);
  expect(clampSentenceIndex(2, 0)).toBe(0);
 });
});

describe("echoRecordingLimitSeconds", () => {
 it("allows twice the sentence length within fixed bounds", () => {
  expect(echoRecordingLimitSeconds(4.2)).toBeCloseTo(8.4);
  expect(echoRecordingLimitSeconds(1)).toBe(4);
  expect(echoRecordingLimitSeconds(60)).toBe(45);
 });

 it("falls back to the upper bound when the sentence has no timing", () => {
  expect(echoRecordingLimitSeconds(0)).toBe(45);
 });
});
