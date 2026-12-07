"use client";

import { useRef, useState } from "react";

import type { EchoRating } from "../model/echo-practice";
import {
 DEFAULT_CHASE_LENGTH,
 resolveChaseRange,
 resolveMarkedRange,
 type ChaseLength,
 type PracticeRange,
} from "../model/practice-review";
import type { TranscriptSegment } from "../model/youtube-transcript.schemas";

const NO_MARKS = { startMs: -1, endMs: -1 };

/**
 * Speak-along over a stretch of the video. With timed sentences the stretch starts at the
 * active sentence and covers a chosen number of them; without, the learner marks its start
 * and end on the timeline. The mic records the whole stretch and the video stops at its end.
 */
export function useChasePractice({
 segments,
 isTimed,
 activeIndex,
 isShadowing,
 getCurrentMs,
 playRange,
 cancelAutoStop,
 pauseVideo,
 selectSegment,
 startShadowing,
 stopShadowing,
 rateSentence,
 saveProgressAt,
}: {
 segments: TranscriptSegment[];
 isTimed: boolean;
 activeIndex: number;
 isShadowing: boolean;
 getCurrentMs: () => number;
 playRange: (startMs: number, endMs: number, onAutoStop?: () => void) => void;
 cancelAutoStop: () => void;
 pauseVideo: () => void;
 selectSegment: (index: number) => void;
 startShadowing: (startPlayback?: () => void) => Promise<void>;
 stopShadowing: () => void;
 rateSentence: (sentenceIndex: number, rating: EchoRating) => boolean;
 saveProgressAt: (sentenceIndex: number, positionMs: number) => boolean;
}) {
 const [length, setLength] = useState<ChaseLength>(DEFAULT_CHASE_LENGTH);
 const [marks, setMarks] = useState(NO_MARKS);
 const [recordedRange, setRecordedRange] = useState<PracticeRange>();
 const [isLooping, setIsLooping] = useState(false);
 const loopingRef = useRef(false);

 const hasTimedScript = isTimed && segments.length > 0;
 const plannedRange = hasTimedScript
  ? resolveChaseRange(segments, activeIndex, length)
  : resolveMarkedRange(marks.startMs, marks.endMs);
 const awaitingRating =
  recordedRange !== undefined && recordedRange.firstIndex >= 0 && !isShadowing;

 const stopLoop = () => {
  if (!loopingRef.current) return;
  loopingRef.current = false;
  setIsLooping(false);
  cancelAutoStop();
  pauseVideo();
 };

 return {
  hasTimedScript,
  length,
  setLength,
  marks,
  /** The stretch on screen: the recorded one until it is rated, otherwise the next one. */
  range: isShadowing || awaitingRating ? recordedRange : plannedRange,
  awaitingRating,
  isLooping,
  stopLoop,
  start() {
   stopLoop();
   const range = plannedRange;
   setRecordedRange(range);
   void startShadowing(
    range ? () => playRange(range.startMs, range.endMs, stopShadowing) : undefined,
   );
  },
  toggleLoop() {
   if (loopingRef.current) {
    stopLoop();
    return;
   }
   const range = plannedRange;
   if (!range) return;
   loopingRef.current = true;
   setIsLooping(true);
   const replay = () => {
    if (loopingRef.current) playRange(range.startMs, range.endMs, replay);
   };
   replay();
  },
  markStart() {
   stopLoop();
   setMarks((current) => ({ ...current, startMs: Math.round(getCurrentMs()) }));
  },
  markEnd() {
   stopLoop();
   setMarks((current) => ({ ...current, endMs: Math.round(getCurrentMs()) }));
  },
  clearMarks() {
   stopLoop();
   setMarks(NO_MARKS);
  },
  rate(rating: EchoRating) {
   if (!recordedRange || recordedRange.firstIndex < 0) return;
   // One rating for the stretch counts for each of its sentences.
   for (let index = recordedRange.firstIndex; index <= recordedRange.lastIndex; index += 1) {
    rateSentence(index, rating);
   }
   setRecordedRange(undefined);
   const nextIndex = Math.min(recordedRange.lastIndex + 1, segments.length - 1);
   saveProgressAt(nextIndex, segments[nextIndex]?.startMs ?? 0);
   if (nextIndex > recordedRange.lastIndex) selectSegment(nextIndex);
  },
 };
}
