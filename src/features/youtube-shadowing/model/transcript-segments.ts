import type { TimedTextJson3, TranscriptSegment } from "./youtube-transcript.schemas";

export const MAX_TRANSCRIPT_SEGMENTS = 2000;
const SHORT_SEGMENT_DURATION_MS = 1200;
const SHORT_SEGMENT_TEXT_LENGTH = 4;
const MAX_MERGE_GAP_MS = 400;
const MAX_MERGED_TEXT_LENGTH = 40;
const TRAILING_PUNCTUATION_PATTERN = /[，。！？、；：,.!?;:…—–\-）》」』】"'\s]$/u;

function joinSegmentTexts(first: string, second: string): string {
 const connector = TRAILING_PUNCTUATION_PATTERN.test(first) ? "" : "，";
 return `${first}${connector}${second}`;
}

export function mergeShortSegments(segments: TranscriptSegment[]): TranscriptSegment[] {
 if (segments.length <= 1) return segments.slice(0, MAX_TRANSCRIPT_SEGMENTS);

 const merged: TranscriptSegment[] = [];
 let current = segments[0];

 for (let index = 1; index < segments.length; index += 1) {
  const next = segments[index];
  if (!current || !next) continue;

  const currentDurationMs = current.endMs - current.startMs;
  const isShort =
   currentDurationMs < SHORT_SEGMENT_DURATION_MS || current.text.length < SHORT_SEGMENT_TEXT_LENGTH;
  const gapMs = next.startMs - current.endMs;
  const combinedText = joinSegmentTexts(current.text, next.text);

  if (isShort && gapMs <= MAX_MERGE_GAP_MS && combinedText.length <= MAX_MERGED_TEXT_LENGTH) {
   const nextTextIndex = combinedText.length - next.text.length;
   const wordTimings = [
    ...(current.wordTimings ?? []),
    ...(next.wordTimings ?? []).map((word) => ({
     ...word,
     startIndex: word.startIndex + nextTextIndex,
     endIndex: word.endIndex + nextTextIndex,
    })),
   ];
   current = {
    startMs: current.startMs,
    endMs: Math.max(current.endMs, next.endMs),
    text: combinedText,
    ...(wordTimings.length > 0 && { wordTimings }),
   };
   continue;
  }

  merged.push(current);
  current = next;
 }

 if (current) {
  merged.push(current);
 }

 return merged.slice(0, MAX_TRANSCRIPT_SEGMENTS);
}

export function normalizeTimedTextSegments(
 events: TimedTextJson3["events"],
 lengthSeconds: number,
): TranscriptSegment[] {
 const cleaned: Array<{
  startMs: number;
  durationMs: number;
  text: string;
  segs: TimedTextJson3["events"][number]["segs"];
 }> = [];

 for (const event of events) {
  const text = event.segs
   .map((seg) => seg.utf8)
   .join("")
   .replace(/[\r\n]+/g, " ")
   .trim();

  if (!text) continue;

  cleaned.push({
   startMs: Math.max(0, Math.round(event.tStartMs)),
   durationMs: Math.max(0, Math.round(event.dDurationMs)),
   text,
   segs: event.segs,
  });
 }

 cleaned.sort((left, right) => left.startMs - right.startMs);

 const videoEndMs = Math.max(0, Math.round(lengthSeconds * 1000));
 const timed: TranscriptSegment[] = cleaned.map((item, index) => {
  const computedEndMs = item.startMs + item.durationMs;
  const nextItem = cleaned[index + 1];
  const fallbackEndMs = nextItem ? nextItem.startMs : videoEndMs;
  const segment = {
   startMs: item.startMs,
   endMs: computedEndMs > item.startMs ? computedEndMs : Math.max(item.startMs, fallbackEndMs),
   text: item.text,
  };
  if (!item.segs.some((part) => part.tOffsetMs !== undefined)) return segment;

  const parts = item.segs.map((part) => ({ ...part, utf8: part.utf8.replace(/[\r\n]+/g, " ") }));
  const joined = parts.map((part) => part.utf8).join("");
  if (joined.trim() !== item.text) return segment;

  let textIndex = joined.trimStart().length - joined.length;
  const cueEndMs = videoEndMs > 0 ? Math.min(segment.endMs, videoEndMs) : segment.endMs;
  const wordTimings: NonNullable<TranscriptSegment["wordTimings"]> = [];
  for (const part of parts) {
   const startIndex = textIndex + part.utf8.length - part.utf8.trimStart().length;
   const endIndex = textIndex + part.utf8.trimEnd().length;
   textIndex += part.utf8.length;
   if (!/[\p{L}\p{N}]/u.test(part.utf8)) continue;

   const previous = wordTimings.at(-1);
   // JSON3 can omit the first part's zero offset. Later spoken parts need their own offset.
   const offsetMs = part.tOffsetMs ?? (previous ? -1 : 0);
   const startMs = item.startMs + offsetMs;
   if (!Number.isInteger(offsetMs) || offsetMs < 0 || startMs >= cueEndMs) return segment;
   if (previous) {
    if (startMs <= previous.startMs) return segment;
    previous.endMs = startMs;
   }
   wordTimings.push({ startMs, endMs: cueEndMs, startIndex, endIndex });
  }
  return wordTimings.length > 1 ? { ...segment, wordTimings } : segment;
 });

 return mergeShortSegments(timed).slice(0, MAX_TRANSCRIPT_SEGMENTS);
}

/**
 * Normalizes Gemini-generated timed segments into strictly ordered, non-overlapping cues.
 * Slight overlaps or out-of-order timestamps from LLM output are repaired instead of discarding
 * the whole transcript.
 */
export function normalizeGeminiTranscriptSegments(
 rawSegments: readonly TranscriptSegment[],
 maxEndMs: number,
): TranscriptSegment[] {
 const bounded: TranscriptSegment[] = [];
 for (const segment of rawSegments) {
  const text = segment.text.replace(/[\r\n]+/g, " ").trim();
  if (!text) continue;
  const startMs = Math.max(0, Math.round(segment.startMs));
  const endMs = Math.min(maxEndMs, Math.round(segment.endMs));
  if (!Number.isFinite(startMs) || !Number.isFinite(endMs)) continue;
  if (startMs >= maxEndMs || endMs <= startMs) continue;
  bounded.push({ startMs, endMs, text });
 }

 bounded.sort((left, right) => left.startMs - right.startMs || left.endMs - right.endMs);

 const normalized: TranscriptSegment[] = [];
 for (const segment of bounded) {
  const previous = normalized.at(-1);
  if (!previous) {
   normalized.push(segment);
   continue;
  }

  let startMs = segment.startMs;
  if (startMs < previous.endMs) {
   if (startMs > previous.startMs) {
    previous.endMs = startMs;
   } else {
    startMs = previous.endMs;
   }
  }

  if (segment.endMs <= startMs) continue;
  normalized.push({ startMs, endMs: segment.endMs, text: segment.text });
  if (normalized.length >= MAX_TRANSCRIPT_SEGMENTS) break;
 }

 return normalized;
}

export function findActiveSegmentIndex(segments: TranscriptSegment[], currentMs: number): number {
 if (segments.length === 0) return -1;

 const first = segments[0];
 if (!first || currentMs < first.startMs) return -1;

 let low = 0;
 let high = segments.length - 1;
 let result = 0;

 while (low <= high) {
  const mid = Math.floor((low + high) / 2);
  const candidate = segments[mid];
  if (!candidate) break;

  if (candidate.startMs <= currentMs) {
   result = mid;
   low = mid + 1;
  } else {
   high = mid - 1;
  }
 }

 return result;
}
