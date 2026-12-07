import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

vi.mock("server-only", () => ({}));
vi.mock("@/lib/logger", () => ({
 logger: {
  debug: vi.fn(),
  info: vi.fn(),
  warn: vi.fn(),
  error: vi.fn(),
 },
}));

import {
 fetchYoutubeTranscript,
 generateShadowingSupport,
 YoutubeTranscriptError,
} from "./youtube-transcript.server";

function jsonResponse(body: object, status = 200) {
 return new Response(JSON.stringify(body), {
  status,
  headers: { "content-type": "application/json" },
 });
}

describe("fetchYoutubeTranscript", () => {
 const fetchMock = vi.fn();

 beforeEach(() => {
  fetchMock.mockReset();
  vi.stubGlobal("fetch", fetchMock);
 });

 afterEach(() => {
  vi.unstubAllGlobals();
 });

 it("selects Chinese caption tracks by priority and prefers manual over asr", async () => {
  fetchMock
   .mockResolvedValueOnce(
    jsonResponse({
     playabilityStatus: { status: "OK" },
     videoDetails: { title: "Chinese Vlog", lengthSeconds: "960" },
     captions: {
      playerCaptionsTracklistRenderer: {
       captionTracks: [
        {
         baseUrl: "https://www.youtube.com/api/timedtext?v=oLHfnK9IVZs&lang=zh-TW",
         languageCode: "zh-TW",
        },
        {
         baseUrl: "https://www.youtube.com/api/timedtext?v=oLHfnK9IVZs&lang=zh-Hans&kind=asr",
         languageCode: "zh-Hans",
         kind: "asr",
        },
        {
         baseUrl: "https://www.youtube.com/api/timedtext?v=oLHfnK9IVZs&lang=zh-Hans",
         languageCode: "zh-Hans",
        },
       ],
      },
     },
    }),
   )
   .mockResolvedValueOnce(
    jsonResponse({
     events: [{ tStartMs: 23000, dDurationMs: 4000, segs: [{ utf8: "早上好，我是佳佳" }] }],
    }),
   );

  const result = await fetchYoutubeTranscript("oLHfnK9IVZs");

  expect(result.outcome).toBe("ready");
  expect(result.language).toBe("zh-Hans");
  expect(result.segments).toEqual([{ startMs: 23000, endMs: 27000, text: "早上好，我是佳佳" }]);

  const timedTextUrl = String(fetchMock.mock.calls[1]?.[0]);
  expect(timedTextUrl).toContain("lang=zh-Hans");
  expect(timedTextUrl).not.toContain("kind=asr");
  expect(timedTextUrl).toContain("fmt=json3");
 });

 it("passes word offsets from YouTube JSON3 through the transcript response", async () => {
  fetchMock
   .mockResolvedValueOnce(
    jsonResponse({
     playabilityStatus: { status: "OK" },
     videoDetails: { title: "Chinese Vlog", lengthSeconds: "960" },
     captions: {
      playerCaptionsTracklistRenderer: {
       captionTracks: [
        {
         baseUrl: "https://www.youtube.com/api/timedtext?v=oLHfnK9IVZs&lang=zh",
         languageCode: "zh",
        },
       ],
      },
     },
    }),
   )
   .mockResolvedValueOnce(
    jsonResponse({
     events: [
      {
       tStartMs: 1000,
       dDurationMs: 900,
       segs: [{ utf8: "大家" }, { utf8: "好", tOffsetMs: 300 }],
      },
     ],
    }),
   );

  const result = await fetchYoutubeTranscript("oLHfnK9IVZs");

  expect(result.segments).toEqual([
   {
    startMs: 1000,
    endMs: 1900,
    text: "大家好",
    wordTimings: [
     { startMs: 1000, endMs: 1300, startIndex: 0, endIndex: 2 },
     { startMs: 1300, endMs: 1900, startIndex: 2, endIndex: 3 },
    ],
   },
  ]);
 });

 it("returns no-captions with availableLanguages when no Chinese track exists", async () => {
  fetchMock.mockResolvedValueOnce(
   jsonResponse({
    playabilityStatus: { status: "OK" },
    videoDetails: { title: "English Video", lengthSeconds: "268" },
    captions: {
     playerCaptionsTracklistRenderer: {
      captionTracks: [
       { baseUrl: "https://www.youtube.com/api/timedtext?lang=en", languageCode: "en" },
       { baseUrl: "https://www.youtube.com/api/timedtext?lang=vi", languageCode: "vi" },
      ],
     },
    },
   }),
  );

  const result = await fetchYoutubeTranscript("l5eMUEGHv5Y");

  expect(result).toEqual({
   outcome: "no-captions",
   videoId: "l5eMUEGHv5Y",
   title: "English Video",
   lengthSeconds: 268,
   language: "",
   availableLanguages: ["en", "vi"],
   segments: [],
  });
  expect(fetchMock).toHaveBeenCalledTimes(1);
 });

 it("looks for captions on a video longer than the automatic transcription limit", async () => {
  fetchMock.mockResolvedValueOnce(
   jsonResponse({
    playabilityStatus: { status: "OK" },
    videoDetails: { title: "Long Video", lengthSeconds: "3454" },
   }),
  );

  const longVideo = await fetchYoutubeTranscript("MP7pMT6gUgA");
  expect(longVideo.outcome).toBe("no-captions");
  expect(longVideo.lengthSeconds).toBe(3454);
  expect(longVideo.segments).toEqual([]);
 });

 it("throws YOUTUBE_BLOCKED when playabilityStatus is not OK or HTTP is 403/429", async () => {
  fetchMock.mockResolvedValueOnce(
   jsonResponse({
    playabilityStatus: { status: "LOGIN_REQUIRED" },
   }),
  );

  await expect(fetchYoutubeTranscript("oLHfnK9IVZs")).rejects.toMatchObject({
   name: "YOUTUBE_BLOCKED",
   code: "YOUTUBE_BLOCKED",
  });

  fetchMock.mockResolvedValueOnce(new Response("Forbidden", { status: 403 }));
  await expect(fetchYoutubeTranscript("oLHfnK9IVZs")).rejects.toBeInstanceOf(
   YoutubeTranscriptError,
  );

  fetchMock.mockResolvedValueOnce(new Response("Too Many Requests", { status: 429 }));
  await expect(fetchYoutubeTranscript("oLHfnK9IVZs")).rejects.toMatchObject({
   code: "YOUTUBE_BLOCKED",
  });
 });

 it("throws YOUTUBE_FETCH_FAILED on network timeout or malformed JSON", async () => {
  fetchMock.mockRejectedValueOnce(new DOMException("Timed out", "TimeoutError"));
  await expect(fetchYoutubeTranscript("oLHfnK9IVZs")).rejects.toMatchObject({
   code: "YOUTUBE_FETCH_FAILED",
  });

  fetchMock.mockResolvedValueOnce(new Response("not-json", { status: 200 }));
  await expect(fetchYoutubeTranscript("oLHfnK9IVZs")).rejects.toMatchObject({
   code: "YOUTUBE_FETCH_FAILED",
  });
 });

 it("rejects caption baseUrl outside youtube.com", async () => {
  fetchMock.mockResolvedValueOnce(
   jsonResponse({
    playabilityStatus: { status: "OK" },
    videoDetails: { title: "SSRF Test", lengthSeconds: "120" },
    captions: {
     playerCaptionsTracklistRenderer: {
      captionTracks: [{ baseUrl: "https://evil.example.com/timedtext", languageCode: "zh-Hans" }],
     },
    },
   }),
  );

  await expect(fetchYoutubeTranscript("oLHfnK9IVZs")).rejects.toMatchObject({
   code: "YOUTUBE_FETCH_FAILED",
  });
  expect(fetchMock).toHaveBeenCalledTimes(1);
 });
});

describe("generateShadowingSupport", () => {
 afterEach(() => {
  vi.unstubAllGlobals();
 });

 it("sends the CCTV video as media and returns the timed transcript from Gemini", async () => {
  const videoId = "8cKDQuLMGXQ";
  const transcript = JSON.stringify([{ startMs: 5000, endMs: 8000, text: "人工智能" }]);
  const fetchMock = vi.fn().mockResolvedValue(
   jsonResponse({
    candidates: [
     {
      finishReason: "STOP",
      content: { parts: [{ thought: true, text: "internal thought" }, { text: transcript }] },
     },
    ],
   }),
  );
  vi.stubGlobal("fetch", fetchMock);

  await expect(
   generateShadowingSupport(
    { videoId, sourceText: [] },
    "example-key",
    new AbortController().signal,
   ),
  ).resolves.toEqual({ providerStatus: 200, text: transcript });
  expect(fetchMock).toHaveBeenCalledWith(
   "https://generativelanguage.googleapis.com/v1beta/models/gemini-3.5-flash-lite:generateContent",
   expect.objectContaining({
    method: "POST",
    headers: expect.objectContaining({ "x-goog-api-key": "example-key" }),
    body: expect.stringContaining(`"fileUri":"https://www.youtube.com/watch?v=${videoId}"`),
   }),
  );
 });

 it("requests only text for translation and rejects a truncated response", async () => {
  const fetchMock = vi.fn().mockResolvedValue(
   jsonResponse({
    candidates: [
     {
      finishReason: "MAX_TOKENS",
      content: { parts: [{ text: '["Trí tuệ nhân tạo' }] },
     },
    ],
   }),
  );
  vi.stubGlobal("fetch", fetchMock);

  await expect(
   generateShadowingSupport(
    { videoId: "8cKDQuLMGXQ", sourceText: ["人工智能"] },
    "example-key",
    new AbortController().signal,
   ),
  ).resolves.toEqual({ providerStatus: 502, text: "" });
  expect(fetchMock).toHaveBeenCalledWith(
   expect.stringContaining(":generateContent"),
   expect.objectContaining({ body: expect.stringContaining("人工智能") }),
  );
  expect(fetchMock).toHaveBeenCalledWith(
   expect.stringContaining(":generateContent"),
   expect.objectContaining({ body: expect.not.stringContaining("fileData") }),
  );
 });

 it("falls back to gemini-3.6-flash on 503, omits thinkingConfig on 2.5 fallback, and fails fast on 402/401", async () => {
  const transcript = JSON.stringify([{ startMs: 0, endMs: 2500, text: "大家好" }]);
  const fetchMock = vi
   .fn()
   .mockResolvedValueOnce(new Response("high demand", { status: 503 }))
   .mockResolvedValueOnce(
    jsonResponse({
     candidates: [{ finishReason: "STOP", content: { parts: [{ text: transcript }] } }],
    }),
   )
   .mockResolvedValueOnce(new Response("high demand", { status: 503 }))
   .mockResolvedValueOnce(new Response("rate limited", { status: 429 }))
   .mockResolvedValueOnce(new Response("not found", { status: 404 }))
   .mockResolvedValueOnce(
    jsonResponse({
     candidates: [{ finishReason: "STOP", content: { parts: [{ text: transcript }] } }],
    }),
   )
   .mockResolvedValueOnce(new Response("credits depleted", { status: 402 }))
   .mockResolvedValueOnce(
    new Response('{"error":{"status":"INVALID_ARGUMENT","message":"API key not valid."}}', {
     status: 400,
    }),
   );
  vi.stubGlobal("fetch", fetchMock);

  await expect(
   generateShadowingSupport(
    { videoId: "8cKDQuLMGXQ", sourceText: [] },
    "example-key",
    new AbortController().signal,
   ),
  ).resolves.toEqual({ providerStatus: 200, text: transcript });
  expect(fetchMock).toHaveBeenNthCalledWith(
   1,
   "https://generativelanguage.googleapis.com/v1beta/models/gemini-3.5-flash-lite:generateContent",
   expect.objectContaining({ body: expect.stringContaining('"mimeType":"video/*"') }),
  );
  expect(fetchMock).toHaveBeenNthCalledWith(
   2,
   "https://generativelanguage.googleapis.com/v1beta/models/gemini-3.6-flash:generateContent",
   expect.objectContaining({ body: expect.stringContaining('"thinkingLevel":"MINIMAL"') }),
  );

  await expect(
   generateShadowingSupport(
    { videoId: "8cKDQuLMGXQ", sourceText: [] },
    "example-key",
    new AbortController().signal,
   ),
  ).resolves.toEqual({ providerStatus: 200, text: transcript });
  expect(fetchMock).toHaveBeenNthCalledWith(
   6,
   "https://generativelanguage.googleapis.com/v1beta/models/gemini-2.5-flash-lite:generateContent",
   expect.objectContaining({ body: expect.not.stringContaining("thinkingConfig") }),
  );

  await expect(
   generateShadowingSupport(
    { videoId: "8cKDQuLMGXQ", sourceText: [] },
    "depleted-key",
    new AbortController().signal,
   ),
  ).resolves.toEqual({ providerStatus: 402, text: "" });

  await expect(
   generateShadowingSupport(
    { videoId: "8cKDQuLMGXQ", sourceText: [] },
    "bad-key",
    new AbortController().signal,
   ),
  ).resolves.toEqual({ providerStatus: 401, text: "" });
  expect(fetchMock).toHaveBeenCalledTimes(8);
 });
});
