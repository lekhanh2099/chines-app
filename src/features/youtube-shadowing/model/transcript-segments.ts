import type { TimedTextJson3, TranscriptSegment } from "./youtube-transcript.schemas";

export const MAX_TRANSCRIPT_SEGMENTS = 2000;
// A sentence to repeat after the video: about one breath. Short cues are joined up to this
// size and longer cues are cut down to it.
const SENTENCE_TARGET_CHARACTERS = 28;
const SENTENCE_TARGET_MS = 10_000;
/** A pause at least this long ends a sentence, even without punctuation. */
const MAX_MERGE_GAP_MS = 400;
const TRAILING_PUNCTUATION_PATTERN = /[，。！？、；：,.!?;:…—–\-）》」』】"'\s]$/u;
const SENTENCE_END_MARK_PATTERN = /[。！？!?…][”’」』）》】"']*\s*$/u;
const SPOKEN_CHARACTER_PATTERN = /[\p{L}\p{N}]/gu;

function countSpokenCharacters(text: string) {
 return text.match(SPOKEN_CHARACTER_PATTERN)?.length ?? 0;
}

function joinSegmentTexts(first: string, second: string): string {
 const connector = TRAILING_PUNCTUATION_PATTERN.test(first) ? "" : "，";
 return `${first}${connector}${second}`;
}

/**
 * Joins caption lines into sentences to repeat. Subtitles break a sentence into screen-sized
 * lines; consecutive lines are joined until a sentence-ending mark, a pause, or one breath of
 * speech, whichever comes first.
 */
export function mergeIntoSentences(segments: TranscriptSegment[]): TranscriptSegment[] {
 if (segments.length <= 1) return segments.slice(0, MAX_TRANSCRIPT_SEGMENTS);

 const merged: TranscriptSegment[] = [];
 let current = segments[0];

 for (let index = 1; index < segments.length; index += 1) {
  const next = segments[index];
  if (!current || !next) continue;

  const gapMs = next.startMs - current.endMs;
  const combinedText = joinSegmentTexts(current.text, next.text);
  const fitsOneBreath =
   countSpokenCharacters(combinedText) <= SENTENCE_TARGET_CHARACTERS &&
   Math.max(current.endMs, next.endMs) - current.startMs <= SENTENCE_TARGET_MS;

  if (!SENTENCE_END_MARK_PATTERN.test(current.text) && gapMs <= MAX_MERGE_GAP_MS && fitsOneBreath) {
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

 return mergeIntoSentences(timed);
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

 return mergeIntoSentences(normalized.flatMap(splitLongSegment));
}

/** A saved script with a cue this long was made before cues were cut to sentence length. */
const COARSE_SEGMENT_MS = 20_000;
const SENTENCE_END_PATTERN = /[^。！？；!?;…]+[。！？；!?;…]*[”’」』）》】"']*/gu;
const CLAUSE_END_PATTERN = /[^，、：,:]+[，、：,:]*/gu;
function cutEvenly(text: string, maxCharacters: number) {
 const characters = Array.from(text);
 const partCount = Math.ceil(characters.length / maxCharacters);
 const partSize = Math.ceil(characters.length / partCount);
 return Array.from({ length: partCount }, (_, part) =>
  characters.slice(part * partSize, (part + 1) * partSize).join(""),
 );
}

/**
 * Cuts one over-long cue into sentence-sized ones: at sentence ends, then at commas, then
 * evenly. Each part gets its share of the cue's time by how many characters are spoken in it.
 */
function splitLongSegment(segment: TranscriptSegment): TranscriptSegment[] {
 const durationMs = segment.endMs - segment.startMs;
 const spokenTotal = countSpokenCharacters(segment.text);
 const partCount = Math.max(
  Math.ceil(spokenTotal / SENTENCE_TARGET_CHARACTERS),
  Math.ceil(durationMs / SENTENCE_TARGET_MS),
 );
 if (partCount <= 1 || spokenTotal < 2) return [segment];

 const budget = Math.ceil(spokenTotal / partCount);
 const pieces = (segment.text.match(SENTENCE_END_PATTERN) ?? [segment.text])
  .flatMap((sentence) =>
   countSpokenCharacters(sentence) > budget
    ? (sentence.match(CLAUSE_END_PATTERN) ?? [sentence])
    : [sentence],
  )
  .flatMap((clause) =>
   countSpokenCharacters(clause) > budget ? cutEvenly(clause, budget) : [clause],
  );

 const texts: string[] = [];
 let pending = "";
 for (const piece of pieces) {
  if (pending && countSpokenCharacters(pending) + countSpokenCharacters(piece) > budget) {
   texts.push(pending);
   pending = "";
  }
  pending += piece;
 }
 if (pending) texts.push(pending);

 const parts: TranscriptSegment[] = [];
 let spokenBefore = 0;
 for (const rawText of texts) {
  const spoken = countSpokenCharacters(rawText);
  const text = rawText.trim();
  const startMs = segment.startMs + Math.round((durationMs * spokenBefore) / spokenTotal);
  spokenBefore += spoken;
  const endMs = segment.startMs + Math.round((durationMs * spokenBefore) / spokenTotal);
  const previous = parts.at(-1);
  // Punctuation on its own, or a part too short to time, stays with the part before it.
  if (previous && (spoken === 0 || endMs <= startMs)) {
   previous.text += text;
   previous.endMs = Math.max(previous.endMs, endMs);
   continue;
  }
  if (text && endMs > startMs) parts.push({ startMs, endMs, text });
 }
 return parts.length > 0 ? parts : [segment];
}

/** True for a script whose cues are paragraphs rather than sentences to repeat. */
export function isCoarseScript(segments: readonly TranscriptSegment[]) {
 return segments.some((segment) => segment.endMs - segment.startMs > COARSE_SEGMENT_MS);
}

const wordSegmenter = new Intl.Segmenter("zh-CN", { granularity: "word" });

/**
 * Spreads a cue's time over its words by length, for cues that only say when the whole
 * sentence starts and ends. Close enough to show where the speaker is, not exact.
 */
export function estimateWordTimings(
 segment: TranscriptSegment,
): NonNullable<TranscriptSegment["wordTimings"]> {
 const durationMs = segment.endMs - segment.startMs;
 const spokenTotal = countSpokenCharacters(segment.text);
 if (durationMs <= 0 || spokenTotal === 0) return [];

 const timings: NonNullable<TranscriptSegment["wordTimings"]> = [];
 let spokenBefore = 0;
 for (const word of wordSegmenter.segment(segment.text)) {
  const spoken = countSpokenCharacters(word.segment);
  if (spoken === 0) continue;
  const startMs = segment.startMs + Math.round((durationMs * spokenBefore) / spokenTotal);
  spokenBefore += spoken;
  const endMs = segment.startMs + Math.round((durationMs * spokenBefore) / spokenTotal);
  if (endMs <= startMs) continue;
  timings.push({
   startMs,
   endMs,
   startIndex: word.index,
   endIndex: word.index + word.segment.length,
  });
 }
 return timings;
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
