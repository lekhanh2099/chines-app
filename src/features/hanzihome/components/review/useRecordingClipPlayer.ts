"use client";

import { useCallback, useEffect, useRef } from "react";

import { claimAudioFocus, releaseAudioFocus } from "@/lib/audio/audio-focus";
import type { DictationAudioClip } from "@/features/hanzihome/practice/textbook-dictation-texts";

/** Plays one span of a textbook recording and stops at its end. */
export function useRecordingClipPlayer() {
 const audioRef = useRef<HTMLAudioElement | null>(null);
 const clipEndRef = useRef(0);

 const stopClip = useCallback(() => {
  audioRef.current?.pause();
 }, []);

 const getElement = useCallback(() => {
  if (audioRef.current) return audioRef.current;
  const created = new Audio();
  created.preload = "auto";
  created.addEventListener("timeupdate", () => {
   if (created.currentTime >= clipEndRef.current) created.pause();
  });
  audioRef.current = created;
  return created;
 }, []);

 const playClip = useCallback(
  (clip: DictationAudioClip, rate: number) => {
   claimAudioFocus(stopClip);
   const element = getElement();
   clipEndRef.current = clip.endSec;
   const start = () => {
    element.currentTime = clip.startSec;
    element.playbackRate = rate;
    void element.play().catch(() => undefined);
   };
   if (element.src.endsWith(clip.src)) {
    start();
    return;
   }
   element.src = clip.src;
   element.addEventListener("loadedmetadata", start, { once: true });
   element.load();
  },
  [getElement, stopClip],
 );

 useEffect(
  () => () => {
   releaseAudioFocus(stopClip);
   audioRef.current?.pause();
   audioRef.current = null;
  },
  [stopClip],
 );

 return { playClip, stopClip };
}
