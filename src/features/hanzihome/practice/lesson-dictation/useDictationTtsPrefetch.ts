"use client";

import { useEffect, useRef, useState } from "react";

import { fetchMandarinAudioBlob } from "@/features/hanzihome/hooks/useFastMandarinSpeech";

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
 const texts = entries.flatMap((entry) => (entry.audio === undefined ? [entry.zh] : []));
 const key = `${voice}|${rate}|${texts.join("\n")}`;
 const [progress, setProgress] = useState({ key: "", done: 0, running: false });
 const controllerRef = useRef<AbortController>(null);

 useEffect(
  () => () => {
   controllerRef.current?.abort();
  },
  [key],
 );

 const start = () => {
  controllerRef.current?.abort();
  const controller = new AbortController();
  controllerRef.current = controller;
  const queue = [...texts];
  let done = 0;
  setProgress({ key, done: 0, running: true });
  const worker = async () => {
   for (let text = queue.shift(); text !== undefined; text = queue.shift()) {
    if (controller.signal.aborted) return;
    await fetchMandarinAudioBlob(text, voice || undefined, rate, controller.signal);
    if (controller.signal.aborted) return;
    done += 1;
    setProgress({ key, done, running: done < texts.length });
   }
  };
  void Promise.all(Array.from({ length: PARALLEL_REQUESTS }, worker));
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
