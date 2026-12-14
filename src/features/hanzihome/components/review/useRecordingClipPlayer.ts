"use client";

import { useCallback, useEffect, useRef, useState } from "react";

import { claimAudioFocus, releaseAudioFocus } from "@/lib/audio/audio-focus";
import type { DictationAudioClip } from "@/features/hanzihome/practice/textbook-dictation-texts";

export function recordingClipKey(clip: DictationAudioClip): string {
 return `${clip.src}:${clip.startSec}:${clip.endSec}`;
}

/**
 * Plays, pauses, resumes and seeks one span of a textbook recording, stopping at
 * its end and reporting live playback progress for UI transport controls.
 */
export function useRecordingClipPlayer() {
 const audioRef = useRef<HTMLAudioElement | null>(null);
 const activeClipRef = useRef<DictationAudioClip | null>(null);
 const onEndedRef = useRef<(() => void) | null>(null);
 const frameRef = useRef(0);
 const playTokenRef = useRef(0);

 const [isPlaying, setIsPlaying] = useState(false);
 const [currentSec, setCurrentSec] = useState(0);
 const [loadedClipKey, setLoadedClipKey] = useState<string | null>(null);

 const stopFrameLoop = useCallback(() => {
  if (frameRef.current !== 0) {
   cancelAnimationFrame(frameRef.current);
   frameRef.current = 0;
  }
 }, []);

 const pauseClip = useCallback(() => {
  playTokenRef.current += 1;
  stopFrameLoop();
  onEndedRef.current = null;
  audioRef.current?.pause();
  setIsPlaying(false);
 }, [stopFrameLoop]);

 const stopClip = useCallback(() => {
  pauseClip();
  const clip = activeClipRef.current;
  if (clip) {
   setCurrentSec(clip.startSec);
  }
 }, [pauseClip]);

 const finishClip = useCallback(
  (endSec: number) => {
   stopFrameLoop();
   const element = audioRef.current;
   if (element) {
    element.pause();
    element.currentTime = endSec;
   }
   setCurrentSec(endSec);
   setIsPlaying(false);
   const onEnded = onEndedRef.current;
   onEndedRef.current = null;
   onEnded?.();
  },
  [stopFrameLoop],
 );

 const frameHandlerRef = useRef<() => void>(() => {});
 const scheduleFrame = useCallback(() => {
  stopFrameLoop();
  frameRef.current = requestAnimationFrame(() => frameHandlerRef.current());
 }, [stopFrameLoop]);

 useEffect(() => {
  frameHandlerRef.current = () => {
   const element = audioRef.current;
   const clip = activeClipRef.current;
   if (!element || !clip) return;
   const time = element.currentTime;
   setCurrentSec(time);
   if (time >= clip.endSec) {
    finishClip(clip.endSec);
    return;
   }
   scheduleFrame();
  };
 }, [finishClip, scheduleFrame]);

 const getElement = useCallback(() => {
  if (audioRef.current) return audioRef.current;
  const created = new Audio();
  created.preload = "auto";
  created.addEventListener("ended", () => {
   const clip = activeClipRef.current;
   finishClip(clip ? clip.endSec : created.currentTime);
  });
  audioRef.current = created;
  return created;
 }, [finishClip]);

 const startFrom = useCallback(
  (clip: DictationAudioClip, fromSec: number, rate: number, onEnded?: () => void) => {
   claimAudioFocus(pauseClip);
   const element = getElement();
   const token = playTokenRef.current + 1;
   playTokenRef.current = token;
   activeClipRef.current = clip;
   onEndedRef.current = onEnded ?? null;
   setLoadedClipKey(recordingClipKey(clip));
   setCurrentSec(fromSec);

   const begin = () => {
    if (playTokenRef.current !== token) return;
    element.currentTime = fromSec;
    element.playbackRate = rate;
    void element
     .play()
     .then(() => {
      if (playTokenRef.current !== token) {
       element.pause();
       return;
      }
      setIsPlaying(true);
      scheduleFrame();
     })
     .catch(() => {
      if (playTokenRef.current !== token) return;
      onEndedRef.current = null;
      setIsPlaying(false);
     });
   };

   if (element.getAttribute("src") === clip.src) {
    begin();
    return;
   }
   element.src = clip.src;
   element.addEventListener("loadedmetadata", begin, { once: true });
   element.load();
  },
  [getElement, pauseClip, scheduleFrame],
 );

 const playClip = useCallback(
  (clip: DictationAudioClip, rate: number, onEnded?: () => void) => {
   startFrom(clip, clip.startSec, rate, onEnded);
  },
  [startFrom],
 );

 const resumeClip = useCallback(
  (clip: DictationAudioClip, rate: number, onEnded?: () => void) => {
   const element = audioRef.current;
   const sameClip = loadedClipKey === recordingClipKey(clip);
   if (
    element &&
    sameClip &&
    element.getAttribute("src") === clip.src &&
    element.currentTime >= clip.startSec &&
    element.currentTime < clip.endSec - 0.05
   ) {
    startFrom(clip, element.currentTime, rate, onEnded);
    return;
   }
   startFrom(clip, clip.startSec, rate, onEnded);
  },
  [loadedClipKey, startFrom],
 );

 const seekClip = useCallback(
  (clip: DictationAudioClip, deltaSec: number) => {
   const element = getElement();
   const key = recordingClipKey(clip);
   const isSameClip =
    activeClipRef.current !== null &&
    recordingClipKey(activeClipRef.current) === key &&
    element.getAttribute("src") === clip.src;
   const baseSec = isSameClip ? element.currentTime : clip.startSec;
   const maxSec = Math.max(clip.startSec, clip.endSec - 0.05);
   const nextSec = Math.min(maxSec, Math.max(clip.startSec, baseSec + deltaSec));

   activeClipRef.current = clip;
   setLoadedClipKey(key);
   setCurrentSec(nextSec);

   if (element.getAttribute("src") === clip.src) {
    element.currentTime = nextSec;
    return;
   }
   const token = playTokenRef.current + 1;
   playTokenRef.current = token;
   element.src = clip.src;
   element.addEventListener(
    "loadedmetadata",
    () => {
     if (playTokenRef.current !== token) return;
     element.currentTime = nextSec;
    },
    { once: true },
   );
   element.load();
  },
  [getElement],
 );

 const setClipRate = useCallback((rate: number) => {
  if (audioRef.current) {
   audioRef.current.playbackRate = rate;
  }
 }, []);

 useEffect(
  () => () => {
   releaseAudioFocus(pauseClip);
   stopFrameLoop();
   onEndedRef.current = null;
   audioRef.current?.pause();
   audioRef.current = null;
  },
  [pauseClip, stopFrameLoop],
 );

 return {
  isPlaying,
  currentSec,
  loadedClipKey,
  playClip,
  resumeClip,
  pauseClip,
  seekClip,
  setClipRate,
  stopClip,
 };
}
