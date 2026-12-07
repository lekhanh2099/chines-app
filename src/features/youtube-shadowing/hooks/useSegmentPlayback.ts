"use client";

import { useCallback, useEffect, useRef, useState } from "react";

import { findActiveSegmentIndex } from "../model/transcript-segments";
import type { TranscriptSegment } from "../model/youtube-transcript.schemas";

export type SegmentPlaybackTimeSource = {
 isPlaying: boolean;
 subscribeTime: (listener: (ms: number) => void) => () => void;
 play: () => void;
 pause: () => void;
 seekTo: (ms: number) => void;
};

export type SegmentTimeTickResult = {
 nextActiveIndex: number;
 loopSeekMs: number;
 shouldStopAtEnd: boolean;
};

export function evaluateSegmentTimeTick({
 segments,
 isTimed,
 isPlaying,
 currentMs,
 loopEnabled,
 loopIndex,
 stopAtMs,
}: {
 segments: TranscriptSegment[];
 isTimed: boolean;
 isPlaying: boolean;
 currentMs: number;
 loopEnabled: boolean;
 loopIndex: number;
 stopAtMs: number;
}): SegmentTimeTickResult {
 if (!isTimed || segments.length === 0) {
  // A stretch marked by hand on the timeline stops on time even without a timed script.
  const shouldStopAtEnd = stopAtMs >= 0 && isPlaying && currentMs >= stopAtMs;
  return { nextActiveIndex: -1, loopSeekMs: -1, shouldStopAtEnd };
 }

 const nextActiveIndex = findActiveSegmentIndex(segments, currentMs);

 if (stopAtMs >= 0 && isPlaying && currentMs >= stopAtMs) {
  return { nextActiveIndex, loopSeekMs: -1, shouldStopAtEnd: true };
 }

 if (loopEnabled && isPlaying && loopIndex >= 0) {
  const targetSegment = segments[loopIndex];
  if (
   targetSegment &&
   targetSegment.endMs > targetSegment.startMs &&
   currentMs >= targetSegment.endMs
  ) {
   return {
    nextActiveIndex: loopIndex,
    loopSeekMs: targetSegment.startMs,
    shouldStopAtEnd: false,
   };
  }
 }

 return { nextActiveIndex, loopSeekMs: -1, shouldStopAtEnd: false };
}

export function useSegmentPlayback({
 player,
 segments,
 isTimed,
}: {
 player: SegmentPlaybackTimeSource;
 segments: TranscriptSegment[];
 isTimed: boolean;
}) {
 const [timedActiveIndex, setTimedActiveIndex] = useState(-1);
 const [manualActiveIndex, setManualActiveIndex] = useState(0);
 const [loopEnabled, setLoopEnabled] = useState(false);
 const [loopIndex, setLoopIndex] = useState(-1);

 const segmentsRef = useRef(segments);
 const isTimedRef = useRef(isTimed);
 const isPlayingRef = useRef(player.isPlaying);
 const loopEnabledRef = useRef(loopEnabled);
 const loopIndexRef = useRef(loopIndex);
 const timedActiveIndexRef = useRef(timedActiveIndex);
 const stopAtMsRef = useRef(-1);
 const stopGuardUntilRef = useRef(0);
 const freePlaybackRef = useRef(false);
 const onAutoStopRef = useRef<() => void>(undefined);

 useEffect(() => {
  segmentsRef.current = segments;
 }, [segments]);

 useEffect(() => {
  isTimedRef.current = isTimed;
 }, [isTimed]);

 useEffect(() => {
  isPlayingRef.current = player.isPlaying;
  // Playing with no stop point means the learner pressed play on the video itself.
  freePlaybackRef.current = player.isPlaying && stopAtMsRef.current < 0;
 }, [player.isPlaying]);

 useEffect(() => {
  loopEnabledRef.current = loopEnabled;
 }, [loopEnabled]);

 useEffect(() => {
  loopIndexRef.current = loopIndex;
 }, [loopIndex]);

 useEffect(() => {
  timedActiveIndexRef.current = timedActiveIndex;
 }, [timedActiveIndex]);

 const subscribeTime = player.subscribeTime;
 const seekTo = player.seekTo;
 const pause = player.pause;
 const play = player.play;

 useEffect(() => {
  return subscribeTime((currentMs) => {
   const outcome = evaluateSegmentTimeTick({
    segments: segmentsRef.current,
    isTimed: isTimedRef.current,
    isPlaying: isPlayingRef.current,
    currentMs,
    loopEnabled: loopEnabledRef.current,
    loopIndex: loopIndexRef.current,
    stopAtMs: stopAtMsRef.current,
   });

   if (outcome.shouldStopAtEnd) {
    if (Date.now() < stopGuardUntilRef.current) return;
    const onAutoStop = onAutoStopRef.current;
    stopAtMsRef.current = -1;
    stopGuardUntilRef.current = 0;
    onAutoStopRef.current = undefined;
    pause();
    onAutoStop?.();
    return;
   }

   if (outcome.loopSeekMs >= 0) {
    seekTo(outcome.loopSeekMs);
    return;
   }

   if (outcome.nextActiveIndex !== timedActiveIndexRef.current) {
    timedActiveIndexRef.current = outcome.nextActiveIndex;
    setTimedActiveIndex(outcome.nextActiveIndex);
   }
  });
 }, [pause, seekTo, subscribeTime]);

 const activeIndex = isTimed
  ? timedActiveIndex
  : segments.length > 0
    ? Math.min(manualActiveIndex, segments.length - 1)
    : -1;

 const disableLoop = useCallback(() => {
  stopAtMsRef.current = -1;
  onAutoStopRef.current = undefined;
  loopEnabledRef.current = false;
  loopIndexRef.current = -1;
  setLoopEnabled(false);
  setLoopIndex(-1);
 }, []);

 const toggleLoop = useCallback(() => {
  const currentSegments = segmentsRef.current;
  if (!isTimedRef.current || currentSegments.length === 0) return;
  stopAtMsRef.current = -1;
  onAutoStopRef.current = undefined;
  setLoopEnabled((current) => {
   const next = !current;
   loopEnabledRef.current = next;
   if (next) {
    const resolvedIndex = timedActiveIndexRef.current >= 0 ? timedActiveIndexRef.current : 0;
    loopIndexRef.current = resolvedIndex;
    setLoopIndex(resolvedIndex);
   }
   return next;
  });
 }, []);

 const selectSegment = useCallback(
  (index: number) => {
   const segment = segmentsRef.current[index];
   if (!segment) return;
   stopAtMsRef.current = -1;
   onAutoStopRef.current = undefined;
   if (isTimedRef.current) {
    if (loopEnabledRef.current) {
     loopIndexRef.current = index;
     setLoopIndex(index);
    }
    seekTo(segment.startMs);
   } else {
    setManualActiveIndex(index);
   }
  },
  [seekTo],
 );

 const replayActive = useCallback(() => {
  const currentSegments = segmentsRef.current;
  if (!isTimedRef.current || currentSegments.length === 0) return;
  stopAtMsRef.current = -1;
  onAutoStopRef.current = undefined;
  const targetIndex = timedActiveIndexRef.current >= 0 ? timedActiveIndexRef.current : 0;
  const segment = currentSegments[targetIndex];
  if (!segment) return;
  seekTo(segment.startMs);
  play();
 }, [play, seekTo]);

 /** Plays one sentence and pauses at its end; `onAutoStop` runs only if that pause happens. */
 const playSegment = useCallback(
  (index: number, onAutoStop?: () => void) => {
   const segment = segmentsRef.current[index];
   if (!isTimedRef.current || !segment) return;
   loopEnabledRef.current = false;
   loopIndexRef.current = -1;
   setLoopEnabled(false);
   setLoopIndex(-1);
   stopAtMsRef.current = segment.endMs > segment.startMs ? segment.endMs : -1;
   freePlaybackRef.current = false;
   onAutoStopRef.current = stopAtMsRef.current >= 0 ? onAutoStop : undefined;
   const durationMs = Math.max(0, segment.endMs - segment.startMs);
   stopGuardUntilRef.current = Date.now() + Math.min(350, Math.max(0, durationMs - 150));
   seekTo(segment.startMs);
   play();
  },
  [play, seekTo],
 );

 /** Plays a stretch of the video and pauses at its end, with or without a timed script. */
 const playRange = useCallback(
  (startMs: number, endMs: number, onAutoStop?: () => void) => {
   if (endMs <= startMs) return;
   loopEnabledRef.current = false;
   loopIndexRef.current = -1;
   setLoopEnabled(false);
   setLoopIndex(-1);
   stopAtMsRef.current = endMs;
   freePlaybackRef.current = false;
   onAutoStopRef.current = onAutoStop;
   stopGuardUntilRef.current = Date.now() + Math.min(350, Math.max(0, endMs - startMs - 150));
   seekTo(startMs);
   play();
  },
  [play, seekTo],
 );

 const cancelAutoStop = useCallback(() => {
  stopAtMsRef.current = -1;
  onAutoStopRef.current = undefined;
 }, []);

 /** True while the video runs on its own, not as a sentence or stretch that stops by itself. */
 const isFreePlayback = useCallback(() => freePlaybackRef.current, []);

 const stepManual = useCallback((delta: number) => {
  const count = segmentsRef.current.length;
  if (count === 0) return;
  setManualActiveIndex((current) => Math.max(0, Math.min(count - 1, current + delta)));
 }, []);

 const resetManualAndLoop = useCallback(() => {
  stopAtMsRef.current = -1;
  onAutoStopRef.current = undefined;
  loopEnabledRef.current = false;
  loopIndexRef.current = -1;
  timedActiveIndexRef.current = -1;
  setTimedActiveIndex(-1);
  setManualActiveIndex(0);
  setLoopEnabled(false);
  setLoopIndex(-1);
 }, []);

 return {
  activeIndex,
  loopEnabled,
  loopIndex,
  toggleLoop,
  disableLoop,
  selectSegment,
  replayActive,
  playSegment,
  playRange,
  cancelAutoStop,
  isFreePlayback,
  stepManual,
  resetManualAndLoop,
 };
}
