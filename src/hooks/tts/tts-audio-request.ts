import { buildCacheKey, getCachedAudio, setCachedAudio } from "@/lib/audio/tts-cache";
import { loadVoicePackClip, voicePackClipUrl } from "@/lib/audio/voice-pack";
import { recordTtsCacheRead } from "@/lib/storage/storage-persistence";
import { TTS_AUTH_ERROR_MESSAGE } from "./tts-contract";

const prefetches = new Map<string, Promise<Blob>>();

/** Dictation offers speeds outside the synthesis range. The audio element applies the balance. */
export function sequenceSynthesisRate(rate: number) {
 return Math.max(0.75, Math.min(1.25, rate));
}

/** Share an upcoming sentence with playback without tying its lifetime to a single listener. */
export function prefetchTTSAudio(text: string, voice: string, rate: number) {
 const key = buildCacheKey(text, voice, rate);
 const pending = prefetches.get(key);
 if (pending) return pending;
 const request = loadTTSAudio(text, voice, rate, new AbortController()).finally(() => {
  prefetches.delete(key);
 });
 prefetches.set(key, request);
 return request;
}

/**
 * Plays the pre-generated voice-pack clip when the pack has `text` (vocabulary words and meanings);
 * otherwise reads synthesized audio from the cache, or requests it from `/api/tts` and caches it.
 */
export async function loadTTSAudio(
 text: string,
 voiceName: string,
 synthesisRate: number,
 controller: AbortController,
): Promise<Blob> {
 const cacheKey = buildCacheKey(text, voiceName, synthesisRate);
 const pending = prefetches.get(cacheKey);
 if (pending) {
  const blob = await pending;
  if (controller.signal.aborted) throw new Error("TTS preparation cancelled");
  return blob;
 }
 const packUrl = await voicePackClipUrl(text, voiceName);
 if (controller.signal.aborted) throw new Error("TTS preparation cancelled");
 if (packUrl) {
  try {
   return await loadVoicePackClip(packUrl, controller.signal);
  } catch (error) {
   if (controller.signal.aborted) throw error;
   // An unreadable clip falls back to synthesized speech below.
  }
 }
 const cached = await getCachedAudio(cacheKey);
 if (controller.signal.aborted) throw new Error("TTS preparation cancelled");
 recordTtsCacheRead(Boolean(cached));
 if (cached) return cached;
 const response = await fetch("/api/tts", {
  method: "POST",
  headers: { "Content-Type": "application/json" },
  body: JSON.stringify({ text, voice: voiceName, rate: synthesisRate }),
  signal: controller.signal,
 });
 if (response.status === 401) throw new Error(TTS_AUTH_ERROR_MESSAGE);
 if (!response.ok) throw new Error(`TTS API ${response.status}`);
 const blob = await response.blob();
 if (controller.signal.aborted) throw new Error("TTS preparation cancelled");
 await setCachedAudio(cacheKey, blob);
 if (controller.signal.aborted) throw new Error("TTS preparation cancelled");
 return blob;
}
