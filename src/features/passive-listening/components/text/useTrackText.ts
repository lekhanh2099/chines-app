import { queryOptions, useQuery, useQueryClient } from "@tanstack/react-query";
import { useSelector } from "@tanstack/react-store";
import { useEffect } from "react";

import { textbookLessonSchema } from "@/features/hanzihome/static-json/textbook-catalog";
import { fetchTextbookLesson } from "@/features/hanzihome/static-json/textbook-lesson-client";

import type { LineWord } from "../../model/line-pinyin";
import { listeningTrackKindSchema, type ListeningTrack } from "../../model/listening-track.schemas";
import { isTextTrack, textLines, type TrackLine } from "../../model/track-lines";
import { listeningPlayerStore, listeningStatusSchema } from "../../runtime/listening-player-store";
import { vocabRecording } from "../../runtime/vocab-recording";

/** Longer than this without a pause, and a scroll or a tap would have to wait. */
const BLOCKING_MS = 30;

async function loadLines(track: ListeningTrack, signal: AbortSignal): Promise<TrackLine[]> {
 if (track.kind === listeningTrackKindSchema.enum.vocab) {
  const { words } = await vocabRecording(track);
  return words.map(({ startSec, hanzi, pinyin, meaning }) => ({
   startSec,
   hanzi,
   pinyin,
   translation: meaning,
   startsParagraph: false,
  }));
 }
 const bookKey = textbookLessonSchema.shape.bookKey.parse(track.bookId);
 const lesson = await fetchTextbookLesson(bookKey, track.lessonNumber, signal);
 return textLines(lesson, track.src);
}

function trackLinesOptions(track: ListeningTrack) {
 return queryOptions({
  queryKey: ["listening", "lines", track.id],
  queryFn: ({ signal }) => loadLines(track, signal),
  staleTime: Infinity,
  // The service worker answers without a connection when it has seen the lesson before.
  networkMode: "always",
 });
}

/** What a track says, line by line; no lines for a recording without a text. */
export function useTrackLines(track: ListeningTrack) {
 return useQuery(trackLinesOptions(track));
}

/**
 * Loads the text of a track as soon as it plays: it is there when the learner opens it, and later
 * without a connection. A player that waits paused loads nothing.
 */
export function usePrefetchTrackLines(track: ListeningTrack | undefined) {
 const client = useQueryClient();
 const isPlaying = useSelector(
  listeningPlayerStore,
  ({ status }) => status === listeningStatusSchema.enum.playing,
 );
 useEffect(() => {
  if (track && isPlaying && isTextTrack(track)) void client.prefetchQuery(trackLinesOptions(track));
 }, [client, isPlaying, track]);
}

async function loadLineWords(lines: readonly TrackLine[], signal: AbortSignal) {
 const { lineWords } = await import("../../model/line-pinyin");
 const words: LineWord[][] = [];
 let pausedAt = performance.now();
 for (const { hanzi } of lines) {
  if (performance.now() - pausedAt > BLOCKING_MS) {
   await new Promise((resolve) => setTimeout(resolve));
   signal.throwIfAborted();
   pausedAt = performance.now();
  }
  words.push(lineWords(hanzi));
 }
 return words;
}

/** The words of every line with their pinyin. The dictionary is a large download, so on demand. */
export function useLineWords(trackId: string, lines: readonly TrackLine[], isWanted: boolean) {
 const { data } = useQuery({
  queryKey: ["listening", "line-words", trackId],
  queryFn: ({ signal }) => loadLineWords(lines, signal),
  enabled: isWanted,
  staleTime: Infinity,
  networkMode: "always",
 });
 return isWanted ? data : undefined;
}
