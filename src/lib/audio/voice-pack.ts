/**
 * Pre-generated vocabulary voices (scripts/voice-pack): local-model clips served from the public
 * Storage bucket "voice-pack" of the app's Supabase project (public/audio/voice-pack without one).
 * A text in the pack plays its clip instead of being synthesized by /api/tts. Clips live in Cache Storage
 * once fetched, so a downloaded lesson keeps its voices offline and apart from the TTS cache's eviction.
 */
import { z } from "zod";

import {
 VOICE_PACK_BASE_PATH,
 VOICE_PACK_REVISION,
 voicePackClipId,
 voicePackClipPath,
 voicePackLanguage,
} from "@/lib/speech/voice-pack-key";

const CACHE_NAME = `voice-pack-${VOICE_PACK_REVISION}`;
const PARALLEL_DOWNLOADS = 6;
/** Clip id (hash of the text) → file name without ".mp3", per language. */
const manifestSchema = z.object({
 zh: z.record(z.string(), z.string()),
 vi: z.record(z.string(), z.string()),
});

const supabaseUrl = z
 .url()
 .safeParse(process.env.NEXT_PUBLIC_SUPABASE_URL)
 .data?.replace(/\/+$/, "");
const packBase = supabaseUrl
 ? `${supabaseUrl}/storage/v1/object/public/voice-pack/${VOICE_PACK_REVISION}`
 : VOICE_PACK_BASE_PATH;
const manifestUrl = `${packBase}/manifest.json`;

const manifestRequests = new Map<
 string,
 Promise<ReadonlyMap<string, ReadonlyMap<string, string>>>
>();

/** The list of clips; without a network, the one that was stored last. */
async function fetchManifest() {
 try {
  const response = await fetch(manifestUrl);
  // A server in trouble is asked again later; one that has no pack is not.
  if (response.status >= 500) throw new Error(`Voice pack ${response.status}`);
  if (response.ok) void storeManifest(response.clone());
  return response;
 } catch (error) {
  const stored = await (await caches.open(CACHE_NAME)).match(manifestUrl);
  if (stored) return stored;
  throw error;
 }
}

async function storeManifest(response: Response) {
 try {
  await (await caches.open(CACHE_NAME)).put(manifestUrl, response);
 } catch {
  // Without Cache Storage, the clips just need a network.
 }
}

function loadManifest() {
 const pending = manifestRequests.get(manifestUrl);
 if (pending) return pending;
 const request = fetchManifest()
  .then((response) => (response.ok ? response.json() : {}))
  .then((body) => {
   const parsed = manifestSchema.safeParse(body);
   const files = parsed.success ? parsed.data : { zh: {}, vi: {} };
   return new Map([
    ["zh", new Map(Object.entries(files.zh))],
    ["vi", new Map(Object.entries(files.vi))],
   ]);
  })
  .catch(() => {
   manifestRequests.delete(manifestUrl);
   return new Map<string, ReadonlyMap<string, string>>();
  });
 manifestRequests.set(manifestUrl, request);
 return request;
}

/** The clip's URL when the pack has `text` for `voice`, otherwise "". */
export async function voicePackClipUrl(text: string, voice: string): Promise<string> {
 const language = voicePackLanguage(voice);
 if (!language) return "";
 const id = voicePackClipId(language, text);
 const manifest = await loadManifest();
 const stem = manifest.get(language)?.get(id);
 return stem ? voicePackClipPath(language, stem, packBase) : "";
}

let staleCachesCleared = false;

/** Drops the clips of earlier pack revisions, which no manifest points to any more. */
function clearStaleCaches() {
 if (staleCachesCleared) return;
 staleCachesCleared = true;
 void caches
  .keys()
  .then((names) =>
   Promise.all(
    names
     .filter((name) => name.startsWith("voice-pack-") && name !== CACHE_NAME)
     .map((name) => caches.delete(name)),
   ),
  )
  .catch(() => undefined);
}

async function fetchCachedClip(url: string, signal?: AbortSignal) {
 clearStaleCaches();
 const cache = await caches.open(CACHE_NAME);
 const cached = await cache.match(url);
 if (cached) return cached.blob();
 const response = await fetch(url, { signal });
 if (!response.ok) throw new Error(`Voice pack ${response.status}`);
 await cache.put(url, response.clone());
 return response.blob();
}

/** Reads a clip through Cache Storage, or straight from the network where Cache Storage is unavailable. */
async function fetchClip(url: string, signal?: AbortSignal) {
 try {
  return await fetchCachedClip(url, signal);
 } catch (error) {
  if (signal?.aborted) throw error;
 }
 const response = await fetch(url, { signal });
 if (!response.ok) throw new Error(`Voice pack ${response.status}`);
 return response.blob();
}

/**
 * The pack's clip at `url` (from voicePackClipUrl). Rejects when it cannot be read, so the caller
 * falls back to synthesized speech.
 */
export function loadVoicePackClip(url: string, signal?: AbortSignal): Promise<Blob> {
 return fetchClip(url, signal);
}

export type VoicePackRequest = { readonly text: string; readonly voice: string };
export type VoicePackProgress = {
 readonly total: number;
 readonly ready: number;
 readonly missing: number;
};

/**
 * Stores the pack clips of `requests` on this device. `missing` counts texts the pack has no clip for
 * (they keep using synthesized speech).
 */
export async function downloadVoicePackClips(
 requests: readonly VoicePackRequest[],
 onProgress?: (progress: VoicePackProgress) => void,
 signal?: AbortSignal,
): Promise<VoicePackProgress> {
 const urls = new Set<string>();
 let missing = 0;
 for (const request of requests) {
  const url = await voicePackClipUrl(request.text, request.voice);
  if (url) urls.add(url);
  else missing += 1;
 }
 const queue = [...urls];
 let ready = 0;
 const report = () => onProgress?.({ total: urls.size, ready, missing });
 report();
 const worker = async () => {
  for (let url = queue.shift(); url !== undefined; url = queue.shift()) {
   if (signal?.aborted) return;
   try {
    await fetchClip(url, signal);
    ready += 1;
   } catch {
    // A failed clip falls back to synthesized speech when played.
   }
   report();
  }
 };
 await Promise.all(Array.from({ length: PARALLEL_DOWNLOADS }, worker));
 return { total: urls.size, ready, missing };
}
