import { describe, expect, it } from "vitest";

import { computeWaveformPeaks, measureSpeechSpan } from "./waveform-peaks";

describe("computeWaveformPeaks", () => {
 it("scales bars so the loudest is 1 and keeps silence at 0", () => {
  const samples = new Float32Array([0, 0, 0.25, -0.5, 0, 0]);
  expect(computeWaveformPeaks(samples, 3)).toEqual([0, 1, 0]);
 });

 it("returns flat bars for an empty or silent take", () => {
  expect(computeWaveformPeaks(new Float32Array(), 2)).toEqual([0, 0]);
  expect(computeWaveformPeaks(new Float32Array(4), 2)).toEqual([0, 0]);
  expect(computeWaveformPeaks(new Float32Array(4), 0)).toEqual([]);
 });
});

describe("measureSpeechSpan", () => {
 it("ignores the silence before and after speech", () => {
  const samples = new Float32Array(100);
  samples.fill(0.5, 20, 70);
  const span = measureSpeechSpan(samples, 10);

  expect(span.startSeconds).toBeCloseTo(2);
  expect(span.endSeconds).toBeCloseTo(7);
  expect(span.durationSeconds).toBeCloseTo(5);
 });

 it("does not treat faint room noise as speech", () => {
  const samples = new Float32Array(100).fill(0.005);
  expect(measureSpeechSpan(samples, 10).durationSeconds).toBe(0);
 });

 it("keeps quiet noise out of the span when there is real speech", () => {
  const samples = new Float32Array(100).fill(0.01);
  samples.fill(0.8, 40, 60);
  expect(measureSpeechSpan(samples, 10).durationSeconds).toBeCloseTo(2);
 });
});
