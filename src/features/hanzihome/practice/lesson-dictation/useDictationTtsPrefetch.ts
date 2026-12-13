"use client";

import { useEffect, useEffectEvent, useMemo, useRef, useState } from "react";

import { prefetchTTSAudio, sequenceSynthesisRate } from "@/hooks/tts/tts-audio-request";
import { splitSpeechSegments } from "@/hooks/tts/tts-text";
import { buildCacheKey, getCachedAudio } from "@/lib/audio/tts-cache";
import { requestStoragePersistence } from "@/lib/storage/storage-persistence";

import type { LessonDictationEntry } from "./lesson-dictation-model";

const PARALLEL_REQUESTS = 3;

/**
 * Generates and caches the TTS audio of every sentence that has no recording,
 * so playback starts at once instead of waiting for each sentence.
 */
export function useDictationTtsPrefetch({
 entries,
 voice,
 rate,
}: {
 entries: readonly LessonDictationEntry[];
 voice: string;
 rate: number;
}) {
 const texts = useMemo(
  () =>
   entries.flatMap((entry) => (entry.audio === undefined ? splitSpeechSegments([entry.zh]) : [])),
  [entries],
 );
 const synthesisRate = sequenceSynthesisRate(rate);
 const key = JSON.stringify([voice, synthesisRate, texts]);
 const [progress, setProgress] = useState({ key: "", done: 0, running: false, missing: texts });
 const controllerRef = useRef<AbortController>(null);

 const restore = useEffectEvent(async (controller: AbortController) => {
  if (!voice || !texts.length) return;
  const missing: string[] = [];
  for (const text of texts) {
   if (controller.signal.aborted) return;
   if (!(await getCachedAudio(buildCacheKey(text, voice, synthesisRate)))) {
    missing.push(text);
   }
  }
  return { key, done: texts.length - missing.length, running: false, missing };
 });

 useEffect(() => {
  const controller = new AbortController();
  controllerRef.current = controller;
  void restore(controller).then((saved) => {
   if (saved && !controller.signal.aborted) setProgress(saved);
  });
  return () => controllerRef.current?.abort();
 }, [key]);

 const start = () => {
  if (!voice || (progress.key === key && progress.running)) return;
  controllerRef.current?.abort();
  const controller = new AbortController();
  controllerRef.current = controller;
  void requestStoragePersistence();
  const missing = progress.key === key ? progress.missing : texts;
  const queue = [...missing];
  const failed: string[] = [];
  let done = texts.length - queue.length;
  setProgress({ key, done, running: true, missing });
  const worker = async () => {
   for (let text = queue.shift(); text !== undefined; text = queue.shift()) {
    if (controller.signal.aborted) return;
    try {
     await prefetchTTSAudio(text, voice, synthesisRate);
     if (controller.signal.aborted) return;
     // Playback may succeed even if IndexedDB refused the write.
     if (!(await getCachedAudio(buildCacheKey(text, voice, synthesisRate)))) {
      failed.push(text);
      continue;
     }
    } catch {
     failed.push(text);
     continue;
    }
    if (controller.signal.aborted) return;
    done += 1;
    setProgress({ key, done, running: true, missing });
   }
  };
  void Promise.all(Array.from({ length: PARALLEL_REQUESTS }, worker)).then(() => {
   if (!controller.signal.aborted) setProgress({ key, done, running: false, missing: failed });
  });
 };

 const current = progress.key === key ? progress : { done: 0, running: false };
 return {
  total: texts.length,
  done: current.done,
  running: current.running,
  ready: texts.length > 0 && current.done >= texts.length,
  start,
 };
}
