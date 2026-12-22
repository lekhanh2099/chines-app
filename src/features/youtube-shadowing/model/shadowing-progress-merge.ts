import { hash53 } from "@/lib/speech/voice-pack-key";

import type {
 ShadowingPreparedScript,
 ShadowingProgress,
 TranscriptSegment,
} from "./youtube-transcript.schemas";

const STAMP_SEPARATOR = "\n";
/** The position stamp of a video that was only opened. */
const START = "0:0";

/** The sentences, where they came from and how much is translated; word timings do not count. */
function scriptStamp({ source, isTimed, segments, translations }: ShadowingPreparedScript) {
 const sentences = segments.map(({ startMs, endMs, text }) => `${startMs}-${endMs} ${text}`);
 return [source, isTimed, hash53(sentences.join(STAMP_SEPARATOR)), translations.length].join(":");
}

function positionStamp({ positionMs, sentenceIndex }: ShadowingProgress) {
 return `${positionMs}:${sentenceIndex}`;
}

/** Identifies the content of a saved video. Equal stamps mean there is nothing to sync. */
export function shadowingProgressStamp(progress: ShadowingProgress) {
 const { savedAt, mode, title } = progress;
 return [scriptStamp(progress), positionStamp(progress), savedAt, mode, title].join(
  STAMP_SEPARATOR,
 );
}

export function newestProgressFirst(left: ShadowingProgress, right: ShadowingProgress) {
 return Date.parse(right.savedAt) - Date.parse(left.savedAt);
}

function isNewer(left: ShadowingProgress, right: ShadowingProgress) {
 const order = newestProgressFirst(right, left);
 return order === 0 ? shadowingProgressStamp(left) > shadowingProgressStamp(right) : order > 0;
}

/**
 * The copy whose position stays: the newer one. But opening a video already saves it at its start,
 * so a copy that is still there, like the last common version, does not undo practice elsewhere.
 */
function pickPosition(newer: ShadowingProgress, older: ShadowingProgress, agreedPosition: string) {
 const wasOnlyOpened = agreedPosition === START && positionStamp(newer) === START;
 return wasOnlyOpened && positionStamp(older) !== START ? older : newer;
}

/** The copy whose script stays: the one that changed it since the last common version. */
function pickScript(
 newer: ShadowingProgress,
 older: ShadowingProgress,
 resumed: ShadowingProgress,
 agreedScript: string,
) {
 if (older.segments.length === 0) return newer;
 if (newer.segments.length === 0 || scriptStamp(newer) === agreedScript) return older;
 if (scriptStamp(older) === agreedScript) return newer;
 // Both changed: captions can be fetched again, a script the learner pasted cannot.
 return [newer, older].find((copy) => copy.source === "manual") ?? resumed;
}

function hasSameSentences(left: ShadowingProgress, right: ShadowingProgress) {
 return (
  left.segments.length === right.segments.length &&
  left.segments.every((segment, index) => segment.text === right.segments[index]?.text)
 );
}

/** Synced copies travel without word timings, so they are taken back from the copy that has them. */
function withWordTimings(segments: TranscriptSegment[], others: TranscriptSegment[]) {
 return segments.map((segment, index) => {
  const other = others[index];
  return !segment.wordTimings &&
   other?.wordTimings &&
   other.startMs === segment.startMs &&
   other.endMs === segment.endMs
   ? other
   : segment;
 });
}

/**
 * Joins two devices' copies of one saved video. The position comes from the newer save and the
 * script from the copy that changed it, so practising on one device cannot undo a script or a
 * translation prepared on the other. `agreedStamp` is the stamp of the last common version, or ""
 * when there is none. The order of the two copies does not matter.
 */
export function mergeShadowingProgress(
 left: ShadowingProgress,
 right: ShadowingProgress,
 agreedStamp: string,
): ShadowingProgress {
 const [newer, older] = isNewer(left, right) ? [left, right] : [right, left];
 const [agreedScript = "", agreedPosition = START] = agreedStamp.split(STAMP_SEPARATOR);
 const resumed = pickPosition(newer, older, agreedPosition);
 const picked = pickScript(newer, older, resumed, agreedScript);
 const other = picked === newer ? older : newer;
 const { source, isTimed, segments, translations } = picked;
 const merged = {
  ...resumed,
  title: resumed.title || newer.title || older.title,
  source,
  isTimed,
  segments,
  translations,
 };
 if (!hasSameSentences(picked, other)) return merged;
 return {
  ...merged,
  segments: withWordTimings(segments, other.segments),
  translations: other.translations.length > translations.length ? other.translations : translations,
 };
}
