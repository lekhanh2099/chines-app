import { afterEach, describe, expect, it, vi } from "vitest";

import { buildCacheKey, getCachedAudio, setCachedAudio } from "./tts-cache";

afterEach(() => vi.unstubAllGlobals());

describe("IndexedDB audio lifetime", () => {
 it.each([true, false])(
  "finishes when the write transaction settles (committed: %s)",
  async (committed) => {
   const key = buildCacheKey("你好", "zh-CN-XiaoxiaoNeural", 1);
   const blob = new Blob(["voice"], { type: "audio/mpeg" });
   const rows = new Map<string, { key: string; blob: Blob; createdAt: number }>();
   const put = vi.fn<(row: Parameters<typeof rows.set>[1]) => void>();
   const read = {
    get result() {
     return rows.get(key);
    },
    onsuccess: () => {},
   };
   const tx = {
    objectStore: () => ({
     put,
     count: () => ({ result: 1 }),
     get: () => {
      queueMicrotask(() => read.onsuccess());
      return read;
     },
    }),
    oncomplete: () => {},
    onabort: () => {},
   };
   const close = vi.fn();
   const open = vi.fn(() => {
    const request = { result: { transaction: () => tx, close }, onsuccess: () => {} };
    queueMicrotask(() => request.onsuccess());
    return request;
   });
   vi.stubGlobal("indexedDB", { open });
   const finished = vi.fn();
   const saving = setCachedAudio(key, blob).then(finished);
   await vi.waitFor(() => expect(put).toHaveBeenCalledOnce());
   expect(finished).not.toHaveBeenCalled();
   const row = put.mock.calls[0]?.[0];
   if (!row) throw new Error("Missing audio write");
   if (committed) {
    rows.set(key, row);
    tx.oncomplete();
   } else {
    tx.onabort();
   }
   await saving;
   await expect(getCachedAudio(key)).resolves.toBe(committed ? blob : null);
   expect(close).toHaveBeenCalledTimes(2);
  },
 );

 it("treats a closed connection as a miss and lets playback continue", async () => {
  const close = vi.fn();
  vi.stubGlobal("indexedDB", {
   open: () => {
    const request = {
     result: {
      close,
      transaction: () => {
       throw new Error("closed");
      },
     },
     onsuccess: () => {},
    };
    queueMicrotask(() => request.onsuccess());
    return request;
   },
  });
  await expect(getCachedAudio("missing")).resolves.toBeNull();
  await expect(setCachedAudio("missing", new Blob(["audio"]))).resolves.toBeUndefined();
  expect(close).toHaveBeenCalledTimes(2);
 });
 it("clears older quieter clips when upgrading the IndexedDB schema", async () => {
  const clear = vi.fn();
  const close = vi.fn();
  const open = vi.fn(() => {
   const request = {
    result: {
     objectStoreNames: { contains: () => true },
     transaction: () => ({
      objectStore: () => ({
       get: () => {
        const read = { result: undefined, onsuccess: () => {} };
        queueMicrotask(() => read.onsuccess());
        return read;
       },
      }),
     }),
     close,
    },
    transaction: {
     objectStore: () => ({ clear }),
    },
    onupgradeneeded: (_event: { oldVersion: number }) => {},
    onsuccess: () => {},
   };
   queueMicrotask(() => {
    request.onupgradeneeded({ oldVersion: 1 });
    request.onsuccess();
   });
   return request;
  });
  vi.stubGlobal("indexedDB", { open });
  await expect(getCachedAudio("old-key")).resolves.toBeNull();
  expect(clear).toHaveBeenCalledOnce();
 });
});

describe("buildCacheKey", () => {
 it("separates cached audio by text, voice, and rate", () => {
  expect(buildCacheKey("你好", "zh-CN-XiaoxiaoNeural", 1)).not.toBe(
   buildCacheKey("你好", "zh-CN-XiaoxiaoNeural", 0.9),
  );
  expect(buildCacheKey("你好", "zh-CN-XiaoxiaoNeural", 1)).not.toBe(
   buildCacheKey("你好", "zh-CN-YunxiNeural", 1),
  );
  expect(buildCacheKey("你好", "zh-CN-XiaoxiaoNeural", 1)).not.toBe(
   buildCacheKey("您好", "zh-CN-XiaoxiaoNeural", 1),
  );
 });
});
