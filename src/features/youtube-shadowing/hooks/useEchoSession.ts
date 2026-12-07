"use client";

import { useEffect, useState } from "react";

import type { EchoRating } from "../model/echo-practice";
import { summarizePracticeRatings } from "../model/practice-review";
import { findActiveSegmentIndex } from "../model/transcript-segments";
import type { TranscriptSegment } from "../model/youtube-transcript.schemas";
import { useEchoPractice } from "./useEchoPractice";
import { usePracticeSession } from "./usePracticeLedger";
import type { useSegmentPlayback } from "./useSegmentPlayback";
import type { YoutubePlayerController } from "./useYoutubePlayer";

/** Wires the echo loop to the saved ratings and the resume position of one video. */
export function useEchoSession({
 videoId,
 segments,
 isTimed,
 initialIndex,
 player,
 playback,
 saveProgressAt,
}: {
 videoId: string;
 segments: TranscriptSegment[];
 isTimed: boolean;
 initialIndex: number;
 player: YoutubePlayerController;
 playback: ReturnType<typeof useSegmentPlayback>;
 saveProgressAt: (sentenceIndex: number, positionMs: number) => boolean;
}) {
 const practice = usePracticeSession(videoId, segments.length);
 const [reviewQueue, setReviewQueue] = useState<number[]>([]);
 const [summaryOpen, setSummaryOpen] = useState(false);
 const summary = summarizePracticeRatings(practice.ratings, segments.length);

 // Rating a sentence also moves the saved position on, so the hub resumes at the next one.
 const handleEchoRate = (ratedIndex: number, rating: EchoRating) => {
  const wasRated = practice.ratings[String(ratedIndex)] !== undefined;
  practice.rate(ratedIndex, rating);

  const queuePosition = reviewQueue.indexOf(ratedIndex);
  const isReviewing = queuePosition >= 0;
  const nextIndex = isReviewing
   ? (reviewQueue[queuePosition + 1] ?? ratedIndex)
   : Math.min(ratedIndex + 1, segments.length - 1);
  saveProgressAt(nextIndex, segments[nextIndex]?.startMs ?? 0);

  const everySentenceRated = summary.ratedCount + (wasRated ? 0 : 1) === segments.length;
  const finished = isReviewing
   ? nextIndex === ratedIndex
   : everySentenceRated && (!summary.isComplete || ratedIndex === segments.length - 1);
  if (finished) {
   setReviewQueue([]);
   setSummaryOpen(true);
  }
  return nextIndex;
 };
 const echo = useEchoPractice({
  segments,
  isTimed,
  initialIndex,
  pauseVideo: player.pause,
  playVideo: player.play,
  playSegment: playback.playSegment,
  cancelAutoStop: playback.cancelAutoStop,
  onRate: handleEchoRate,
 });
 const goToSentence = echo.goTo;

 // When the learner lets the video run on its own, the sentence on screen keeps up with it.
 const followSentence = echo.follow;
 const subscribeTime = player.subscribeTime;
 const isFreePlayback = playback.isFreePlayback;
 useEffect(() => {
  if (!isTimed) return;
  return subscribeTime((currentMs) => {
   if (!isFreePlayback()) return;
   const playingIndex = findActiveSegmentIndex(segments, currentMs);
   if (playingIndex >= 0) followSentence(playingIndex);
  });
 }, [followSentence, isFreePlayback, isTimed, segments, subscribeTime]);

 return {
  practice,
  echo,
  summary,
  summaryOpen,
  /** Goes through only the given sentences again, then shows the summary once more. */
  startReview(sentenceIndexes: number[]) {
   const firstIndex = sentenceIndexes[0];
   if (firstIndex === undefined) return;
   setReviewQueue(sentenceIndexes);
   setSummaryOpen(false);
   goToSentence(firstIndex);
  },
  selectSentence(index: number) {
   setSummaryOpen(false);
   goToSentence(index);
  },
 };
}
