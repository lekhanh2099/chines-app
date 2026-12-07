"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { z } from "zod";

import { useShadowingRecorder } from "@/features/reading/hooks/useShadowingRecorder";

import {
 clampSentenceIndex,
 echoRecordingLimitSeconds,
 resolveEchoStep,
 type EchoRating,
} from "../model/echo-practice";
import { computeWaveformPeaks, measureSpeechSpan } from "../model/waveform-peaks";
import type { TranscriptSegment } from "../model/youtube-transcript.schemas";

const WAVEFORM_BAR_COUNT = 96;
const MS_PER_SECOND = 1000;

/** What the A/B comparison is playing right now. */
export const echoPlaybackSchema = z.enum(["idle", "model", "learner"]);
export type EchoPlayback = z.infer<typeof echoPlaybackSchema>;

export type EchoTake = {
 url: string;
 attemptNumber: number;
 /** Time from the first to the last spoken sound, without the silence around it. */
 speechSeconds: number;
 peaks: number[];
};

type EchoTakes = Readonly<Record<number, EchoTake>>;

async function analyzeTake(blob: Blob) {
 const context = new AudioContext();
 try {
  const buffer = await context.decodeAudioData(await blob.arrayBuffer());
  const samples = buffer.getChannelData(0);
  const span = measureSpeechSpan(samples, buffer.sampleRate);
  const spoken = samples.subarray(
   Math.floor(span.startSeconds * buffer.sampleRate),
   Math.ceil(span.endSeconds * buffer.sampleRate),
  );
  return {
   speechSeconds: span.durationSeconds,
   peaks: computeWaveformPeaks(spoken, WAVEFORM_BAR_COUNT),
  };
 } finally {
  void context.close();
 }
}

/**
 * Drives the listen, speak, compare, rate loop for one sentence at a time.
 * Takes live in memory only and are released when the workspace closes.
 */
export function useEchoPractice({
 segments,
 isTimed,
 initialIndex,
 pauseVideo,
 playVideo,
 playSegment,
 cancelAutoStop,
 onRate,
}: {
 segments: TranscriptSegment[];
 isTimed: boolean;
 /** Sentence to open on, for example where the learner stopped last time. */
 initialIndex: number;
 pauseVideo: () => void;
 playVideo: () => void;
 playSegment: (index: number, onAutoStop?: () => void) => void;
 cancelAutoStop: () => void;
 /** Records the rating and returns the sentence to move to; the same one means stay here. */
 onRate: (sentenceIndex: number, rating: EchoRating) => number;
}) {
 const recorder = useShadowingRecorder();
 const [requestedIndex, setRequestedIndex] = useState(initialIndex);
 const [heard, setHeard] = useState<ReadonlySet<number>>(new Set());
 const [compared, setCompared] = useState<ReadonlySet<number>>(new Set());
 const [takes, setTakes] = useState<EchoTakes>({});
 const [playback, setPlayback] = useState<EchoPlayback>(echoPlaybackSchema.enum.idle);
 const [loopEnabled, setLoopEnabled] = useState(false);

 const recordingIndexRef = useRef(0);
 const attemptCountRef = useRef(0);
 const stopTimerRef = useRef<number>(undefined);
 const urlsRef = useRef<Set<string>>(new Set());
 const loopEnabledRef = useRef(false);

 const currentIndex = clampSentenceIndex(requestedIndex, segments.length);
 const currentSegment = segments[currentIndex];
 const currentTake = takes[currentIndex];
 const modelSeconds =
  isTimed && currentSegment
   ? Math.max(0, currentSegment.endMs - currentSegment.startMs) / MS_PER_SECOND
   : 0;

 // Average of "my take minus the video's sentence" over this visit's takes; 0 without any.
 const timedTakes = isTimed
  ? Object.entries(takes).flatMap(([index, take]) => {
     const segment = segments[Number(index)];
     return segment ? [take.speechSeconds - (segment.endMs - segment.startMs) / MS_PER_SECOND] : [];
    })
  : [];
 const paceDeltaSeconds =
  timedTakes.length > 0
   ? timedTakes.reduce((total, delta) => total + delta, 0) / timedTakes.length
   : 0;

 const clearStopTimer = useCallback(() => {
  if (stopTimerRef.current === undefined) return;
  window.clearTimeout(stopTimerRef.current);
  stopTimerRef.current = undefined;
 }, []);

 const stopRecording = recorder.stop;
 const startRecording = recorder.start;
 const audioBlob = recorder.audioBlob;

 // The recorder reports a finished take as a new blob; decoding it is asynchronous.
 useEffect(() => {
  if (!audioBlob) return;
  const sentenceIndex = recordingIndexRef.current;
  let active = true;
  void analyzeTake(audioBlob)
   .catch(() => ({ speechSeconds: 0, peaks: [] }))
   .then((analysis) => {
    if (!active) return;
    const url = URL.createObjectURL(audioBlob);
    urlsRef.current.add(url);
    attemptCountRef.current += 1;
    const attemptNumber = attemptCountRef.current;
    setTakes((current) => {
     const previous = current[sentenceIndex];
     if (previous) {
      URL.revokeObjectURL(previous.url);
      urlsRef.current.delete(previous.url);
     }
     return { ...current, [sentenceIndex]: { url, attemptNumber, ...analysis } };
    });
    setCompared((current) => {
     if (!current.has(sentenceIndex)) return current;
     const next = new Set(current);
     next.delete(sentenceIndex);
     return next;
    });
   });
  return () => {
   active = false;
  };
 }, [audioBlob]);

 useEffect(() => {
  const urls = urlsRef.current;
  return () => {
   clearStopTimer();
   for (const url of urls) URL.revokeObjectURL(url);
   urls.clear();
  };
 }, [clearStopTimer]);

 const settle = useCallback(() => {
  clearStopTimer();
  stopRecording();
  cancelAutoStop();
  setPlayback(echoPlaybackSchema.enum.idle);
 }, [cancelAutoStop, clearStopTimer, stopRecording]);

 const goTo = useCallback(
  (index: number) => {
   if (segments.length === 0) return;
   settle();
   pauseVideo();
   setRequestedIndex(clampSentenceIndex(index, segments.length));
  },
  [pauseVideo, segments.length, settle],
 );

 /** Moves to the sentence the video has reached, without touching the video. */
 const follow = useCallback(
  (index: number) => {
   if (recorder.isRecording || recorder.isRequesting) return;
   setRequestedIndex(clampSentenceIndex(index, segments.length));
  },
  [recorder.isRecording, recorder.isRequesting, segments.length],
 );

 const listen = useCallback(() => {
  if (!currentSegment) return;
  clearStopTimer();
  stopRecording();
  setPlayback(echoPlaybackSchema.enum.idle);
  setHeard((current) => new Set(current).add(currentIndex));
  if (!isTimed) {
   playVideo();
   return;
  }
  const replayWhileLooping = () => {
   if (loopEnabledRef.current) playSegment(currentIndex, replayWhileLooping);
  };
  playSegment(currentIndex, replayWhileLooping);
 }, [clearStopTimer, currentIndex, currentSegment, isTimed, playSegment, playVideo, stopRecording]);

 const toggleRecording = useCallback(async () => {
  if (!currentSegment) return;
  if (recorder.isRecording) {
   clearStopTimer();
   stopRecording();
   return;
  }
  if (recorder.isRequesting) return;
  cancelAutoStop();
  pauseVideo();
  setPlayback(echoPlaybackSchema.enum.idle);
  recordingIndexRef.current = currentIndex;
  const started = await startRecording();
  if (!started) return;
  clearStopTimer();
  stopTimerRef.current = window.setTimeout(
   stopRecording,
   echoRecordingLimitSeconds(modelSeconds) * MS_PER_SECOND,
  );
 }, [
  cancelAutoStop,
  clearStopTimer,
  currentIndex,
  currentSegment,
  modelSeconds,
  pauseVideo,
  recorder.isRecording,
  recorder.isRequesting,
  startRecording,
  stopRecording,
 ]);

 const playTake = useCallback(() => {
  if (!currentTake || recorder.isRecording) return;
  cancelAutoStop();
  pauseVideo();
  setPlayback(echoPlaybackSchema.enum.learner);
 }, [cancelAutoStop, currentTake, pauseVideo, recorder.isRecording]);

 /** Plays the video's sentence, then the learner's take straight after it. */
 const compare = useCallback(() => {
  if (!currentTake || recorder.isRecording) return;
  setHeard((current) => new Set(current).add(currentIndex));
  if (!isTimed) {
   playTake();
   return;
  }
  setPlayback(echoPlaybackSchema.enum.model);
  playSegment(currentIndex, () => setPlayback(echoPlaybackSchema.enum.learner));
 }, [currentIndex, currentTake, isTimed, playSegment, playTake, recorder.isRecording]);

 const finishTakePlayback = useCallback(() => {
  setPlayback(echoPlaybackSchema.enum.idle);
  setCompared((current) => new Set(current).add(currentIndex));
 }, [currentIndex]);

 const stopPlayback = useCallback(() => {
  cancelAutoStop();
  pauseVideo();
  setPlayback(echoPlaybackSchema.enum.idle);
 }, [cancelAutoStop, pauseVideo]);

 const toggleLoop = useCallback(() => {
  setLoopEnabled((current) => {
   loopEnabledRef.current = !current;
   return !current;
  });
 }, []);

 const rate = useCallback(
  (rating: EchoRating) => {
   if (!currentSegment) return;
   const nextIndex = onRate(currentIndex, rating);
   if (nextIndex === currentIndex) settle();
   else goTo(nextIndex);
  },
  [currentIndex, currentSegment, goTo, onRate, settle],
 );

 const reset = useCallback(() => {
  settle();
  for (const url of urlsRef.current) URL.revokeObjectURL(url);
  urlsRef.current.clear();
  setRequestedIndex(0);
  setHeard(new Set());
  setCompared(new Set());
  setTakes({});
 }, [settle]);

 return {
  currentIndex,
  currentSegment,
  currentTake,
  modelSeconds,
  paceDeltaSeconds,
  step: resolveEchoStep({
   heardModel: heard.has(currentIndex),
   hasRecording: currentTake !== undefined,
   comparedRecording: compared.has(currentIndex),
  }),
  playback,
  loopEnabled,
  isRecording: recorder.isRecording,
  isRequestingMic: recorder.isRequesting,
  recordingSeconds: recorder.durationSeconds,
  recorderError: recorder.error,
  goTo,
  follow,
  settle,
  next: () => goTo(currentIndex + 1),
  previous: () => goTo(currentIndex - 1),
  listen,
  toggleRecording,
  playTake,
  compare,
  finishTakePlayback,
  stopPlayback,
  toggleLoop,
  rate,
  reset,
 };
}
