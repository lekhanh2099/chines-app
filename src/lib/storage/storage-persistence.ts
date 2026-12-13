import { z } from "zod";
import {
 getBrowserStorage,
 readVersionedStorage,
 writeVersionedStorage,
} from "./versioned-storage";

const count = z.number().int().nonnegative();
const studyMetrics = {
 key: "hanzihome:study-metrics",
 version: 1,
 schema: z.strictObject({
  opens: count,
  reloads: count,
  resumes: count,
  lastResumeMs: count,
  ttsReads: count,
  ttsHits: count,
 }),
 fallback: { opens: 0, reloads: 0, resumes: 0, lastResumeMs: 0, ttsReads: 0, ttsHits: 0 },
};

export function readStudyMetrics() {
 return readVersionedStorage(getBrowserStorage(), studyMetrics);
}

export function recordStudyOpen(reloaded: boolean) {
 const metrics = readStudyMetrics();
 writeVersionedStorage(getBrowserStorage(), studyMetrics, {
  ...metrics,
  opens: metrics.opens + 1,
  reloads: metrics.reloads + Number(reloaded),
 });
}

export function recordStudyResume() {
 const metrics = readStudyMetrics();
 writeVersionedStorage(getBrowserStorage(), studyMetrics, {
  ...metrics,
  resumes: metrics.resumes + 1,
  lastResumeMs: Math.round(performance.now()),
 });
}

export function recordTtsCacheRead(hit: boolean) {
 const metrics = readStudyMetrics();
 writeVersionedStorage(getBrowserStorage(), studyMetrics, {
  ...metrics,
  ttsReads: metrics.ttsReads + 1,
  ttsHits: metrics.ttsHits + Number(hit),
 });
}

interface StoragePersistenceResult {
 supported: boolean;
 persisted: boolean;
}

function getStorageManager(): StorageManager | undefined {
 if (typeof window === "undefined" || typeof navigator === "undefined") {
  return undefined;
 }
 return navigator.storage;
}

export async function requestStoragePersistence(): Promise<StoragePersistenceResult> {
 const storage = getStorageManager();
 if (!storage || !storage.persist) {
  return { supported: false, persisted: false };
 }

 try {
  const isAlreadyPersisted = await storage.persisted();
  if (isAlreadyPersisted) {
   return { supported: true, persisted: true };
  }

  const granted = await storage.persist();
  return { supported: true, persisted: granted };
 } catch {
  return { supported: true, persisted: false };
 }
}
