import { renderToStaticMarkup } from "react-dom/server";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { useTTS } from "./useTTS";
import { fetchMandarinAudioBlob } from "@/features/hanzihome/hooks/useFastMandarinSpeech";
import { loadTTSAudio, prefetchTTSAudio, sequenceSynthesisRate } from "./tts/tts-audio-request";
import { useTTSAudioElement } from "./tts/useTTSAudioElement";
import { useTTSPlaybackCore } from "./tts/useTTSPlaybackCore";
import { markSpeechOutputActive, withSpeechLeadIn } from "@/lib/audio/speech-lead-in";
import { getCachedAudio } from "@/lib/audio/tts-cache";
import { createMandarinReaderSpeechService } from "@/features/speech/MandarinTtsProvider";
import { cookReaderData } from "@/features/reader/model/cook-reader-data";
import { createReaderStore } from "@/features/reader/runtime/reader-store";
import { createReaderPlayback } from "@/features/reader/runtime/reader-playback";
import {
 DEFAULT_DIALOGUE_VOICE_A,
 DEFAULT_DIALOGUE_VOICE_B,
 dialogueVoiceStore,
} from "@/stores/speech/dialogue-voice-store";

// The vocabulary voice pack has no clip for these texts, so speech goes to synthesis.
vi.mock("@/lib/audio/voice-pack", () => ({
 voicePackClipUrl: async () => "",
 loadVoicePackClip: async () => new Blob(),
}));

vi.mock("@/lib/audio/tts-cache", () => ({
 buildCacheKey: (text: string, voice: string, rate: number) => `${voice}:${rate}:${text}`,
 getCachedAudio: vi.fn(async () => null),
 setCachedAudio: async () => {},
}));

// Clips have no silence in front, as on a desktop, unless a test prepares one.
vi.mock("@/lib/audio/speech-lead-in", () => ({
 markSpeechOutputActive: vi.fn(),
 withSpeechLeadIn: vi.fn(async (blob: Blob) => ({ blob, leadInSeconds: 0 })),
}));

const audioInstances: TestAudio[] = [];
class TestAudio {
 paused = true;
 ended = false;
 duration = 10;
 currentTime = 0;
 playbackRate = 1;
 onended = () => {};
 onerror = () => {};
 onpause = () => {};
 onplay = () => {};
 onloadedmetadata = () => {};
 ontimeupdate = () => {};
 constructor() {
  audioInstances.push(this);
 }
 play = vi.fn(async () => {
  this.paused = false;
  this.onplay?.();
 });
 pause = vi.fn(() => {
  this.paused = true;
  this.onpause?.();
 });
 removeAttribute = vi.fn();
 load = vi.fn();
}

const fetchAudio = vi.fn<typeof fetch>();

// SSR captures the real hook callbacks/refs. It does not test React effects,
// rerenders or browser media behavior; audio and network are controlled here.
function controller() {
 const captures: ReturnType<typeof useTTS>[] = [];
 function Probe() {
  captures.push(useTTS());
  return null;
 }
 renderToStaticMarkup(<Probe />);
 const tts = captures[0];
 if (!tts) throw new Error("Missing TTS controller");
 return tts;
}

async function activeAudio(index = 0) {
 await vi.waitFor(() => expect(audioInstances.length).toBeGreaterThan(index));
 const audio = audioInstances[index];
 if (!audio) throw new Error("Missing audio");
 return audio;
}

beforeEach(() => {
 audioInstances.length = 0;
 fetchAudio.mockReset();
 fetchAudio.mockImplementation(async (_url, init) =>
  init?.method === "POST"
   ? new Response(new Blob(["audio"]))
   : Response.json([
      { name: "Voice", shortName: "zh-CN-Voice", gender: "Female", locale: "zh-CN" },
     ]),
 );
 vi.stubGlobal("Audio", TestAudio);
 vi.stubGlobal("fetch", fetchAudio);
 vi.spyOn(URL, "createObjectURL").mockReturnValue("blob:tts-test");
 vi.spyOn(URL, "revokeObjectURL").mockImplementation(() => {});
});
afterEach(() => {
 vi.unstubAllGlobals();
 vi.restoreAllMocks();
});

describe("useTTS terminal lifecycle", () => {
 it("shares one cache read and synthesis across flashcards, dictation and playback", async () => {
  const voice = "zh-CN-Voice";
  const reads = vi.mocked(getCachedAudio);
  reads.mockClear();
  const stopped = new AbortController();
  const first = fetchMandarinAudioBlob("请坐", voice, 1, stopped.signal);
  const warmup = prefetchTTSAudio("请坐", voice, 1);
  const playback = loadTTSAudio("请坐", voice, 1, new AbortController());
  stopped.abort();
  expect(await first).toBeNull();
  expect(await playback).toBe(await warmup);
  expect(reads).toHaveBeenCalledOnce();
  expect(fetchAudio).toHaveBeenCalledOnce();
 });

 it("shares the same dictation request across warmup, download and playback", async () => {
  const rate = sequenceSynthesisRate(0.6);
  expect(rate).toBe(0.75);
  expect(sequenceSynthesisRate(1.15)).toBe(1.15);
  expect(sequenceSynthesisRate(1.3)).toBe(1.25);
  const warmup = prefetchTTSAudio("请坐", "zh-CN-Voice", rate);
  const download = prefetchTTSAudio("请坐", "zh-CN-Voice", rate);
  const playback = loadTTSAudio("请坐", "zh-CN-Voice", rate, new AbortController());
  expect(await download).toBe(await warmup);
  expect(await playback).toBe(await warmup);
  expect(fetchAudio).toHaveBeenCalledOnce();
 });

 it("releases a failed prefetch so the missing sentence can be retried", async () => {
  fetchAudio.mockResolvedValueOnce(new Response(null, { status: 503 }));
  await expect(prefetchTTSAudio("请坐", "zh-CN-Voice", 1)).rejects.toThrow("503");
  await expect(prefetchTTSAudio("请坐", "zh-CN-Voice", 1)).resolves.toBeInstanceOf(Blob);
  expect(fetchAudio).toHaveBeenCalledTimes(2);
 });

 it("plays a cached dialogue voice without waiting for the network after a reload", async () => {
  vi.mocked(getCachedAudio).mockResolvedValueOnce(new Blob(["cached"]));
  fetchAudio.mockRejectedValue(new Error("offline"));
  const pending = controller().speakWithLifecycle("你好", { voiceName: "zh-CN-VoiceA", rate: 1 });
  const audio = await activeAudio();
  expect(getCachedAudio).toHaveBeenCalledWith("zh-CN-VoiceA:1:你好");
  expect(fetchAudio).not.toHaveBeenCalled();
  audio.onended();
  await expect(pending).resolves.toMatchObject({ completed: true });
 });

 it("chunks a long Reader segment within the existing TTS limit and settles after the final audio", async () => {
  const tts = controller();
  const onProgress = vi.fn();
  const complete = vi.fn();
  const text = "你".repeat(9_999) + "😀好";
  const pending = tts.speakWithLifecycle(text, { rate: 1, onProgress });
  void pending.then(complete);
  const first = await activeAudio();
  expect(fetchAudio).toHaveBeenCalledWith(
   "/api/tts",
   expect.objectContaining({
    body: JSON.stringify({ text: "你".repeat(9_999), voice: "zh-CN-Voice", rate: 1 }),
   }),
  );
  first.currentTime = 5;
  first.ontimeupdate();
  expect(onProgress).toHaveBeenLastCalledWith(4_999.5 / text.length);
  tts.setPlaybackRate(0.75);
  first.onended();
  const second = await activeAudio(1);
  expect(complete).not.toHaveBeenCalled();
  expect(fetchAudio).toHaveBeenCalledWith(
   "/api/tts",
   expect.objectContaining({
    body: JSON.stringify({ text: "😀好", voice: "zh-CN-Voice", rate: 0.75 }),
   }),
  );
  second.onended();
  await expect(pending).resolves.toEqual({ completed: true, cancelled: false });
 });
 it("reports time, duration and progress of the speech without the silence in front", async () => {
  const setCurrentTimeSeconds = vi.fn();
  const setDurationSeconds = vi.fn();
  const setProgress = vi.fn();
  const onProgress = vi.fn();
  const captures: ReturnType<typeof useTTSAudioElement>[] = [];
  function Probe() {
   const core = useTTSPlaybackCore();
   core.lifecycleRef.current = { rate: 1, onProgress, resolve: () => {}, reject: () => {} };
   captures.push(
    useTTSAudioElement({ ...core, setCurrentTimeSeconds, setDurationSeconds, setProgress }),
   );
   return null;
  }
  renderToStaticMarkup(<Probe />);
  captures[0]?.playBlob({ blob: new Blob(["audio"]), leadInSeconds: 2 }, 0, "你好");
  const audio = await activeAudio();
  expect(onProgress).toHaveBeenLastCalledWith(0);

  audio.currentTime = 1.5;
  audio.ontimeupdate();
  expect(setCurrentTimeSeconds).toHaveBeenLastCalledWith(0);
  expect(setDurationSeconds).toHaveBeenLastCalledWith(8);
  expect(setProgress).toHaveBeenLastCalledWith(0);
  expect(onProgress).toHaveBeenLastCalledWith(0);

  audio.currentTime = 4;
  audio.ontimeupdate();
  expect(setCurrentTimeSeconds).toHaveBeenLastCalledWith(2);
  expect(setProgress).toHaveBeenLastCalledWith(0.25);
  audio.onplay();
  expect(onProgress).toHaveBeenLastCalledWith(0.25);

  vi.mocked(markSpeechOutputActive).mockClear();
  audio.paused = true;
  audio.onended();
  expect(markSpeechOutputActive).toHaveBeenCalledOnce();
 });

 it("does not play a run stopped while the silence in front of it is being prepared", async () => {
  const leadIn = { resolve: () => {} };
  vi.mocked(withSpeechLeadIn).mockClear();
  vi.mocked(withSpeechLeadIn).mockImplementationOnce(
   (blob) =>
    new Promise((resolve) => {
     leadIn.resolve = () => resolve({ blob, leadInSeconds: 0.6 });
    }),
  );
  const tts = controller();
  const pending = tts.speakWithLifecycle("你好", { rate: 1 });
  await vi.waitFor(() => expect(withSpeechLeadIn).toHaveBeenCalledOnce());
  tts.stop();
  await expect(pending).resolves.toEqual({ completed: false, cancelled: true });
  leadIn.resolve();
  await new Promise((resolve) => setTimeout(resolve));
  expect(audioInstances).toHaveLength(0);
 });

 it("rejects blocked startup and blocked resume", async () => {
  vi.stubGlobal(
   "Audio",
   class extends TestAudio {
    override play = vi.fn(async () => {
     throw new Error("blocked");
    });
   },
  );
  const tts = controller();
  await expect(tts.speakWithLifecycle("一", { rate: 1 })).rejects.toThrow(
   "Trình duyệt đã chặn phát audio",
  );
  vi.stubGlobal("Audio", TestAudio);
  const pending = tts.speakWithLifecycle("二", { rate: 1 });
  const rejected = expect(pending).rejects.toThrow("Trình duyệt đã chặn tiếp tục");
  const audio = await activeAudio(1);
  tts.pause();
  audio.play.mockRejectedValueOnce(new Error("blocked resume"));
  tts.resume();
  await rejected;
 });

 it("advances the real Reader command pipeline only after audio ends", async () => {
  const tts = controller();
  const adapter = createMandarinReaderSpeechService(tts);
  const store = createReaderStore(
   cookReaderData([
    { id: "a", zh: "一" },
    { id: "b", zh: "二" },
   ]),
  );
  const commands = createReaderPlayback(store, adapter.speech);
  commands.playAll();
  const first = await activeAudio();
  expect(store.state.playback).toMatchObject({ segmentId: "a", status: "playing" });
  expect(audioInstances).toHaveLength(1);
  first.onended();
  const second = await activeAudio(1);
  expect(store.state.playback.segmentId).toBe("b");
  second.onended();
  await vi.waitFor(() => expect(store.state.playback.status).toBe("idle"));
 });

 it("alternates the saved dialogue voices between Reader speakers", async () => {
  dialogueVoiceStore.actions.setVoices({ voiceA: "zh-CN-VoiceA", voiceB: "zh-CN-VoiceB" });
  const tts = controller();
  const adapter = createMandarinReaderSpeechService(tts);
  const store = createReaderStore(
   cookReaderData([
    { id: "a", kind: "dialogue-turn", zh: "一", speaker: { label: "王" } },
    { id: "b", kind: "dialogue-turn", zh: "二", speaker: { label: "李" } },
    { id: "c", kind: "dialogue-turn", zh: "三", speaker: { label: "王" } },
    { id: "d", zh: "四" },
   ]),
  );
  createReaderPlayback(store, adapter.speech).playAll();
  for (const index of [0, 1, 2]) (await activeAudio(index)).onended();
  await activeAudio(3);
  const voiceByText = new Map(
   fetchAudio.mock.calls
    .map(([, init]) => init)
    .filter((init) => init?.method === "POST")
    .map((init) => JSON.parse(String(init?.body)))
    .map((body: { text: string; voice: string }) => [body.text, body.voice]),
  );
  expect(voiceByText.get("一")).toBe("zh-CN-VoiceA");
  expect(voiceByText.get("二")).toBe("zh-CN-VoiceB");
  expect(voiceByText.get("三")).toBe("zh-CN-VoiceA");
  expect(voiceByText.get("四")).not.toMatch(/^zh-CN-Voice[AB]$/);
  dialogueVoiceStore.actions.setVoices({
   voiceA: DEFAULT_DIALOGUE_VOICE_A,
   voiceB: DEFAULT_DIALOGUE_VOICE_B,
  });
 });

 it("prepares only the next Reader segment at 50% and reuses its pending synthesis", async () => {
  const response = { resolve: (_response: Response) => {} };
  fetchAudio.mockImplementation(async (_url, init) => {
   if (init?.method !== "POST") {
    return Response.json([
     { name: "Voice", shortName: "zh-CN-Voice", gender: "Female", locale: "zh-CN" },
    ]);
   }
   if (init.body === JSON.stringify({ text: "二", voice: "zh-CN-Voice", rate: 1 })) {
    return new Promise((resolve) => {
     response.resolve = resolve;
    });
   }
   return new Response(new Blob(["audio"]));
  });
  const tts = controller();
  const adapter = createMandarinReaderSpeechService(tts);
  const store = createReaderStore(
   cookReaderData([
    { id: "a", zh: "一" },
    { id: "b", zh: "二" },
    { id: "c", zh: "三" },
   ]),
  );
  const commands = createReaderPlayback(store, adapter.speech);
  const nextRequests = () =>
   fetchAudio.mock.calls.filter(
    ([, init]) => init?.body === JSON.stringify({ text: "二", voice: "zh-CN-Voice", rate: 1 }),
   );
  commands.playAll();
  const first = await activeAudio();
  first.currentTime = 4.9;
  first.ontimeupdate();
  expect(nextRequests()).toHaveLength(0);
  first.currentTime = 5;
  first.ontimeupdate();
  await vi.waitFor(() => expect(nextRequests()).toHaveLength(1));
  expect(audioInstances).toHaveLength(1);
  expect(store.state.playback).toMatchObject({ segmentId: "a", status: "playing", progress: 0.5 });
  first.currentTime = 7;
  first.ontimeupdate();
  first.onended();
  await vi.waitFor(() => expect(store.state.playback.segmentId).toBe("b"));
  expect(nextRequests()).toHaveLength(1);
  expect(audioInstances).toHaveLength(1);
  expect(fetchAudio.mock.calls.filter(([, init]) => init?.method === "POST")).toHaveLength(2);
  response.resolve(new Response(new Blob(["next audio"])));
  const second = await activeAudio(1);
  expect(nextRequests()).toHaveLength(1);
  second.onended();
  const third = await activeAudio(2);
  third.onended();
  await vi.waitFor(() => expect(store.state.playback.status).toBe("idle"));
 });
 it("remains pending after startup, reports progress and resolves only on ended", async () => {
  const tts = controller();
  const onProgress = vi.fn();
  const onSettled = vi.fn();
  const completed = vi.fn();
  const pending = tts.speakWithLifecycle("你好。", { rate: 1.5, onProgress, onSettled });
  void pending.then(completed);
  const audio = await activeAudio();
  expect(completed).not.toHaveBeenCalled();
  expect(fetchAudio).toHaveBeenCalledWith(
   "/api/tts",
   expect.objectContaining({
    body: JSON.stringify({ text: "你好。", voice: "zh-CN-Voice", rate: 1.5 }),
   }),
  );
  audio.currentTime = 4;
  audio.ontimeupdate();
  expect(onProgress).toHaveBeenLastCalledWith(0.4);
  tts.pause();
  expect(audio.paused).toBe(true);
  tts.resume();
  await Promise.resolve();
  expect(onProgress).toHaveBeenLastCalledWith(0.4);
  tts.setPlaybackRate(0.75);
  expect(audio.playbackRate).toBe(0.5);
  audio.onended();
  await expect(pending).resolves.toEqual({ completed: true, cancelled: false });
  expect(onSettled).toHaveBeenCalledOnce();
 });

 it("uses completed preparation without allocating or playing the next audio early", async () => {
  const tts = controller();
  const adapter = createMandarinReaderSpeechService(tts);
  const store = createReaderStore(
   cookReaderData([
    { id: "a", zh: "一" },
    { id: "b", zh: "二" },
   ]),
  );
  const commands = createReaderPlayback(store, adapter.speech);
  commands.playAll();
  const first = await activeAudio();
  await tts.prepareAudio("二", 1);
  expect(audioInstances).toHaveLength(1);
  expect(URL.createObjectURL).toHaveBeenCalledOnce();
  commands.pause();
  expect(store.state.playback.status).toBe("paused");
  commands.resume();
  expect(first.paused).toBe(false);
  first.onended();
  const second = await activeAudio(1);
  expect(fetchAudio.mock.calls.filter(([, init]) => init?.method === "POST")).toHaveLength(2);
  second.onended();
  await vi.waitFor(() => expect(store.state.playback.status).toBe("idle"));
  expect(URL.revokeObjectURL).toHaveBeenCalledTimes(2);
 });

 it("keeps preparation failure out of current playback and retries once at the handoff", async () => {
  let attempts = 0;
  const body = JSON.stringify({ text: "二", voice: "zh-CN-Voice", rate: 1 });
  fetchAudio.mockImplementation(async (_url, init) => {
   if (init?.method !== "POST")
    return Response.json([
     { name: "Voice", shortName: "zh-CN-Voice", gender: "Female", locale: "zh-CN" },
    ]);
   if (init.body === body && ++attempts === 1) return new Response(null, { status: 503 });
   return new Response(new Blob(["audio"]));
  });
  const tts = controller();
  const adapter = createMandarinReaderSpeechService(tts);
  const store = createReaderStore(
   cookReaderData([
    { id: "a", zh: "一" },
    { id: "b", zh: "二" },
   ]),
  );
  const commands = createReaderPlayback(store, adapter.speech);
  commands.playAll();
  const first = await activeAudio();
  first.currentTime = 5;
  first.ontimeupdate();
  await expect(tts.prepareAudio("二", 1)).rejects.toThrow("503");
  first.currentTime = 8;
  first.ontimeupdate();
  await Promise.resolve();
  await Promise.resolve();
  expect(attempts).toBe(1);
  expect(store.state.playback).toMatchObject({ segmentId: "a", status: "playing", error: null });
  first.onended();
  const second = await activeAudio(1);
  expect(attempts).toBe(2);
  second.onended();
  await vi.waitFor(() => expect(store.state.playback.status).toBe("idle"));
 });

 it("aborts pending preparation on stop and ignores a late response", async () => {
  const response = { resolve: (_response: Response) => {} };
  const body = JSON.stringify({ text: "二", voice: "zh-CN-Voice", rate: 1 });
  fetchAudio.mockImplementation(async (_url, init) => {
   if (init?.method !== "POST")
    return Response.json([
     { name: "Voice", shortName: "zh-CN-Voice", gender: "Female", locale: "zh-CN" },
    ]);
   if (init.body === body)
    return new Promise((resolve) => {
     response.resolve = resolve;
    });
   return new Response(new Blob(["audio"]));
  });
  const tts = controller();
  const adapter = createMandarinReaderSpeechService(tts);
  const store = createReaderStore(
   cookReaderData([
    { id: "a", zh: "一" },
    { id: "b", zh: "二" },
   ]),
  );
  const commands = createReaderPlayback(store, adapter.speech);
  commands.playAll();
  const first = await activeAudio();
  first.currentTime = 5;
  first.ontimeupdate();
  await vi.waitFor(() =>
   expect(fetchAudio.mock.calls.some(([, init]) => init?.body === body)).toBe(true),
  );
  const request = fetchAudio.mock.calls.find(([, init]) => init?.body === body);
  const oldEnded = first.onended;
  commands.stop();
  expect(request?.[1]?.signal?.aborted).toBe(true);
  response.resolve(new Response(new Blob(["late audio"])));
  oldEnded();
  await Promise.resolve();
  await Promise.resolve();
  expect(audioInstances).toHaveLength(1);
  expect(URL.createObjectURL).toHaveBeenCalledOnce();
  expect(store.state.playback.status).toBe("idle");
 });

 it("replaces preparation when the Reader rate or upcoming text changes", async () => {
  const tts = controller();
  const adapter = createMandarinReaderSpeechService(tts);
  const content = cookReaderData([
   { id: "a", zh: "一" },
   { id: "b", zh: "二", speechText: "第二段" },
  ]);
  const store = createReaderStore(content);
  const commands = createReaderPlayback(store, adapter.speech);
  commands.playAll();
  const first = await activeAudio();
  first.currentTime = 5;
  first.ontimeupdate();
  await tts.prepareAudio("第二段", 1);
  commands.setRate(0.75);
  expect(first.playbackRate).toBe(0.75);
  commands.replaceContent({
   ...content,
   segmentsById: {
    ...content.segmentsById,
    b: { id: "b", kind: "sentence", zh: "二", speechText: "新的第二段" },
   },
  });
  first.currentTime = 6;
  first.ontimeupdate();
  await tts.prepareAudio("新的第二段", 0.75);
  first.onended();
  const second = await activeAudio(1);
  const synthesisRequests = fetchAudio.mock.calls.filter(([, init]) => init?.method === "POST");
  expect(synthesisRequests.at(-1)?.[1]?.body).toBe(
   JSON.stringify({ text: "新的第二段", voice: "zh-CN-Voice", rate: 0.75 }),
  );
  expect(synthesisRequests).toHaveLength(3);
  second.onended();
  await vi.waitFor(() => expect(store.state.playback.status).toBe("idle"));
 });

 it("cancels while voices are still loading without starting audio", async () => {
  const response = { resolve: (_response: Response) => {} };
  fetchAudio.mockImplementation(
   () =>
    new Promise((resolve) => {
     response.resolve = resolve;
    }),
  );
  const tts = controller();
  const onSettled = vi.fn();
  const pending = tts.speakWithLifecycle("你好", { rate: 1, onSettled });
  tts.stop();
  expect(onSettled).toHaveBeenCalledOnce();
  await expect(pending).resolves.toEqual({ completed: false, cancelled: true });
  response.resolve(
   Response.json([{ name: "Voice", shortName: "zh-CN-Voice", gender: "Female", locale: "zh-CN" }]),
  );
  await Promise.resolve();
  await Promise.resolve();
  expect(audioInstances).toHaveLength(0);
  expect(onSettled).toHaveBeenCalledOnce();
 });

 it("ignores old audio completion after replacement and settles each request once", async () => {
  const tts = controller();
  const onSettled = vi.fn();
  const first = tts.speakWithLifecycle("一", { rate: 1, onSettled });
  const firstAudio = await activeAudio();
  const oldEnded = firstAudio.onended;
  const second = tts.speakWithLifecycle("二", { rate: 1 });
  expect(onSettled).toHaveBeenCalledOnce();
  await expect(first).resolves.toEqual({ completed: false, cancelled: true });
  const secondAudio = await activeAudio(1);
  oldEnded();
  expect(secondAudio.pause).not.toHaveBeenCalled();
  secondAudio.onended();
  await expect(second).resolves.toEqual({ completed: true, cancelled: false });
  expect(onSettled).toHaveBeenCalledOnce();
 });

 it("rejects media errors rather than completing", async () => {
  const tts = controller();
  const pending = tts.speakWithLifecycle("你好", { rate: 1 });
  const rejected = expect(pending).rejects.toThrow("Không thể phát audio");
  const audio = await activeAudio();
  audio.onerror();
  await rejected;
 });

 it("rejects missing voices and HTTP audio errors", async () => {
  const tts = controller();
  fetchAudio.mockResolvedValue(Response.json([]));
  await expect(tts.speakWithLifecycle("你好", { rate: 1 })).rejects.toThrow("Không tải được giọng");
  fetchAudio.mockImplementation(async (_url, init) =>
   init?.method === "POST"
    ? new Response(null, { status: 503 })
    : Response.json([
       { name: "Voice", shortName: "zh-CN-Voice", gender: "Female", locale: "zh-CN" },
      ]),
  );
  await expect(tts.speakWithLifecycle("你好", { rate: 1 })).rejects.toThrow("TTS API 503");
 });

 it.each([
  { onLine: true, status: 400, message: "TTS API 400" },
  { onLine: true, status: 502, message: "TTS API 502" },
  { onLine: true, status: 503, message: "TTS API 503" },
  { onLine: false, status: 0, message: "Failed to fetch" },
 ])(
  "reports Edge failure without native speech or advancing Reader (online=$onLine, status=$status)",
  async ({ onLine, status, message }) => {
   const nativeSpeak = vi.fn<SpeechSynthesis["speak"]>(() => {
    throw new Error("Native speech must not start");
   });
   const nativeCancel = vi.fn<SpeechSynthesis["cancel"]>();
   const navigator = { onLine };
   vi.stubGlobal("navigator", navigator);
   vi.stubGlobal("window", {
    navigator,
    speechSynthesis: { speak: nativeSpeak, cancel: nativeCancel, getVoices: () => [] },
    SpeechSynthesisUtterance: class {},
   });
   let failing = true;
   fetchAudio.mockImplementation(async (_url, init) => {
    if (init?.method !== "POST")
     return Response.json([
      { name: "Voice", shortName: "zh-CN-Voice", gender: "Female", locale: "zh-CN" },
     ]);
    if (!failing) return new Response(new Blob(["audio"]));
    if (status === 0) throw new TypeError(message);
    return new Response(null, { status });
   });
   const tts = controller();
   const adapter = createMandarinReaderSpeechService(tts);
   const store = createReaderStore(
    cookReaderData([
     { id: "a", zh: "一" },
     { id: "b", zh: "二" },
    ]),
   );
   const commands = createReaderPlayback(store, adapter.speech);
   commands.playAll();
   await vi.waitFor(() =>
    expect(store.state.playback).toMatchObject({ status: "idle", error: message }),
   );
   expect(audioInstances).toHaveLength(0);
   expect(nativeSpeak).not.toHaveBeenCalled();
   expect(nativeCancel).not.toHaveBeenCalled();
   expect(fetchAudio.mock.calls.filter(([, init]) => init?.method === "POST")).toHaveLength(1);

   failing = false;
   commands.playAll();
   const first = await activeAudio();
   expect(store.state.playback).toMatchObject({ segmentId: "a", status: "playing", error: null });
   first.onended();
   const second = await activeAudio(1);
   expect(store.state.playback.segmentId).toBe("b");
   second.onended();
   await vi.waitFor(() => expect(store.state.playback.status).toBe("idle"));
   expect(nativeSpeak).not.toHaveBeenCalled();
  },
 );

 it("preserves the login-required error when voice discovery returns 401 and allows retry", async () => {
  const tts = controller();
  fetchAudio.mockResolvedValueOnce(new Response(null, { status: 401 }));
  await expect(tts.speakWithLifecycle("你好", { rate: 1 })).rejects.toThrow("đăng nhập lại");
  expect(audioInstances).toHaveLength(0);
  expect(fetchAudio).toHaveBeenCalledTimes(1);
  const pending = tts.speakWithLifecycle("你好", { rate: 1 });
  const audio = await activeAudio();
  audio.onended();
  await expect(pending).resolves.toEqual({ completed: true, cancelled: false });
 });

 it("reports login-required when a session is rejected during synthesis", async () => {
  fetchAudio.mockImplementation(async (_url, init) =>
   init?.method === "POST"
    ? new Response(null, { status: 401 })
    : Response.json([
       { name: "Voice", shortName: "zh-CN-Voice", gender: "Female", locale: "zh-CN" },
      ]),
  );
  await expect(controller().speakWithLifecycle("你好", { rate: 1 })).rejects.toThrow(
   "đăng nhập lại",
  );
  expect(audioInstances).toHaveLength(0);
 });

 it("keeps legacy speak startup semantics and cancels the preceding lifecycle", async () => {
  const tts = controller();
  const pending = tts.speakWithLifecycle("一", { rate: 1 });
  await activeAudio();
  await tts.speak("二");
  await expect(pending).resolves.toEqual({ completed: false, cancelled: true });
  const audio = await activeAudio(1);
  expect(audio.ended).toBe(false);
  tts.stop();
 });

 it("preserves the legacy sequence completion callback", async () => {
  const tts = controller();
  const complete = vi.fn();
  tts.speakSequence(["一", "二"], complete);
  const audio = await activeAudio();
  expect(complete).not.toHaveBeenCalled();
  audio.onended();
  expect(complete).toHaveBeenCalledOnce();
 });

 it("does not finish the legacy sequence merely because another legacy request starts", async () => {
  const tts = controller();
  const complete = vi.fn();
  tts.speakSequence(["一"], complete);
  await activeAudio();
  await tts.speak("二");
  expect(complete).not.toHaveBeenCalled();
  const successor = await activeAudio(1);
  successor.onended();
  tts.stop();
  expect(complete).not.toHaveBeenCalled();
 });

 it("does not report a stopped sequence as completed", async () => {
  const tts = controller();
  const complete = vi.fn();
  tts.speakSequence(["一"], complete);
  await activeAudio();
  tts.stop();
  expect(complete).not.toHaveBeenCalled();
 });

 it("does not report a failed sequence as completed", async () => {
  const tts = controller();
  const complete = vi.fn();
  tts.speakSequence(["一"], complete);
  const audio = await activeAudio();
  audio.onerror();
  expect(complete).not.toHaveBeenCalled();
 });

 it("adapts character offsets and cannot stop a legacy successor in the same tick", async () => {
  const tts = controller();
  const { speech } = createMandarinReaderSpeechService(tts);
  const pending = speech.speak({ segmentId: "a", text: "你好。", startOffset: 1, rate: 1 });
  await activeAudio();
  expect(fetchAudio).toHaveBeenCalledWith(
   "/api/tts",
   expect.objectContaining({
    body: JSON.stringify({ text: "好。", voice: "zh-CN-Voice", rate: 1 }),
   }),
  );
  const legacy = tts.speak("新的内容");
  speech.stop();
  await legacy;
  await expect(pending).resolves.toEqual({ completed: false, cancelled: true });
  const audio = await activeAudio(1);
  expect(audio.pause).not.toHaveBeenCalled();
  tts.stop();
 });

 it("falls back to DEFAULT_MANDARIN_VOICE when voices are empty offline in legacy speak", async () => {
  const tts = controller();
  fetchAudio.mockImplementation(async (url, init) => {
   if (init?.method === "POST") {
    return new Response(new Blob(["mock-audio"]), { status: 200 });
   }
   return Response.json([]); // Empty voices list (simulating offline)
  });
  void tts.speak("你好");
  await activeAudio();
  expect(fetchAudio).toHaveBeenCalledWith(
   "/api/tts",
   expect.objectContaining({
    body: JSON.stringify({ text: "你好", voice: "zh-CN-XiaoxiaoNeural", rate: 1 }),
   }),
  );
  tts.stop();
 });
});
