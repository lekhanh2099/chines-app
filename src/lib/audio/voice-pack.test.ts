import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { voicePackClipId } from "@/lib/speech/voice-pack-key";

const manifest = { zh: { [voicePackClipId("zh", "开户")]: "kaihu" }, vi: {} };

/** Cache Storage of one browser, which outlives a page. */
function storageOf(stored: Map<string, Response>) {
 return {
  open: async () => ({
   match: async (url: string) => stored.get(url)?.clone(),
   put: async (url: string, response: Response) => {
    stored.set(url, response);
   },
  }),
 };
}

const fetchManifest = vi.fn<() => Promise<Response>>();

/** A freshly opened page. */
async function openPage() {
 vi.resetModules();
 const { voicePackClipUrl } = await import("./voice-pack");
 return () => voicePackClipUrl("开户", "zh-CN-XiaoxiaoNeural");
}

beforeEach(() => {
 fetchManifest.mockReset();
 vi.stubGlobal("fetch", fetchManifest);
 vi.stubGlobal("caches", storageOf(new Map()));
});
afterEach(() => vi.unstubAllGlobals());

describe("the list of clips", () => {
 it("is asked for once a page and is still known without a network", async () => {
  fetchManifest.mockImplementation(async () => Response.json(manifest));
  const clipUrl = await openPage();
  expect(await clipUrl()).toMatch(/\/zh\/kaihu\.mp3$/);
  await clipUrl();
  expect(fetchManifest).toHaveBeenCalledTimes(1);

  fetchManifest.mockRejectedValue(new TypeError("Failed to fetch"));
  const clipUrlOffline = await openPage();
  expect(await clipUrlOffline()).toMatch(/\/zh\/kaihu\.mp3$/);
 });

 it.each([
  ["the server is in trouble", async () => new Response("", { status: 503 })],
  ["there is no network", () => Promise.reject(new TypeError("Failed to fetch"))],
 ])("is asked for again after %s", async (_case, answer) => {
  fetchManifest.mockImplementationOnce(answer);
  fetchManifest.mockImplementation(async () => Response.json(manifest));
  const clipUrl = await openPage();
  expect(await clipUrl()).toBe("");
  expect(await clipUrl()).toMatch(/\/zh\/kaihu\.mp3$/);
 });

 it("stays empty where the app has no voice pack", async () => {
  fetchManifest.mockImplementation(async () => new Response("", { status: 404 }));
  const clipUrl = await openPage();
  expect(await clipUrl()).toBe("");
  expect(await clipUrl()).toBe("");
  expect(fetchManifest).toHaveBeenCalledTimes(1);
 });

 it("does not need Cache Storage", async () => {
  vi.stubGlobal("caches", { open: () => Promise.reject(new DOMException("", "SecurityError")) });
  fetchManifest.mockImplementation(async () => Response.json(manifest));
  const clipUrl = await openPage();
  expect(await clipUrl()).toMatch(/\/zh\/kaihu\.mp3$/);
 });
});
