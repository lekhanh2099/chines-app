import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

const SAMPLE_RATE = 48_000;
const samples = new Float32Array([0.5, -0.5, 2]);
const decodeAudioData = vi.fn(async () => ({
 sampleRate: SAMPLE_RATE,
 getChannelData: () => samples,
}));
let isTouchDevice = true;
let userAgent = "";
let contexts: TestAudioContext[] = [];

class TestAudioContext {
 state = "suspended";
 currentTime = 0;
 destination = { name: "speakers" };
 onstatechange = () => {};
 lastReport = 0;
 toneLevel = { value: 0, setTargetAtTime: vi.fn() };
 routed: { element: HTMLAudioElement; output: object }[] = [];
 close = vi.fn(async () => {});
 resume = vi.fn(async () => this.setState("running"));
 suspend = vi.fn(async () => this.setState("suspended"));
 constructor() {
  contexts.push(this);
 }
 setState(state: string) {
  this.state = state;
  this.onstatechange();
 }
 getOutputTimestamp() {
  return { performanceTime: this.lastReport || performance.now() };
 }
 createOscillator() {
  return { frequency: { value: 0 }, connect: (node: object) => node, start: () => {} };
 }
 createGain() {
  return { gain: this.toneLevel, connect: (node: object) => node };
 }
 createMediaElementSource(element: HTMLAudioElement) {
  return { connect: (output: object) => this.routed.push({ element, output }) };
 }
}

class TestAudio extends EventTarget {
 paused = false;
}

// Each test gets a fresh module, because the output's state lives in it.
async function loadModule() {
 vi.resetModules();
 return import("./speech-lead-in");
}

beforeEach(() => {
 vi.useFakeTimers();
 isTouchDevice = true;
 userAgent = "Mozilla/5.0 (Linux; Android 16) Chrome/159";
 contexts = [];
 decodeAudioData.mockClear();
 vi.stubGlobal("window", { matchMedia: () => ({ matches: isTouchDevice }) });
 vi.stubGlobal("navigator", {
  get userAgent() {
   return userAgent;
  },
 });
 vi.stubGlobal("AudioContext", TestAudioContext);
 vi.stubGlobal("Audio", TestAudio);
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
  vi.advanceTimersByTime(61_000);
  expect(contexts[0]?.toneLevel.setTargetAtTime).toHaveBeenLastCalledWith(0, 0, 0.05);
  expect(contexts[0]?.suspend).toHaveBeenCalledOnce();
  wakeSpeechOutput();
  expect(contexts).toHaveLength(1);
  expect(contexts[0]?.state).toBe("running");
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

describe("playThroughAwakeOutput", () => {
 it("sends a clip through the output that is kept awake", async () => {
  const { playThroughAwakeOutput, wakeSpeechOutput } = await loadModule();
  wakeSpeechOutput();
  vi.advanceTimersByTime(20_000);
  const audio = new Audio();
  playThroughAwakeOutput(audio);
  expect(contexts[0]?.routed).toEqual([{ element: audio, output: contexts[0]?.destination }]);
 });

 it("keeps the output on while a long clip plays, and turns it on when a paused one goes on", async () => {
  const { playThroughAwakeOutput, wakeSpeechOutput } = await loadModule();
  wakeSpeechOutput();
  const audio = new TestAudio();
  vi.stubGlobal(
   "Audio",
   class {
    constructor() {
     return audio;
    }
   },
  );
  playThroughAwakeOutput(new Audio());
  vi.advanceTimersByTime(90_000);
  expect(contexts[0]?.suspend).not.toHaveBeenCalled();
  audio.paused = true;
  vi.advanceTimersByTime(90_000);
  expect(contexts[0]?.state).toBe("suspended");
  audio.dispatchEvent(new Event("play"));
  expect(contexts[0]?.state).toBe("running");
 });

 it("lets the clip play by itself while the output is not running", async () => {
  const { playThroughAwakeOutput, wakeSpeechOutput } = await loadModule();
  playThroughAwakeOutput(new Audio());
  expect(contexts).toHaveLength(0);
  wakeSpeechOutput();
  contexts[0]?.setState("interrupted");
  playThroughAwakeOutput(new Audio());
  expect(contexts[0]?.routed).toHaveLength(0);
 });

 it("replaces an output that stopped without saying so", async () => {
  const { playThroughAwakeOutput, wakeSpeechOutput } = await loadModule();
  wakeSpeechOutput();
  vi.advanceTimersByTime(5_000);
  if (contexts[0]) contexts[0].lastReport = performance.now() - 2_000;
  playThroughAwakeOutput(new Audio());
  expect(contexts[0]?.routed).toHaveLength(0);
  wakeSpeechOutput();
  expect(contexts[0]?.close).toHaveBeenCalledOnce();
  expect(contexts[1]?.state).toBe("running");
 });

 it("lets the clip play by itself on an iPhone", async () => {
  userAgent = "Mozilla/5.0 (iPhone; CPU iPhone OS 26_0 like Mac OS X)";
  const { playThroughAwakeOutput, wakeSpeechOutput } = await loadModule();
  wakeSpeechOutput();
  playThroughAwakeOutput(new Audio());
  expect(contexts[0]?.routed).toHaveLength(0);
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
