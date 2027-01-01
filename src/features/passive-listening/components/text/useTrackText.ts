import { queryOptions, useQuery, useQueryClient } from "@tanstack/react-query";
import { useSelector } from "@tanstack/react-store";
import { useCallback, useEffect } from "react";

import { useReadingEdits, useWordEdits } from "@/features/hanzihome/hooks/useLearningState";
import { textbookLessonSchema } from "@/features/hanzihome/static-json/textbook-catalog";
import { fetchTextbookLesson } from "@/features/hanzihome/static-json/textbook-lesson-client";
import {
 createLearnedReadings,
 type LearnedReadings,
} from "@/features/hanzihome/pronunciation/learned-readings";
import { editPlacedWord } from "@/features/hanzihome/vocabulary-index/learner-words";

import type { LineWord } from "../../model/line-pinyin";
import { listeningTrackKindSchema, type ListeningTrack } from "../../model/listening-track.schemas";
import { isTextTrack, linesForTrack, textLines, type TrackLine } from "../../model/track-lines";
import { listeningPlayerStore, listeningStatusSchema } from "../../runtime/listening-player-store";
import { vocabRecording, type SpokenWord } from "../../runtime/vocab-recording";

/** Longer than this without a pause, and a scroll or a tap would have to wait. */
const BLOCKING_MS = 30;

/** A track reads either words or the lines of a text. */
type SpokenText = { words: readonly SpokenWord[]; lines: readonly TrackLine[] };

async function loadText(track: ListeningTrack, signal: AbortSignal): Promise<SpokenText> {
 if (track.kind === listeningTrackKindSchema.enum.vocab) {
  const { words } = await vocabRecording(track);
  return { words, lines: [] };
 }
 const bookKey = textbookLessonSchema.shape.bookKey.parse(track.bookId);
 const lesson = await fetchTextbookLesson(bookKey, track.lessonNumber, signal);
 return { words: [], lines: textLines(lesson, track.src) };
}

function wordLine({ startSec, hanzi, pinyin, meaning }: SpokenWord): TrackLine {
 return { startSec, hanzi, pinyin, translation: meaning, startsParagraph: false };
}

function trackTextOptions(track: ListeningTrack) {
 return queryOptions({
  queryKey: ["listening", "text", track.startSec === undefined ? track.id : track.src],
  queryFn: ({ signal }) => loadText(track, signal),
  staleTime: Infinity,
  // The service worker answers without a connection when it has seen the lesson before.
  networkMode: "always",
 });
}

/** What a track says, line by line; no lines for a recording without a text. */
export function useTrackLines(track: ListeningTrack) {
 const edits = useWordEdits();
 const select = useCallback(
  ({ words, lines }: SpokenText) => [
   ...linesForTrack(lines, track),
   ...words.map((word) => wordLine(editPlacedWord(word, edits))),
  ],
  [edits, track],
 );
 return useQuery({ ...trackTextOptions(track), select });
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
  if (track && isPlaying && isTextTrack(track)) void client.prefetchQuery(trackTextOptions(track));
 }, [client, isPlaying, track]);
}

async function loadLineWords(
 lines: readonly TrackLine[],
 learnedReadings: LearnedReadings,
 signal: AbortSignal,
) {
 const { lineWords } = await import("../../model/line-pinyin");
 const words: LineWord[][] = [];
 let pausedAt = performance.now();
 for (const { hanzi } of lines) {
  if (performance.now() - pausedAt > BLOCKING_MS) {
   await new Promise((resolve) => setTimeout(resolve));
   signal.throwIfAborted();
   pausedAt = performance.now();
  }
  words.push(lineWords(hanzi, learnedReadings));
 }
 return words;
}

/** The words of every line with their pinyin. The dictionary is a large download, so on demand. */
export function useLineWords(trackId: string, lines: readonly TrackLine[], isWanted: boolean) {
 const edits = useReadingEdits();
 const { data } = useQuery({
  queryKey: ["listening", "line-words", trackId, edits],
  queryFn: ({ signal }) => loadLineWords(lines, createLearnedReadings(edits), signal),
  enabled: isWanted,
  staleTime: Infinity,
  networkMode: "always",
 });
 return isWanted ? data : undefined;
}
