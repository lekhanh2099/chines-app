import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import {
 readStudyMetrics,
 recordStudyOpen,
 recordStudyResume,
 recordTtsCacheRead,
 requestStoragePersistence,
} from "./storage-persistence";

describe("storage-persistence", () => {
 beforeEach(() => {
  vi.restoreAllMocks();
 });

 afterEach(() => {
  vi.unstubAllGlobals();
 });

 it("keeps reloads, actual resumes and TTS reads separate across visits", () => {
  const data = new Map<string, string>();
  vi.stubGlobal("window", {
   localStorage: {
    getItem: (key: string) => data.get(key) ?? null,
    setItem: (key: string, value: string) => data.set(key, value),
   },
  });
  vi.stubGlobal("performance", { now: () => 425.6 });
  recordStudyOpen(false);
  recordTtsCacheRead(false);
  recordStudyOpen(true);
  recordStudyResume();
  recordTtsCacheRead(true);
  expect(readStudyMetrics()).toEqual({
   opens: 2,
   reloads: 1,
   resumes: 1,
   lastResumeMs: 426,
   ttsHits: 1,
   ttsReads: 2,
  });
 });

 it("ignores corrupt metrics and keeps audio usable when storage is full", () => {
  vi.stubGlobal("window", {
   localStorage: {
    getItem: () => "{",
    setItem: () => {
     throw new Error("quota");
    },
   },
  });
  recordTtsCacheRead(true);
  expect(readStudyMetrics().ttsReads).toBe(0);
 });

 describe("requestStoragePersistence", () => {
  it("returns supported: false when navigator.storage is missing", async () => {
   vi.stubGlobal("window", {});
   vi.stubGlobal("navigator", {});

   const result = await requestStoragePersistence();
   expect(result).toEqual({ supported: false, persisted: false });
  });

  it("returns supported: true, persisted: true immediately if already persisted", async () => {
   const persistedMock = vi.fn().mockResolvedValue(true);
   const persistMock = vi.fn().mockResolvedValue(true);

   vi.stubGlobal("window", {});
   vi.stubGlobal("navigator", {
    storage: {
     persisted: persistedMock,
     persist: persistMock,
    },
   });

   const result = await requestStoragePersistence();
   expect(result).toEqual({ supported: true, persisted: true });
   expect(persistedMock).toHaveBeenCalledOnce();
   expect(persistMock).not.toHaveBeenCalled();
  });

  it("calls persist() if not already persisted and returns result", async () => {
   const persistedMock = vi.fn().mockResolvedValue(false);
   const persistMock = vi.fn().mockResolvedValue(true);

   vi.stubGlobal("window", {});
   vi.stubGlobal("navigator", {
    storage: {
     persisted: persistedMock,
     persist: persistMock,
    },
   });

   const result = await requestStoragePersistence();
   expect(result).toEqual({ supported: true, persisted: true });
   expect(persistMock).toHaveBeenCalledOnce();
  });

  it("handles rejection gracefully without throwing", async () => {
   const persistedMock = vi.fn().mockRejectedValue(new Error("SecurityError"));

   vi.stubGlobal("window", {});
   vi.stubGlobal("navigator", {
    storage: {
     persisted: persistedMock,
     persist: vi.fn(),
    },
   });

   const result = await requestStoragePersistence();
   expect(result).toEqual({ supported: true, persisted: false });
  });
 });
});
