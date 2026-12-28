import { NextRequest } from "next/server";
import { beforeEach, describe, expect, it, vi } from "vitest";

const mocks = vi.hoisted(() => ({
 getClaims: vi.fn(),
 fetchYoutubeTranscript: vi.fn(),
 generateShadowingSupport: vi.fn(),
 loadUserApiKeyInventory: vi.fn(),
}));

vi.mock("server-only", () => ({}));
vi.mock("@/lib/supabase/server", () => ({
 createClient: vi.fn(async () => ({ auth: { getClaims: mocks.getClaims } })),
}));
vi.mock("@/services/ai/user-api-keys.service", () => ({
 loadUserApiKeyInventory: mocks.loadUserApiKeyInventory,
}));
vi.mock("@/features/youtube-shadowing/server/youtube-transcript.server", async () => {
 const actual = await vi.importActual<
  typeof import("@/features/youtube-shadowing/server/youtube-transcript.server")
 >("@/features/youtube-shadowing/server/youtube-transcript.server");
 return {
  ...actual,
  fetchYoutubeTranscript: mocks.fetchYoutubeTranscript,
  generateShadowingSupport: mocks.generateShadowingSupport,
 };
});

import { YoutubeTranscriptError } from "@/features/youtube-shadowing/server/youtube-transcript.server";

import { GET, POST } from "./route";

function createRequest(query = "") {
 return new NextRequest(`https://app.example/api/shadowing/youtube-transcript${query}`);
}

describe("GET /api/shadowing/youtube-transcript", () => {
 beforeEach(() => {
  mocks.getClaims.mockReset();
  mocks.fetchYoutubeTranscript.mockReset();
  mocks.getClaims.mockResolvedValue({ data: { claims: { sub: "user-1" } }, error: null });
 });

 it("returns 401 when unauthenticated", async () => {
  mocks.getClaims.mockResolvedValue({ data: null, error: null });

  const response = await GET(createRequest("?videoId=oLHfnK9IVZs"));

  expect(response.status).toBe(401);
  await expect(response.json()).resolves.toMatchObject({ code: "UNAUTHORIZED" });
  expect(mocks.fetchYoutubeTranscript).not.toHaveBeenCalled();
 });

 it("returns 400 when videoId is missing or invalid", async () => {
  const response = await GET(createRequest("?videoId=invalid"));

  expect(response.status).toBe(400);
  await expect(response.json()).resolves.toMatchObject({ code: "YOUTUBE_INVALID_VIDEO_ID" });
  expect(mocks.fetchYoutubeTranscript).not.toHaveBeenCalled();
 });

 it("returns 200 with transcript payload for ready and no-captions outcomes", async () => {
  const outcomes = [
   {
    outcome: "ready",
    videoId: "oLHfnK9IVZs",
    title: "Vlog",
    lengthSeconds: 960,
    language: "zh-Hans",
    availableLanguages: ["zh-Hans"],
    segments: [{ startMs: 1000, endMs: 4000, text: "早上好，我是佳佳" }],
   },
   {
    outcome: "no-captions",
    videoId: "l5eMUEGHv5Y",
    title: "English",
    lengthSeconds: 268,
    language: "",
    availableLanguages: ["en"],
    segments: [],
   },
  ];

  for (const payload of outcomes) {
   mocks.fetchYoutubeTranscript.mockResolvedValueOnce(payload);
   const response = await GET(createRequest(`?videoId=${payload.videoId}`));
   expect(response.status).toBe(200);
   expect(response.headers.get("cache-control")).toBe("private, no-store");
   await expect(response.json()).resolves.toEqual(payload);
  }
 });

 it("returns 502 with YOUTUBE_BLOCKED and YOUTUBE_FETCH_FAILED codes", async () => {
  mocks.fetchYoutubeTranscript.mockRejectedValueOnce(
   new YoutubeTranscriptError("YOUTUBE_BLOCKED", "Blocked"),
  );
  const blockedResponse = await GET(createRequest("?videoId=oLHfnK9IVZs"));
  expect(blockedResponse.status).toBe(502);
  await expect(blockedResponse.json()).resolves.toMatchObject({ code: "YOUTUBE_BLOCKED" });

  mocks.fetchYoutubeTranscript.mockRejectedValueOnce(
   new YoutubeTranscriptError("YOUTUBE_FETCH_FAILED", "Failed"),
  );
  const failedResponse = await GET(createRequest("?videoId=oLHfnK9IVZs"));
  expect(failedResponse.status).toBe(502);
  await expect(failedResponse.json()).resolves.toMatchObject({ code: "YOUTUBE_FETCH_FAILED" });
 });
});

describe("POST /api/shadowing/youtube-transcript", () => {
 const videoId = "8cKDQuLMGXQ";
 const segment = { startMs: 1000, endMs: 3000, text: "大家好" };

 beforeEach(() => {
  mocks.getClaims.mockResolvedValue({ data: { claims: { sub: "user-1" } }, error: null });
  mocks.fetchYoutubeTranscript.mockReset();
  mocks.generateShadowingSupport.mockReset();
  mocks.loadUserApiKeyInventory.mockReset();
  mocks.loadUserApiKeyInventory.mockResolvedValue({
   decryptActiveCredentials: () => [{ provider: "gemini", apiKey: "test-gemini-key" }],
  });
 });

 function post(sourceText: string[] = []) {
  return POST(
   new Request("https://app.example/api/shadowing/youtube-transcript", {
    method: "POST",
    body: JSON.stringify({ videoId, sourceText }),
   }),
  );
 }

 it("reuses captions without reading credentials or calling Gemini", async () => {
  mocks.fetchYoutubeTranscript.mockResolvedValue({ outcome: "ready", segments: [segment] });
  const response = await post();
  await expect(response.json()).resolves.toEqual({
   source: "youtube",
   segments: [segment],
   translations: [],
  });
  expect(mocks.loadUserApiKeyInventory).not.toHaveBeenCalled();
  expect(mocks.generateShadowingSupport).not.toHaveBeenCalled();
 });

 it("returns timed Gemini output when YouTube captions are unavailable", async () => {
  mocks.fetchYoutubeTranscript.mockResolvedValue({ outcome: "no-captions" });
  mocks.generateShadowingSupport.mockResolvedValue({
   providerStatus: 200,
   text: JSON.stringify([segment]),
  });
  const response = await post();
  await expect(response.json()).resolves.toEqual({
   source: "gemini",
   segments: [segment],
   translations: [],
  });
  expect(mocks.generateShadowingSupport).toHaveBeenCalledWith(
   { videoId, sourceText: [] },
   "test-gemini-key",
   expect.any(AbortSignal),
  );
 });

 it("preserves translation order and rejects incomplete results", async () => {
  mocks.generateShadowingSupport.mockResolvedValueOnce({
   providerStatus: 200,
   text: '["Chào mọi người","Cảm ơn"]',
  });
  const translated = await post(["大家好", "谢谢"]);
  await expect(translated.json()).resolves.toEqual({
   source: "gemini",
   segments: [],
   translations: ["Chào mọi người", "Cảm ơn"],
  });
  expect(mocks.fetchYoutubeTranscript).not.toHaveBeenCalled();

  mocks.generateShadowingSupport.mockResolvedValueOnce({
   providerStatus: 200,
   text: '["Chào mọi người"]',
  });
  const incomplete = await post(["大家好", "谢谢"]);
  expect(incomplete.status).toBe(502);
 });

 it("requires an active Gemini credential and exposes quota errors", async () => {
  mocks.loadUserApiKeyInventory.mockResolvedValueOnce({
   keys: [],
   decryptActiveCredentials: () => [],
  });
  const missing = await post(["大家好"]);
  expect(missing.status).toBe(409);
  await expect(missing.json()).resolves.toMatchObject({ code: "MISSING_GEMINI_KEY" });

  mocks.loadUserApiKeyInventory.mockResolvedValueOnce({
   keys: [{ provider: "gemini", isActive: true }],
   decryptActiveCredentials: () => [],
  });
  await expect((await post(["大家好"])).json()).resolves.toMatchObject({
   code: "GEMINI_KEY_UNREADABLE",
  });

  mocks.generateShadowingSupport.mockResolvedValueOnce({ providerStatus: 429, text: "" });
  const limited = await post(["大家好"]);
  expect(limited.status).toBe(429);
  await expect(limited.json()).resolves.toMatchObject({ code: "AI_QUOTA" });

  mocks.generateShadowingSupport.mockResolvedValueOnce({ providerStatus: 402, text: "" });
  const depleted = await post(["大家好"]);
  expect(depleted.status).toBe(429);
  await expect(depleted.json()).resolves.toMatchObject({ code: "AI_QUOTA" });

  mocks.generateShadowingSupport.mockResolvedValueOnce({ providerStatus: 503, text: "" });
  const overloaded = await post(["大家好"]);
  expect(overloaded.status).toBe(503);
  await expect(overloaded.json()).resolves.toMatchObject({ code: "AI_OVERLOADED" });

  mocks.generateShadowingSupport.mockResolvedValueOnce({ providerStatus: 401, text: "" });
  const invalidKey = await post(["大家好"]);
  expect(invalidKey.status).toBe(403);
  await expect(invalidKey.json()).resolves.toMatchObject({ code: "GEMINI_KEY_INVALID" });
 });

 it("normalizes slightly overlapping Gemini transcript timestamps instead of failing", async () => {
  mocks.fetchYoutubeTranscript.mockResolvedValue({ outcome: "no-captions" });
  mocks.generateShadowingSupport.mockResolvedValue({
   providerStatus: 200,
   text: JSON.stringify([
    { startMs: 1000, endMs: 3200, text: "大家好" },
    { startMs: 3000, endMs: 5000, text: "欢迎回来" },
   ]),
  });

  const response = await post();
  expect(response.status).toBe(200);
  await expect(response.json()).resolves.toEqual({
   source: "gemini",
   segments: [
    { startMs: 1000, endMs: 3000, text: "大家好" },
    { startMs: 3000, endMs: 5000, text: "欢迎回来" },
   ],
   translations: [],
  });
 });
});
