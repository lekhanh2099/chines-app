import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { encodeWavWithLeadIn, markSpeechOutputActive, withSpeechLeadIn } from "./speech-lead-in";

const SAMPLE_RATE = 48_000;
const samples = new Float32Array([0.5, -0.5, 2]);
let isTouchDevice = true;
let clockStartMs = 0;
let decodeAudioData = vi.fn(async () => ({
 sampleRate: SAMPLE_RATE,
 getChannelData: () => samples,
}));

beforeEach(() => {
 vi.useFakeTimers();
 isTouchDevice = true;
 decodeAudioData = vi.fn(async () => ({
  sampleRate: SAMPLE_RATE,
  getChannelData: () => samples,
 }));
 vi.stubGlobal("window", { matchMedia: () => ({ matches: isTouchDevice }) });
 vi.stubGlobal(
  "OfflineAudioContext",
  class {
   decodeAudioData = decodeAudioData;
  },
 );
 // The fake clock restarts at 0, so start each test later than the previous one marked the output.
 clockStartMs += 60_000;
 vi.advanceTimersByTime(clockStartMs);
});

afterEach(() => {
 vi.useRealTimers();
 vi.unstubAllGlobals();
});

describe("withSpeechLeadIn", () => {
 it("keeps the whole clip after the silence on a touch device", async () => {
  const clip = await withSpeechLeadIn(new Blob(["mp3"]));
  expect(clip.leadInSeconds).toBe(0.6);
  const view = new DataView(await clip.blob.arrayBuffer());
  const speechStart = 44 + 0.6 * SAMPLE_RATE * 2;
  expect(view.byteLength).toBe(speechStart + samples.length * 2);
  expect(view.getInt16(speechStart - 2, true)).toBe(0);
  expect(view.getInt16(speechStart, true)).toBe(16384);
 });

 it("shortens the silence while the output is still awake from the previous clip", async () => {
  markSpeechOutputActive();
  vi.advanceTimersByTime(500);
  expect((await withSpeechLeadIn(new Blob(["mp3"]))).leadInSeconds).toBe(0.25);
  vi.advanceTimersByTime(2_000);
  expect((await withSpeechLeadIn(new Blob(["mp3"]))).leadInSeconds).toBe(0.6);
 });

 it("keeps the long silence after a clip cut off before the output woke up", async () => {
  markSpeechOutputActive(0.3);
  expect((await withSpeechLeadIn(new Blob(["mp3"]))).leadInSeconds).toBe(0.6);
 });

 it("leaves the clip alone on a computer", async () => {
  isTouchDevice = false;
  const blob = new Blob(["mp3"]);
  expect(await withSpeechLeadIn(blob)).toEqual({ blob, leadInSeconds: 0 });
  expect(decodeAudioData).not.toHaveBeenCalled();
 });

 it("plays the original clip when it cannot be decoded", async () => {
  decodeAudioData.mockRejectedValueOnce(new Error("bad data"));
  const blob = new Blob(["broken"]);
  const clip = await withSpeechLeadIn(blob);
  expect(clip.blob).toBe(blob);
  expect(clip.leadInSeconds).toBe(0);
 });
});

describe("encodeWavWithLeadIn", () => {
 it("clamps samples outside the 16-bit range", () => {
  const view = new DataView(encodeWavWithLeadIn(samples, SAMPLE_RATE, 1));
  expect(view.getInt16(44, true)).toBe(0);
  expect(view.getInt16(48, true)).toBe(-16383);
  expect(view.getInt16(50, true)).toBe(32767);
 });
});
