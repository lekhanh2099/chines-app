"use client";

import { useCallback, useEffect, useEffectEvent, useRef, useState } from "react";

import { claimAudioFocus, releaseAudioFocus } from "@/lib/audio/audio-focus";
import { playbackTickDelay } from "@/lib/audio/playback-tick";

import type { DictationAudioClip } from "@/features/hanzihome/practice/textbook-dictation-texts";
import { useSharedMandarinTts } from "@/features/speech/MandarinTtsProvider";
import {
 LessonDictationMode,
 PASSAGE_SEEK_SECONDS,
 SENTENCE_SEEK_SECONDS,
 passageAudioSpan,
 passageEntryIndexAt,
 stepPlaybackRate,
 type LessonDictationEntry,
} from "./lesson-dictation-model";

const LOOP_GAP_MS = 450;

/**
 * Plays lesson dictation sentences from the textbook recording when the entry has
 * one, and through the shared Mandarin TTS otherwise. Sentence mode plays one
 * sentence span; passage mode plays the section from the active sentence on and
 * reports the sentence being heard.
 */
export function useLessonDictationPlayback({
 entries,
 passageAudio,
 activeIndex,
 mode,
 onActiveIndexChange,
}: {
 entries: readonly LessonDictationEntry[];
 passageAudio?: DictationAudioClip;
 activeIndex: number;
 mode: LessonDictationMode;
 onActiveIndexChange: (index: number) => void;
}) {
 const tts = useSharedMandarinTts();
 const audioRef = useRef<HTMLAudioElement>(null);
 const tickTimerRef = useRef<ReturnType<typeof setTimeout>>(undefined);
 const loopTimerRef = useRef<ReturnType<typeof setTimeout>>(undefined);
 const clipIndexRef = useRef(-1);
 const passageIndexRef = useRef(0);
 const ttsRunRef = useRef(0);
 const [isAudioPlaying, setIsAudioPlaying] = useState(false);
 const [isAudioLoading, setIsAudioLoading] = useState(false);
 const [currentSec, setCurrentSec] = useState(0);
 const [loop, setLoop] = useState(false);
 const [pauseAfterSentence, setPauseAfterSentence] = useState(false);
 const [rate, setRate] = useState(tts.rate);

 const passageSpan = passageAudioSpan(entries, passageAudio);
 const hasSentenceRecordings = entries.every((entry) => entry.audio !== undefined);
 const activeEntry = entries[activeIndex];
 const usesRecording =
  mode === LessonDictationMode.Passage ? passageSpan !== null : activeEntry?.audio !== undefined;

 const clearLoopTimer = () => {
  if (loopTimerRef.current !== undefined) {
   clearTimeout(loopTimerRef.current);
   loopTimerRef.current = undefined;
  }
 };

 const ensureAudio = (src: string): HTMLAudioElement => {
  const existing = audioRef.current;
  if (existing && existing.getAttribute("src") === src) return existing;
  existing?.pause();
  const element = existing ?? new Audio();
  element.preload = "auto";
  element.src = src;
  audioRef.current = element;
  return element;
 };

 const stopTicking = () => {
  clearTimeout(tickTimerRef.current);
  tickTimerRef.current = undefined;
 };

 const pauseAudio = () => {
  stopTicking();
  audioRef.current?.pause();
  setIsAudioPlaying(false);
 };

 const stop = () => {
  clearLoopTimer();
  ttsRunRef.current += 1;
  pauseAudio();
  tts.stop();
 };

 // Runs for each reported position and at the end of each span; refreshed after every render.
 const tickHandlerRef = useRef<() => void>(() => {});
 const scheduleTick = (delayMs: number) => {
  stopTicking();
  tickTimerRef.current = setTimeout(() => tickHandlerRef.current(), delayMs);
 };
 const handleTick = () => {
  const element = audioRef.current;
  if (!element) return;
  const time = element.currentTime;
  let boundarySec = Infinity;
  setCurrentSec(time);

  if (mode === LessonDictationMode.Sentence) {
   const clip = entries[clipIndexRef.current]?.audio;
   if (clip) boundarySec = clip.endSec;
   if (clip && time >= clip.endSec) {
    pauseAudio();
    element.currentTime = clip.endSec;
    if (loop) {
     const index = clipIndexRef.current;
     loopTimerRef.current = setTimeout(() => playClip(index), LOOP_GAP_MS);
    }
    return;
   }
  } else if (passageSpan) {
   const heard = entries[passageIndexRef.current]?.audio;
   if (time >= passageSpan.endSec) {
    pauseAudio();
    return;
   }
   if (heard && time >= heard.endSec) {
    const next = passageIndexRef.current + 1;
    const nextClip = entries[next]?.audio;
    if (pauseAfterSentence && nextClip) {
     pauseAudio();
     element.currentTime = nextClip.startSec;
     setCurrentSec(nextClip.startSec);
    }
    if (nextClip) {
     passageIndexRef.current = next;
     onActiveIndexChange(next);
    }
    if (pauseAfterSentence) return;
   }
   const sentenceEndSec = entries[passageIndexRef.current]?.audio?.endSec ?? time;
   boundarySec = sentenceEndSec > time ? sentenceEndSec : passageSpan.endSec;
  }
  scheduleTick(playbackTickDelay(time, boundarySec, element.playbackRate));
 };
 useEffect(() => {
  tickHandlerRef.current = handleTick;
 });

 // Another player took the speakers: pause the recording only (TTS yields on its own).
 const yieldHandlerRef = useRef<() => void>(() => {});
 useEffect(() => {
  yieldHandlerRef.current = () => {
   clearLoopTimer();
   pauseAudio();
  };
 });
 const yieldFocus = useCallback(() => yieldHandlerRef.current(), []);
 useEffect(() => () => releaseAudioFocus(yieldFocus), [yieldFocus]);

 const startAudio = (element: HTMLAudioElement, fromSec: number) => {
  claimAudioFocus(yieldFocus);
  clearLoopTimer();
  ttsRunRef.current += 1;
  tts.stop();
  stopTicking();
  element.playbackRate = rate;
  element.currentTime = fromSec;
  setCurrentSec(fromSec);
  setIsAudioLoading(true);
  void element
   .play()
   .then(() => {
    setIsAudioLoading(false);
    setIsAudioPlaying(true);
    scheduleTick(0);
   })
   .catch(() => {
    setIsAudioLoading(false);
    setIsAudioPlaying(false);
   });
 };

 const resumeAudio = (element: HTMLAudioElement) => {
  startAudio(element, element.currentTime);
 };

 const speakEntry = (index: number) => {
  const entry = entries[index];
  if (!entry) return;
  pauseAudio();
  clearLoopTimer();
  const run = ttsRunRef.current + 1;
  ttsRunRef.current = run;
  tts.speakSequence([entry.zh], () => {
   if (ttsRunRef.current !== run) return;
   if (mode === LessonDictationMode.Sentence) {
    if (loop) loopTimerRef.current = setTimeout(() => speakEntry(index), LOOP_GAP_MS);
    return;
   }
   const next = index + 1;
   if (next >= entries.length) return;
   onActiveIndexChange(next);
   if (!pauseAfterSentence) speakEntry(next);
  });
 };

 function playClip(index: number) {
  const clip = entries[index]?.audio;
  if (!clip) {
   speakEntry(index);
   return;
  }
  clipIndexRef.current = index;
  startAudio(ensureAudio(clip.src), clip.startSec);
 }

 /** Plays the entry at `index` from its beginning (sentence) or from there on (passage). */
 const playEntry = (index: number) => {
  if (mode === LessonDictationMode.Sentence || !passageSpan) {
   if (mode === LessonDictationMode.Passage) speakEntry(index);
   else playClip(index);
   return;
  }
  const clip = entries[index]?.audio;
  passageIndexRef.current = index;
  startAudio(ensureAudio(passageSpan.src), clip ? clip.startSec : passageSpan.startSec);
 };

 const togglePlayback = () => {
  if (!usesRecording) {
   if (tts.isLoading) return;
   if (tts.isPaused) tts.resume();
   else if (tts.isSpeaking) tts.pause();
   else speakEntry(activeIndex);
   return;
  }
  const element = audioRef.current;
  if (isAudioPlaying) {
   clearLoopTimer();
   pauseAudio();
   return;
  }
  if (mode === LessonDictationMode.Sentence) {
   const clip = activeEntry?.audio;
   if (
    element &&
    clip &&
    clipIndexRef.current === activeIndex &&
    element.currentTime >= clip.startSec &&
    element.currentTime < clip.endSec - 0.05
   ) {
    resumeAudio(element);
    return;
   }
   playClip(activeIndex);
   return;
  }
  const clip = activeEntry?.audio;
  if (
   element &&
   passageSpan &&
   element.currentTime >= passageSpan.startSec &&
   element.currentTime < passageSpan.endSec - 0.05 &&
   (clip ? passageIndexRef.current === activeIndex : element.currentTime > passageSpan.startSec)
  ) {
   resumeAudio(element);
   return;
  }
  playEntry(activeIndex);
 };

 const seek = (deltaSec: number) => {
  const element = audioRef.current;
  if (!usesRecording || !element) return;
  const bounds = mode === LessonDictationMode.Sentence ? activeEntry?.audio : passageSpan;
  if (!bounds) return;
  const next = Math.min(
   bounds.endSec - 0.05,
   Math.max(bounds.startSec, element.currentTime + deltaSec),
  );
  element.currentTime = next;
  setCurrentSec(next);
  if (mode === LessonDictationMode.Passage && hasSentenceRecordings) {
   const index = passageEntryIndexAt(entries, next);
   passageIndexRef.current = index;
   if (index !== activeIndex) onActiveIndexChange(index);
  }
 };

 const seekBack = () =>
  seek(mode === LessonDictationMode.Sentence ? -SENTENCE_SEEK_SECONDS : -PASSAGE_SEEK_SECONDS);
 const seekForward = () =>
  seek(mode === LessonDictationMode.Sentence ? SENTENCE_SEEK_SECONDS : PASSAGE_SEEK_SECONDS);

 const changeRate = (next: number) => {
  setRate(next);
  if (audioRef.current) audioRef.current.playbackRate = next;
  tts.setRate(next);
 };

 /** Steps the rate up for a positive `direction`, down for a negative one. */
 const stepRate = (direction: number) => changeRate(stepPlaybackRate(rate, direction));

 const releaseAudio = useEffectEvent(() => {
  clearLoopTimer();
  stopTicking();
  audioRef.current?.pause();
  tts.stop();
 });

 useEffect(() => () => releaseAudio(), []);

 const clipStart = activeEntry?.audio?.startSec ?? 0;
 const clipEnd = activeEntry?.audio?.endSec ?? 0;
 const bounds =
  mode === LessonDictationMode.Passage && passageSpan
   ? { startSec: passageSpan.startSec, endSec: passageSpan.endSec }
   : { startSec: clipStart, endSec: clipEnd };
 const elapsedSec = usesRecording
  ? Math.min(bounds.endSec, Math.max(bounds.startSec, currentSec)) - bounds.startSec
  : 0;

 return {
  usesRecording,
  isPlaying: usesRecording ? isAudioPlaying : tts.isSpeaking && !tts.isPaused,
  isLoading: usesRecording ? isAudioLoading : tts.isLoading,
  elapsedSec,
  durationSec: usesRecording ? bounds.endSec - bounds.startSec : 0,
  currentSec,
  loop,
  toggleLoop: () => setLoop((current) => !current),
  pauseAfterSentence,
  togglePauseAfterSentence: () => setPauseAfterSentence((current) => !current),
  rate,
  changeRate,
  stepRate,
  togglePlayback,
  replay: () => playEntry(activeIndex),
  playEntry,
  seekBack,
  seekForward,
  stop,
 };
}

export type LessonDictationPlayback = ReturnType<typeof useLessonDictationPlayback>;
