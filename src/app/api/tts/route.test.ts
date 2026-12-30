import type { EdgeTTS, Voice } from "@andresaya/edge-tts";
import { EdgeTTSError } from "@andresaya/edge-tts";
import { NextRequest } from "next/server";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import type { JsonFieldValue } from "@/types/json";

vi.mock("server-only", () => ({}));

const { createClient, generate, getClaims, getVoices } = vi.hoisted(() => ({
 createClient: vi.fn(),
 generate: vi.fn<EdgeTTS["generate"]>(),
 getClaims: vi.fn(),
 getVoices: vi.fn<EdgeTTS["getVoices"]>(),
}));

vi.mock("@andresaya/edge-tts", async (importOriginal) => ({
 ...(await importOriginal<typeof import("@andresaya/edge-tts")>()),
 EdgeTTS: class {
  getVoices() {
   return getVoices();
  }

  generate(...args: Parameters<EdgeTTS["generate"]>) {
   return generate(...args);
  }
 },
}));
vi.mock("@/lib/supabase/server", () => ({ createClient }));
vi.mock("@/lib/logger", () => ({ logger: { error: vi.fn() } }));

import { GET, POST } from "./route";

const xiaoxiaoVoice: Voice = {
 Name: "Microsoft Server Speech Text to Speech Voice (zh-CN, XiaoxiaoNeural)",
 ShortName: "zh-CN-XiaoxiaoNeural",
 Gender: "Female",
 Locale: "zh-CN",
 FriendlyName: "Microsoft Xiaoxiao Online (Natural) - Chinese (Mainland)",
 LocalName: "Xiaoxiao",
 VoiceTag: {
  TailoredScenarios: ["General"],
  VoicePersonalities: ["Warm"],
 },
};
const taiwanVoice: Voice = {
 ...xiaoxiaoVoice,
 Name: "Microsoft Server Speech Text to Speech Voice (zh-TW, HsiaoChenNeural)",
 ShortName: "zh-TW-HsiaoChenNeural",
 Locale: "zh-TW",
 FriendlyName: "Microsoft HsiaoChen Online (Natural) - Chinese (Taiwan)",
};
const hoaiMyVoice: Voice = {
 ...xiaoxiaoVoice,
 Name: "Microsoft Server Speech Text to Speech Voice (vi-VN, HoaiMyNeural)",
 ShortName: "vi-VN-HoaiMyNeural",
 Locale: "vi-VN",
 FriendlyName: "Microsoft HoaiMy Online (Natural) - Vietnamese (Vietnam)",
};

function postRequest(body: JsonFieldValue) {
 return new NextRequest("https://app.example/api/tts", {
  method: "POST",
  headers: { "Content-Type": "application/json" },
  body: JSON.stringify(body),
 });
}

describe("/api/tts", () => {
 afterEach(() => {
  vi.useRealTimers();
 });

 beforeEach(({ task }) => {
  createClient.mockReset();
  generate.mockReset();
  getClaims.mockReset();
  getVoices.mockReset();
  createClient.mockResolvedValue({ auth: { getClaims } });
  getClaims.mockResolvedValue({ data: { claims: { sub: task.id } }, error: null });
  getVoices.mockResolvedValue([xiaoxiaoVoice, taiwanVoice, hoaiMyVoice]);
  generate.mockResolvedValue({
   audio: Buffer.from([1, 2, 3]),
   format: "mp3",
   outputFormat: "audio-24khz-48kbitrate-mono-mp3",
   wordBoundaries: [],
   sentenceBoundaries: [],
   duration: 1,
  });
 });

 it("rejects requests without an authenticated user", async () => {
  getClaims.mockResolvedValue({ data: null, error: null });

  const getResponse = await GET();
  const postResponse = await POST(
   postRequest({ text: "你好", voice: xiaoxiaoVoice.ShortName, rate: 1 }),
  );

  expect(getResponse.status).toBe(401);
  expect(postResponse.status).toBe(401);
  expect(getVoices).not.toHaveBeenCalled();
  expect(generate).not.toHaveBeenCalled();
 });

 it("returns only Mainland Mandarin voices", async () => {
  const response = await GET();

  expect(response.status).toBe(200);
  await expect(response.json()).resolves.toEqual([
   {
    name: xiaoxiaoVoice.FriendlyName,
    shortName: xiaoxiaoVoice.ShortName,
    gender: xiaoxiaoVoice.Gender,
    locale: xiaoxiaoVoice.Locale,
   },
  ]);
 });

 it("validates text, voice, and rate", async () => {
  const emptyText = await POST(postRequest({ text: "", voice: xiaoxiaoVoice.ShortName, rate: 1 }));
  const longText = await POST(
   postRequest({ text: "汉".repeat(10_001), voice: xiaoxiaoVoice.ShortName, rate: 1 }),
  );
  const invalidRate = await POST(
   postRequest({ text: "你好", voice: xiaoxiaoVoice.ShortName, rate: 2 }),
  );
  const invalidVoice = await POST(
   postRequest({ text: "你好", voice: taiwanVoice.ShortName, rate: 1 }),
  );

  expect(emptyText.status).toBe(400);
  expect(longText.status).toBe(400);
  expect(invalidRate.status).toBe(400);
  expect(invalidVoice.status).toBe(400);
  expect(generate).not.toHaveBeenCalled();
 });

 it("returns Edge audio as one private MPEG response", async () => {
  const response = await POST(
   postRequest({ text: "你好", voice: xiaoxiaoVoice.ShortName, rate: 0.9 }),
  );

  expect(response.status).toBe(200);
  expect(response.headers.get("Content-Type")).toBe("audio/mpeg");
  expect(response.headers.get("Content-Length")).toBe("3");
  expect(response.headers.get("Cache-Control")).toBe("private, no-store");
  expect(new Uint8Array(await response.arrayBuffer())).toEqual(new Uint8Array([1, 2, 3]));
  expect(generate).toHaveBeenCalledWith("你好", xiaoxiaoVoice.ShortName, {
   rate: "-10%",
   volume: "+50%",
  });
 });

 it("applies safe loudness boost for Vietnamese voices", async () => {
  const response = await POST(
   postRequest({ text: "Xin chào", voice: hoaiMyVoice.ShortName, rate: 1 }),
  );

  expect(response.status).toBe(200);
  expect(generate).toHaveBeenCalledWith("Xin chào", hoaiMyVoice.ShortName, {
   rate: "+0%",
   volume: "+30%",
  });
 });

 it("reuses only completed audio for the same authenticated owner, text, rate and voice", async () => {
  vi.useFakeTimers();
  const body = { text: "你好", voice: xiaoxiaoVoice.ShortName, rate: 1 };
  const first = await POST(postRequest(body));
  const second = await POST(postRequest(body));
  expect(await second.arrayBuffer()).toEqual(await first.arrayBuffer());
  expect(second.headers.get("Cache-Control")).toBe("private, no-store");
  expect(generate).toHaveBeenCalledOnce();
  getClaims.mockResolvedValueOnce({ data: null, error: null });
  expect((await POST(postRequest(body))).status).toBe(401);
  getClaims.mockResolvedValueOnce({ data: { claims: { sub: "another-owner" } }, error: null });
  await POST(postRequest(body));
  await POST(postRequest({ ...body, rate: 1.1 }));
  await POST(postRequest({ ...body, text: "再见" }));
  expect(generate).toHaveBeenCalledTimes(4);
  await vi.advanceTimersByTimeAsync(5 * 60_000);
  await POST(postRequest(body));
  expect(generate).toHaveBeenCalledTimes(5);
 });

 it("returns 502 when Edge synthesis fails", async () => {
  generate.mockRejectedValue(new Error("WebSocket unavailable"));

  const response = await POST(
   postRequest({ text: "你好", voice: xiaoxiaoVoice.ShortName, rate: 1 }),
  );

  expect(response.status).toBe(502);
  await expect(response.json()).resolves.toEqual({ error: "Không thể tạo audio" });
  expect(generate).toHaveBeenCalledTimes(1);
 });

 it("waits before retrying a temporary upstream 429", async () => {
  vi.useFakeTimers();
  generate.mockRejectedValueOnce(
   new EdgeTTSError("Too many requests", "HANDSHAKE", { status: 429 }),
  );

  const pending = POST(postRequest({ text: "你好", voice: xiaoxiaoVoice.ShortName, rate: 1 }));
  await vi.advanceTimersByTimeAsync(999);
  expect(generate).toHaveBeenCalledTimes(1);
  await vi.advanceTimersByTimeAsync(1);
  const response = await pending;

  expect(response.status).toBe(200);
  expect(generate).toHaveBeenCalledTimes(2);
  expect(new Uint8Array(await response.arrayBuffer())).toEqual(new Uint8Array([1, 2, 3]));
 });

 it("stops after two retries when upstream 429 persists", async () => {
  vi.useFakeTimers();
  generate.mockRejectedValue(new EdgeTTSError("Too many requests", "HANDSHAKE", { status: 429 }));

  const pending = POST(postRequest({ text: "你好", voice: xiaoxiaoVoice.ShortName, rate: 1 }));
  await vi.advanceTimersByTimeAsync(1_000);
  expect(generate).toHaveBeenCalledTimes(2);
  await vi.advanceTimersByTimeAsync(2_000);
  const response = await pending;

  expect(generate).toHaveBeenCalledTimes(3);
  expect(response.status).toBe(502);
  await expect(response.json()).resolves.toEqual({ error: "Không thể tạo audio" });
 });

 it.each([
  { rate: 0.75, percentage: "-25%" },
  { rate: 0.8, percentage: "-20%" },
  { rate: 0.9, percentage: "-10%" },
  { rate: 1, percentage: "+0%" },
  { rate: 1.1, percentage: "+10%" },
  { rate: 1.15, percentage: "+15%" },
  { rate: 1.2, percentage: "+20%" },
  { rate: 1.25, percentage: "+25%" },
 ])("preserves synthesis rate $rate", async ({ rate, percentage }) => {
  const response = await POST(postRequest({ text: "你好", voice: xiaoxiaoVoice.ShortName, rate }));

  expect(response.status).toBe(200);
  expect(generate).toHaveBeenCalledWith("你好", xiaoxiaoVoice.ShortName, {
   rate: percentage,
   volume: "+50%",
  });
 });

 it("preserves every character and joins audio across UTF-8 synthesis chunks", async () => {
  const text = "你".repeat(1_365) + "😀<&>尾".repeat(600);
  const response = await POST(postRequest({ text, voice: xiaoxiaoVoice.ShortName, rate: 0.9 }));
  const synthesisTexts = generate.mock.calls.map(([synthesisText]) => synthesisText);

  expect(response.status).toBe(200);
  expect(synthesisTexts.length).toBeGreaterThan(1);
  expect(synthesisTexts.join("")).toBe(text);
  for (const synthesisText of synthesisTexts) {
   expect(Buffer.byteLength(synthesisText)).toBeLessThanOrEqual(4_096);
   expect(synthesisText.isWellFormed()).toBe(true);
   expect(generate).toHaveBeenCalledWith(synthesisText, xiaoxiaoVoice.ShortName, {
    rate: "-10%",
    volume: "+50%",
   });
  }
  expect(new Uint8Array(await response.arrayBuffer())).toEqual(
   new Uint8Array(synthesisTexts.flatMap(() => [1, 2, 3])),
  );
 });

 it("rejects empty audio from the client", async () => {
  generate.mockResolvedValue({
   audio: Buffer.alloc(0),
   format: "mp3",
   outputFormat: "audio-24khz-48kbitrate-mono-mp3",
   wordBoundaries: [],
   sentenceBoundaries: [],
   duration: 0,
  });

  const response = await POST(
   postRequest({ text: "你好", voice: xiaoxiaoVoice.ShortName, rate: 1 }),
  );

  expect(response.status).toBe(502);
  await expect(response.json()).resolves.toEqual({ error: "Không thể tạo audio" });
 });

 it("does not return partial audio when a later synthesis chunk fails", async () => {
  generate.mockImplementationOnce(async () => ({
   audio: Buffer.from([1, 2, 3]),
   format: "mp3",
   outputFormat: "audio-24khz-48kbitrate-mono-mp3",
   wordBoundaries: [],
   sentenceBoundaries: [],
   duration: 1,
  }));
  generate.mockRejectedValue(new Error("WebSocket unavailable"));

  const response = await POST(
   postRequest({ text: "你".repeat(2_000), voice: xiaoxiaoVoice.ShortName, rate: 1 }),
  );

  expect(generate).toHaveBeenCalledTimes(2);
  expect(response.status).toBe(502);
  await expect(response.json()).resolves.toEqual({ error: "Không thể tạo audio" });
 });
});
