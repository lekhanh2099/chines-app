import { z } from "zod";

import type { EchoRating } from "./echo-practice";
import type { TranscriptSegment } from "./youtube-transcript.schemas";

const MS_PER_MINUTE = 60_000;
const DAYS_PER_WEEK = 7;
const hanPattern = /\p{Script=Han}/gu;

/** Self-ratings of one video, grouped so the learner can go back to the weak sentences. */
export function summarizePracticeRatings(
 ratings: Readonly<Record<string, EchoRating>>,
 sentenceCount: number,
) {
 const indexesByRating: Record<EchoRating, number[]> = { again: [], ok: [], good: [] };
 for (let index = 0; index < sentenceCount; index += 1) {
  const rating = ratings[String(index)];
  if (rating) indexesByRating[rating].push(index);
 }
 const ratedCount =
  indexesByRating.again.length + indexesByRating.ok.length + indexesByRating.good.length;
 return {
  indexesByRating,
  ratedCount,
  isComplete: sentenceCount > 0 && ratedCount === sentenceCount,
 };
}

/** Chinese characters per minute of speech, counting only time inside sentences; 0 when unknown. */
export function measureSpeakingRate(segments: readonly TranscriptSegment[]) {
 let characters = 0;
 let spokenMs = 0;
 for (const segment of segments) {
  if (segment.endMs <= segment.startMs) continue;
  characters += segment.text.match(hanPattern)?.length ?? 0;
  spokenMs += segment.endMs - segment.startMs;
 }
 return spokenMs > 0 ? Math.round((characters * MS_PER_MINUTE) / spokenMs) : 0;
}

/** How many sentences one speak-along stretch covers; `all` runs to the end of the video. */
export const chaseLengthSchema = z.enum(["3", "5", "8", "all"]);
export type ChaseLength = z.infer<typeof chaseLengthSchema>;
export const DEFAULT_CHASE_LENGTH = chaseLengthSchema.enum["5"];

const CHASE_SENTENCE_COUNT: Record<ChaseLength, number> = {
 "3": 3,
 "5": 5,
 "8": 8,
 all: Number.POSITIVE_INFINITY,
};

/** A stretch of the video practised in one go. */
export type PracticeRange = {
 startMs: number;
 endMs: number;
 /** First and last sentence of the stretch; -1 when it was marked by hand on the timeline. */
 firstIndex: number;
 lastIndex: number;
};

/** The stretch that starts at a sentence and runs for the chosen number of sentences. */
export function resolveChaseRange(
 segments: readonly TranscriptSegment[],
 startIndex: number,
 length: ChaseLength,
): PracticeRange | undefined {
 const firstIndex = Math.min(Math.max(0, startIndex), segments.length - 1);
 const lastIndex = Math.min(segments.length - 1, firstIndex + CHASE_SENTENCE_COUNT[length] - 1);
 const first = segments[firstIndex];
 const last = segments[lastIndex];
 if (!first || !last || last.endMs <= first.startMs) return undefined;
 return { startMs: first.startMs, endMs: last.endMs, firstIndex, lastIndex };
}

/** A stretch between two marks the learner set while watching; needs both, in order. */
export function resolveMarkedRange(startMs: number, endMs: number): PracticeRange | undefined {
 if (startMs < 0 || endMs <= startMs) return undefined;
 return { startMs, endMs, firstIndex: -1, lastIndex: -1 };
}

function dateKey(date: Date) {
 const month = String(date.getMonth() + 1).padStart(2, "0");
 const day = String(date.getDate()).padStart(2, "0");
 return `${date.getFullYear()}-${month}-${day}`;
}

/** Monday to Sunday of the week that holds `today`, each marked when the learner practised. */
export function resolvePracticeWeek(practiceDates: readonly string[], today: Date) {
 const mondayOffset = (today.getDay() + DAYS_PER_WEEK - 1) % DAYS_PER_WEEK;
 const todayKey = dateKey(today);
 return Array.from({ length: DAYS_PER_WEEK }, (_unused, offset) => {
  const date = new Date(
   today.getFullYear(),
   today.getMonth(),
   today.getDate() - mondayOffset + offset,
  );
  const key = dateKey(date);
  return { date, dateKey: key, practised: practiceDates.includes(key), isToday: key === todayKey };
 });
}
