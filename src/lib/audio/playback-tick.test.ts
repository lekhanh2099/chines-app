import { describe, expect, it } from "vitest";

import { playbackTickDelay } from "./playback-tick";

describe("playbackTickDelay", () => {
 it("reports the position at most ten times a second", () => {
  expect(playbackTickDelay(0, 5, 1)).toBe(100);
  expect(playbackTickDelay(0, Infinity, 1)).toBe(100);
 });

 it("wakes when playback reaches the boundary, at the current speed", () => {
  expect(playbackTickDelay(4.96, 5, 1)).toBeCloseTo(40);
  expect(playbackTickDelay(4.92, 5, 2)).toBeCloseTo(40);
  expect(playbackTickDelay(4.96, 5, 0.5)).toBeCloseTo(80);
 });

 it("never spins while the audio clock trails the boundary", () => {
  expect(playbackTickDelay(4.9999, 5, 1)).toBe(10);
 });
});
