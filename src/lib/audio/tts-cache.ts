/**
 * IndexedDB-based audio cache for TTS.
 * Stores audio blobs keyed by text + voice + rate to avoid redundant API calls.
 */
import { z } from "zod";

const DB_NAME = "tts-audio-cache";
const STORE_NAME = "audio";
const DB_VERSION = 2;
const MAX_ENTRIES = 3000;
const CachedAudioSchema = z.object({
 key: z.string(),
 blob: z.instanceof(Blob).refine((blob) => blob.size > 0),
 createdAt: z.number(),
});

function openDb(): Promise<IDBDatabase> {
 return new Promise((resolve, reject) => {
  const request = indexedDB.open(DB_NAME, DB_VERSION);

  request.onupgradeneeded = (event) => {
   const db = request.result;
   if (!db.objectStoreNames.contains(STORE_NAME)) {
    const store = db.createObjectStore(STORE_NAME, { keyPath: "key" });
    store.createIndex("createdAt", "createdAt");
   } else if (event.oldVersion < DB_VERSION) {
    // Edge TTS output loudness was raised to match -16 LUFS; drop older quieter clips.
    request.transaction?.objectStore(STORE_NAME).clear();
   }
  };

  request.onsuccess = () => resolve(request.result);
  request.onerror = () => reject(request.error);
 });
}

export function buildCacheKey(text: string, voice: string, rate: number): string {
 return `${voice}::${rate}::${text}`;
}

export async function getCachedAudio(
 key: string,
): Promise<z.infer<z.ZodNullable<z.ZodType<Blob>>>> {
 try {
  const db = await openDb();
  try {
   const tx = db.transaction(STORE_NAME, "readonly");
   return await new Promise<z.infer<z.ZodNullable<z.ZodType<Blob>>>>((resolve) => {
    tx.onabort = () => resolve(null);
    const request = tx.objectStore(STORE_NAME).get(key);
    request.onsuccess = () => {
     const result = CachedAudioSchema.safeParse(request.result);
     resolve(result.success ? result.data.blob : null);
    };
    request.onerror = () => resolve(null);
   });
  } finally {
   db.close();
  }
 } catch {
  return null;
 }
}

export async function setCachedAudio(key: string, blob: Blob): Promise<void> {
 try {
  const db = await openDb();
  try {
   const tx = db.transaction(STORE_NAME, "readwrite");
   await new Promise<void>((resolve) => {
    tx.oncomplete = () => resolve();
    tx.onabort = () => resolve();
    const store = tx.objectStore(STORE_NAME);
    store.put({ key, blob, createdAt: Date.now() });

    // Evict oldest entries if over limit
    const countReq = store.count();
    countReq.onsuccess = () => {
     if (countReq.result > MAX_ENTRIES) {
      const idx = store.index("createdAt");
      const cursor = idx.openCursor();
      let deleted = 0;
      const toDelete = countReq.result - MAX_ENTRIES;
      cursor.onsuccess = () => {
       const cur = cursor.result;
       if (cur && deleted < toDelete) {
        cur.delete();
        deleted++;
        cur.continue();
       }
      };
     }
    };
   });
  } finally {
   db.close();
  }
 } catch {
  // Caching is best-effort
 }
}
