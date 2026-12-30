import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

vi.mock("@/lib/audio/tts-cache", () => ({
 buildCacheKey: (text: string, voice: string, rate: number) => `${voice}|${rate}|${text}`,
 getCachedAudio: vi.fn(async () => null),
 setCachedAudio: vi.fn(async () => undefined),
}));
vi.mock("@/lib/storage/storage-persistence", () => ({ recordTtsCacheRead: vi.fn() }));
vi.mock("@/lib/audio/voice-pack", () => ({
 voicePackClipUrl: vi.fn(async (text: string, voice: string) =>
  text === "订购" && voice === "zh-CN-XiaoxiaoNeural" ? "/audio/voice-pack/zh/x.mp3" : "",
 ),
 loadVoicePackClip: vi.fn(async () => new Blob(["pack"])),
}));

import { loadVoicePackClip } from "@/lib/audio/voice-pack";
import { loadTTSAudio } from "./tts-audio-request";

const fetchMock = vi.fn(async () => new Response(new Blob(["tts"]), { status: 200 }));

beforeEach(() => {
 vi.stubGlobal("fetch", fetchMock);
});

afterEach(() => {
 vi.unstubAllGlobals();
 fetchMock.mockClear();
 vi.mocked(loadVoicePackClip).mockClear();
});

describe("loadTTSAudio with the voice pack", () => {
 it("plays the pre-generated clip for a packed word without calling /api/tts", async () => {
  const blob = await loadTTSAudio("订购", "zh-CN-XiaoxiaoNeural", 1, new AbortController());
  expect(await blob.text()).toBe("pack");
  expect(fetchMock).not.toHaveBeenCalled();
 });

 it("synthesizes text the pack does not have", async () => {
  const blob = await loadTTSAudio("你好吗", "zh-CN-XiaoxiaoNeural", 1, new AbortController());
  expect(await blob.text()).toBe("tts");
  expect(fetchMock).toHaveBeenCalledWith("/api/tts", expect.objectContaining({ method: "POST" }));
 });

 it("falls back to synthesis when the packed clip cannot be read", async () => {
  vi.mocked(loadVoicePackClip).mockRejectedValueOnce(new Error("offline"));
  const blob = await loadTTSAudio("订购", "zh-CN-XiaoxiaoNeural", 1, new AbortController());
  expect(await blob.text()).toBe("tts");
 });

 it("keeps an explicitly chosen alternative voice instead of switching to the voice pack", async () => {
  const blob = await loadTTSAudio("订购", "zh-CN-YunxiNeural", 1, new AbortController());
  expect(await blob.text()).toBe("tts");
  expect(loadVoicePackClip).not.toHaveBeenCalled();
  expect(fetchMock).toHaveBeenCalledWith("/api/tts", expect.objectContaining({ method: "POST" }));
 });
});
