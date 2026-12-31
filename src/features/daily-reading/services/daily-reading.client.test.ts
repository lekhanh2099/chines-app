import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import type { DailyReadingCaptureResponse } from "@/features/daily-reading/model/daily-reading.schemas";

vi.mock("@/features/daily-reading/local/daily-reading-lock.client", () => ({
 DailyReadingGenerationBusyError: class extends Error {},
 withDailyReadingGenerationLock: <Result>(task: () => Promise<Result>) => task(),
}));

import {
 previewDailyReadingSource,
 watchDailyReadingShortcut,
} from "@/features/daily-reading/services/daily-reading.client";

const values = new Map<string, string>();

const responsePayload: DailyReadingCaptureResponse = {
 reading: {
  schemaVersion: "2.0.0",
  id: "daily:2026-08-19:1234abcd",
  publishedDate: "2026-08-19",
  capturedAt: "2026-08-19T07:00:00.000Z",
  releaseKind: "manual",
  provenance: "source-captured",
  source: {
   titleZh: "城市博物馆推出传统文化专题展览",
   publisher: "中国新闻网",
   url: "https://www.chinanews.com.cn/cul/2026/08-19/123.shtml",
   publishedAt: "2026-08-19T02:00:00.000Z",
   capturedAt: "2026-08-19T07:00:00.000Z",
  },
  article: {
   titleZh: "城市博物馆推出传统文化专题展览",
   paragraphs: [
    { id: "source-p1", order: 1, zh: "城市博物馆最近推出传统文化专题展览，吸引了很多年轻观众。" },
    {
     id: "source-p2",
     order: 2,
     zh: "策展团队利用器物照片和互动资料，帮助观众理解不同历史时期的日常生活。",
    },
    {
     id: "source-p3",
     order: 3,
     zh: "博物馆还与学校和社区合作，希望把一次参观变成持续的公共文化学习活动。",
    },
   ],
   hanCharacterCount: 94,
   fingerprint: "1234abcd",
  },
  classification: { topic: "culture", targetLevel: "HSK5", estimatedLevel: null },
  estimatedMinutes: 2,
  enrichment: {
   translation: { status: "idle" },
   vocabulary: { status: "idle" },
   grammar: { status: "idle" },
   questions: { status: "idle" },
  },
 },
 report: {
  discoveryEndpoints: 5,
  discoveryResponses: 4,
  metadataCandidates: 17,
  policyCandidates: 9,
  attemptedExtractions: 4,
  selectedFinalScore: 82,
  usedFreshnessDays: 3,
 },
};

describe("Daily Reading shortcut return", () => {
 const prompt = "Translate this article.\nHanziHome/1234abcd";
 const result =
  'HanziHome/1234abcd\r\n{"vocabulary":{"items":[{"hanzi":"城市","meaningVi":"thành phố"}]}}';

 function launch() {
  const controller = new AbortController();
  const onReceive = vi.fn<(text: string) => void>();
  const onRetry = vi.fn<() => void>();
  const readText = vi.fn(async () => result);
  const clipboard = Object.assign(new EventTarget(), { readText });
  const page = Object.assign(new EventTarget(), {
   visibilityState: "visible",
   hasFocus: () => true,
  });
  vi.stubGlobal("window", Object.assign(new EventTarget(), { setTimeout, clearTimeout }));
  vi.stubGlobal("document", page);
  vi.stubGlobal("navigator", { clipboard });
  watchDailyReadingShortcut({
   controller,
   reading: responsePayload.reading,
   prompt,
   onReceive,
   onRetry,
  });
  return { controller, onReceive, onRetry, readText, clipboard, page };
 }

 beforeEach(() => {
  vi.useFakeTimers();
 });
 afterEach(() => {
  vi.unstubAllGlobals();
  vi.useRealTimers();
 });

 it("receives one matching preview when returning to the focused page", async () => {
  const { page, readText, onReceive, onRetry } = launch();
  page.visibilityState = "hidden";
  page.dispatchEvent(new Event("visibilitychange"));
  expect(readText).not.toHaveBeenCalled();
  page.visibilityState = "visible";
  page.dispatchEvent(new Event("visibilitychange"));
  window.dispatchEvent(new Event("focus"));
  await vi.advanceTimersByTimeAsync(0);
  expect(onReceive).toHaveBeenCalledExactlyOnceWith(result);
  window.dispatchEvent(new Event("focus"));
  await vi.advanceTimersByTimeAsync(300_000);
  expect(readText).toHaveBeenCalledOnce();
  expect(onRetry).not.toHaveBeenCalled();
 });

 it("ignores its own prompt and accepts a later clipboard change while focused", async () => {
  const { clipboard, readText, onReceive, onRetry } = launch();
  readText.mockResolvedValueOnce(prompt);
  clipboard.dispatchEvent(new Event("clipboardchange"));
  await vi.advanceTimersByTimeAsync(0);
  expect(onReceive).not.toHaveBeenCalled();
  expect(onRetry).not.toHaveBeenCalled();
  clipboard.dispatchEvent(new Event("clipboardchange"));
  await vi.advanceTimersByTimeAsync(0);
  expect(onReceive).toHaveBeenCalledExactlyOnceWith(result);
 });

 it.each(["unrelated text", "HanziHome/1234abcd-extra\n{}"])(
  "rejects unrelated clipboard data (%s)",
  async (value) => {
   const { readText, onReceive, onRetry } = launch();
   readText.mockResolvedValueOnce(value);
   window.dispatchEvent(new Event("focus"));
   await vi.advanceTimersByTimeAsync(0);
   expect(onReceive).not.toHaveBeenCalled();
   expect(onRetry).toHaveBeenCalledOnce();
  },
 );

 it("leaves a manual retry after permission denial without asking on each focus", async () => {
  const { readText, onReceive, onRetry } = launch();
  readText.mockRejectedValueOnce(new DOMException("Denied", "NotAllowedError"));
  window.dispatchEvent(new Event("focus"));
  await vi.advanceTimersByTimeAsync(0);
  window.dispatchEvent(new Event("focus"));
  expect(readText).toHaveBeenCalledOnce();
  expect(onReceive).not.toHaveBeenCalled();
  expect(onRetry).toHaveBeenCalledOnce();
 });

 it("discards an in-flight read when leaving the article or starting a manual draft", async () => {
  const { controller, readText, onReceive, onRetry } = launch();
  window.dispatchEvent(new Event("focus"));
  expect(readText).toHaveBeenCalledOnce();
  controller.abort();
  await vi.advanceTimersByTimeAsync(300_000);
  expect(onReceive).not.toHaveBeenCalled();
  expect(onRetry).not.toHaveBeenCalled();
 });

 it("stops listening after five minutes without polling", async () => {
  const { readText, onRetry } = launch();
  await vi.advanceTimersByTimeAsync(300_000);
  window.dispatchEvent(new Event("focus"));
  expect(readText).not.toHaveBeenCalled();
  expect(onRetry).toHaveBeenCalledOnce();
 });
});

describe("Daily Reading source preview", () => {
 beforeEach(() => {
  values.clear();
  vi.stubGlobal("navigator", { onLine: true });
  vi.stubGlobal("window", {
   localStorage: {
    getItem: (key: string) => values.get(key) ?? null,
    setItem: (key: string, value: string) => values.set(key, value),
    removeItem: (key: string) => values.delete(key),
   },
   dispatchEvent: vi.fn(),
   addEventListener: vi.fn(),
   removeEventListener: vi.fn(),
   setTimeout,
   clearTimeout,
  });
 });

 afterEach(() => {
  vi.unstubAllGlobals();
 });

 it("uses the current capture contract without persisting a preview article or capture run", async () => {
  const fetchMock = vi.fn().mockResolvedValue(Response.json(responsePayload));
  vi.stubGlobal("fetch", fetchMock);

  const result = await previewDailyReadingSource();

  expect(result).toEqual(responsePayload);
  expect(values.has("chines-app:daily-reading")).toBe(false);
  expect(fetchMock).toHaveBeenCalledTimes(1);
  const requestInit = fetchMock.mock.calls[0]?.[1];
  const body = typeof requestInit?.body === "string" ? JSON.parse(requestInit.body) : null;
  expect(body).toMatchObject({
   mode: "manual",
   settings: { schemaVersion: "2.2.0", targetLevel: "HSK5" },
   history: [],
  });
  expect(JSON.stringify(body)).not.toMatch(/apiKey|GEMINI_API_KEY|DEEPSEEK_API_KEY/u);
 });
});
