import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

const SAMPLE_RATE = 48_000;
const samples = new Float32Array([0.5, -0.5, 2]);
const decodeAudioData = vi.fn(async () => ({
 sampleRate: SAMPLE_RATE,
 getChannelData: () => samples,
}));
let isTouchDevice = true;
let contexts: TestAudioContext[] = [];

class TestAudioContext {
 state = "suspended";
 sampleRate = 4;
 destination = {};
 onstatechange = () => {};
 close = vi.fn(async () => {});
 resume = vi.fn(async () => this.setState("running"));
 constructor() {
  contexts.push(this);
 }
 setState(state: string) {
  this.state = state;
  this.onstatechange();
 }
 createBuffer() {
  return { getChannelData: () => new Float32Array(4) };
 }
 createBufferSource() {
  return { connect: () => {}, start: () => {} };
 }
}

// Each test gets a fresh module, because the output's state lives in it.
async function loadModule() {
 vi.resetModules();
 return import("./speech-lead-in");
}

beforeEach(() => {
 vi.useFakeTimers();
 isTouchDevice = true;
 contexts = [];
 decodeAudioData.mockClear();
 vi.stubGlobal("window", { matchMedia: () => ({ matches: isTouchDevice }) });
 vi.stubGlobal("AudioContext", TestAudioContext);
 vi.stubGlobal(
  "OfflineAudioContext",
  class {
   decodeAudioData = decodeAudioData;
  },
 );
});

afterEach(() => {
 vi.useRealTimers();
 vi.unstubAllGlobals();
});

describe("withSpeechLeadIn", () => {
 it("puts silence in front of the whole clip while the output wakes up", async () => {
  const { wakeSpeechOutput, withSpeechLeadIn } = await loadModule();
  wakeSpeechOutput();
  vi.advanceTimersByTime(400);
  const clip = await withSpeechLeadIn(new Blob(["mp3"]));
  expect(clip.leadInSeconds).toBeCloseTo(0.6);
  const view = new DataView(await clip.blob.arrayBuffer());
  const speechStart = 44 + 0.6 * SAMPLE_RATE * 2;
  expect(view.byteLength).toBe(speechStart + samples.length * 2);
  expect(view.getInt16(speechStart - 2, true)).toBe(0);
  expect(view.getInt16(speechStart, true)).toBe(16384);
 });

 it("plays the next word at once after a pause for typing", async () => {
  const { wakeSpeechOutput, withSpeechLeadIn } = await loadModule();
  wakeSpeechOutput();
  vi.advanceTimersByTime(20_000);
  wakeSpeechOutput();
  const blob = new Blob(["mp3"]);
  expect(await withSpeechLeadIn(blob)).toEqual({ blob, leadInSeconds: 0 });
  expect(contexts).toHaveLength(1);
 });

 it("lets the output sleep a minute after the last clip and wakes it again for the next", async () => {
  const { wakeSpeechOutput, withSpeechLeadIn } = await loadModule();
  wakeSpeechOutput();
  vi.advanceTimersByTime(60_000);
  expect(contexts[0]?.close).toHaveBeenCalledOnce();
  wakeSpeechOutput();
  expect(contexts).toHaveLength(2);
  expect((await withSpeechLeadIn(new Blob(["mp3"]))).leadInSeconds).toBe(1);
 });

 it("counts an interrupted output as asleep", async () => {
  const { wakeSpeechOutput, withSpeechLeadIn } = await loadModule();
  wakeSpeechOutput();
  vi.advanceTimersByTime(5_000);
  contexts[0]?.setState("interrupted");
  expect((await withSpeechLeadIn(new Blob(["mp3"]))).leadInSeconds).toBe(1);
 });

 it("leaves the clip and the output alone on a computer", async () => {
  isTouchDevice = false;
  const { wakeSpeechOutput, withSpeechLeadIn } = await loadModule();
  wakeSpeechOutput();
  const blob = new Blob(["mp3"]);
  expect(await withSpeechLeadIn(blob)).toEqual({ blob, leadInSeconds: 0 });
  expect(contexts).toHaveLength(0);
 });

 it("plays the original clip when it cannot be decoded", async () => {
  const { withSpeechLeadIn } = await loadModule();
  decodeAudioData.mockRejectedValueOnce(new Error("bad data"));
  const blob = new Blob(["broken"]);
  const clip = await withSpeechLeadIn(blob);
  expect(clip.blob).toBe(blob);
  expect(clip.leadInSeconds).toBe(0);
 });
});

describe("encodeWavWithLeadIn", () => {
 it("clamps samples outside the 16-bit range", async () => {
  const { encodeWavWithLeadIn } = await loadModule();
  const view = new DataView(encodeWavWithLeadIn(samples, SAMPLE_RATE, 1));
  expect(view.getInt16(44, true)).toBe(0);
  expect(view.getInt16(48, true)).toBe(-16383);
  expect(view.getInt16(50, true)).toBe(32767);
 });
});
