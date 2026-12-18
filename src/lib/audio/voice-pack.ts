/**
 * Pre-generated vocabulary voices (scripts/voice-pack): local-model clips served from public/audio/voice-pack.
 * A text in the pack plays its clip instead of being synthesized by /api/tts. Clips live in Cache Storage
 * once fetched, so a downloaded lesson keeps its voices offline and apart from the TTS cache's eviction.
 */
import { z } from "zod";

import {
 VOICE_PACK_MANIFEST_PATH,
 voicePackClipId,
 voicePackClipPath,
 voicePackLanguage,
} from "@/lib/speech/voice-pack-key";

const CACHE_NAME = "voice-pack-v1";
const PARALLEL_DOWNLOADS = 6;
const manifestSchema = z.object({ zh: z.array(z.string()), vi: z.array(z.string()) });

const manifestRequests = new Map<string, Promise<ReadonlyMap<string, ReadonlySet<string>>>>();

function loadManifest() {
 const pending = manifestRequests.get(VOICE_PACK_MANIFEST_PATH);
 if (pending) return pending;
 const request = fetch(VOICE_PACK_MANIFEST_PATH)
  .then((response) => (response.ok ? response.json() : {}))
  .then((body) => {
   const parsed = manifestSchema.safeParse(body);
   const ids = parsed.success ? parsed.data : { zh: [], vi: [] };
   return new Map([
    ["zh", new Set(ids.zh)],
    ["vi", new Set(ids.vi)],
   ]);
  })
  .catch(() => {
   manifestRequests.delete(VOICE_PACK_MANIFEST_PATH);
   return new Map<string, ReadonlySet<string>>();
  });
 manifestRequests.set(VOICE_PACK_MANIFEST_PATH, request);
 return request;
}

/** The clip's URL when the pack has `text` for `voice`, otherwise "". */
export async function voicePackClipUrl(text: string, voice: string): Promise<string> {
 const language = voicePackLanguage(voice);
 if (!language) return "";
 const id = voicePackClipId(language, text);
 const manifest = await loadManifest();
 return manifest.get(language)?.has(id) ? voicePackClipPath(language, id) : "";
}

async function fetchCachedClip(url: string, signal?: AbortSignal) {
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
