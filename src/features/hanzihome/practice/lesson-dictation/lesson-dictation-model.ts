import {
 buildDictationDiff,
 type DictationDiffToken,
} from "@/features/hanzihome/practice/dictation-comparison";
import {
 calculateChineseAccuracy,
 normalizeChineseAnswer,
} from "@/features/hanzihome/practice/text-comparison";
import type { DictationAudioClip } from "@/features/hanzihome/practice/textbook-dictation-texts";
import type { DictationSource } from "@/features/hanzihome/practice/translation-practice";
import {
 noLearnedReadings,
 type LearnedReadings,
} from "@/features/hanzihome/pronunciation/learned-readings";
import { analyzeContextualPronunciation } from "@/lib/pronunciation/contextual-pronunciation";
import { getPolyphonicAlternatives, pinyinBase } from "@/lib/pronunciation/pinyin-engine";

export type LessonDictationEntry = DictationSource["entries"][number];
export enum LessonDictationMode {
 Sentence = "sentence",
 Passage = "passage",
}

export const DICTATION_PLAYBACK_RATES: readonly number[] = [0.6, 0.75, 0.9, 1, 1.15, 1.3];
export const SENTENCE_SEEK_SECONDS = 2;
export const PASSAGE_SEEK_SECONDS = 5;

/** The playback rate one step up (positive `direction`) or down (negative) from `rate`. */
export function stepPlaybackRate(rate: number, direction: number): number {
 let closest = 0;
 for (const [index, candidate] of DICTATION_PLAYBACK_RATES.entries()) {
  const best = DICTATION_PLAYBACK_RATES[closest] ?? 1;
  if (Math.abs(candidate - rate) < Math.abs(best - rate)) closest = index;
 }
 const next = Math.min(
  DICTATION_PLAYBACK_RATES.length - 1,
  Math.max(0, closest + Math.sign(direction)),
 );
 return DICTATION_PLAYBACK_RATES[next] ?? rate;
}

/** Whole-passage recording span when every entry is recorded in the same file, or section fallback. */
export function passageAudioSpan(
 entries: readonly LessonDictationEntry[],
 fallbackAudio?: DictationAudioClip,
): { src: string; startSec: number; endSec: number } | null {
 const first = entries[0]?.audio;
 if (first !== undefined) {
  let endSec = first.endSec;
  let allRecordedInSameFile = true;
  for (const entry of entries) {
   if (entry.audio === undefined || entry.audio.src !== first.src) {
    allRecordedInSameFile = false;
    break;
   }
   endSec = Math.max(endSec, entry.audio.endSec);
  }
  if (allRecordedInSameFile) {
   return { src: first.src, startSec: first.startSec, endSec };
  }
 }
 if (fallbackAudio && fallbackAudio.endSec > fallbackAudio.startSec) {
  return {
   src: fallbackAudio.src,
   startSec: fallbackAudio.startSec,
   endSec: fallbackAudio.endSec,
  };
 }
 return null;
}

/** Index of the entry heard at `timeSec` of a passage recording. */
export function passageEntryIndexAt(
 entries: readonly LessonDictationEntry[],
 timeSec: number,
): number {
 let index = 0;
 for (const [candidateIndex, entry] of entries.entries()) {
  if (entry.audio !== undefined && entry.audio.startSec <= timeSec + 0.01) index = candidateIndex;
 }
 return index;
}

/** Relative widths of the sentence timeline: recording length, or text length without audio. */
export function timelineWeights(entries: readonly LessonDictationEntry[]): number[] {
 return entries.map((entry) =>
  entry.audio !== undefined
   ? Math.max(0.4, entry.audio.endSec - entry.audio.startSec)
   : Math.max(1, Array.from(normalizeChineseAnswer(entry.zh)).length / 4),
 );
}

export function formatPlaybackClock(seconds: number): string {
 if (!Number.isFinite(seconds) || seconds < 0) return "0:00";
 const total = Math.floor(seconds);
 const minutes = Math.floor(total / 60);
 const remainder = total % 60;
 return `${minutes}:${remainder < 10 ? "0" : ""}${remainder}`;
}

/** How a wrong character relates to the expected one. */
export enum DictationReplacementKind {
 Homophone = "homophone",
 Tone = "tone",
 Other = "other",
}

export type AnnotatedDictationToken = DictationDiffToken & {
 expectedPinyin: string;
 replacementKind: DictationReplacementKind;
};

function comparableReading(reading: string): string {
 return reading.normalize("NFC").toLocaleLowerCase("zh-CN");
}

/** Classifies a wrong character: same reading, same syllable in another tone, or unrelated. */
export function classifyReplacement(
 expectedPinyin: string,
 actualCharacter: string,
): DictationReplacementKind {
 if (!expectedPinyin) return DictationReplacementKind.Other;
 const expected = comparableReading(expectedPinyin);
 const readings = getPolyphonicAlternatives(actualCharacter).map(comparableReading);
 if (readings.includes(expected)) return DictationReplacementKind.Homophone;
 const expectedBase = pinyinBase(expected);
 if (readings.some((reading) => pinyinBase(reading) === expectedBase)) {
  return DictationReplacementKind.Tone;
 }
 return DictationReplacementKind.Other;
}

/**
 * The character diff of an answer. Each token carries the expected character's
 * reading in context, and a wrong character is classified against it.
 */
export function annotateDictationDiff(
 expected: string,
 answer: string,
 learnedReadings: LearnedReadings = noLearnedReadings,
): AnnotatedDictationToken[] {
 const normalized = normalizeChineseAnswer(expected);
 const glyphs = normalized
  ? analyzeContextualPronunciation({
     text: normalized,
     overrides: learnedReadings({ placeId: "", text: normalized }),
    }).glyphs
  : [];
 let expectedIndex = 0;
 return buildDictationDiff(expected, answer).map((token) => {
  const glyph = token.kind === "extra" ? undefined : glyphs[expectedIndex];
  const expectedPinyin = glyph?.spokenPinyin ?? glyph?.lexicalPinyin ?? "";
  if (token.kind === "transpose") expectedIndex += 2;
  else if (token.kind !== "extra") expectedIndex += 1;
  return {
   ...token,
   expectedPinyin,
   replacementKind:
    token.kind === "replace"
     ? classifyReplacement(expectedPinyin, token.value)
     : DictationReplacementKind.Other,
  };
 });
}

export type PassageSentenceResult = {
 entryId: string;
 answer: string;
 score: number;
 mistakeCount: number;
};

/**
 * Scores a whole-passage answer sentence by sentence: the passage diff is cut
 * after each sentence's last target character, so each sentence gets its part
 * of the answer.
 */
export function scorePassageBySentence(
 entries: readonly LessonDictationEntry[],
 answer: string,
): PassageSentenceResult[] {
 const diff = buildDictationDiff(entries.map((entry) => entry.zh).join(""), answer);
 const lengths = entries.map((entry) => Array.from(normalizeChineseAnswer(entry.zh)).length);
 const answers = entries.map(() => "");
 const mistakes = entries.map(() => 0);
 let entryIndex = 0;
 let consumed = 0;
 for (const token of diff) {
  while (entryIndex < entries.length - 1 && consumed >= (lengths[entryIndex] ?? 0)) {
   entryIndex += 1;
   consumed = 0;
  }
  if (token.kind !== "missing") answers[entryIndex] += token.value;
  if (token.kind !== "match") mistakes[entryIndex] = (mistakes[entryIndex] ?? 0) + 1;
  if (token.kind === "transpose") consumed += 2;
  else if (token.kind !== "extra") consumed += 1;
 }
 return entries.map((entry, index) => {
  const sentenceAnswer = answers[index] ?? "";
  return {
   entryId: entry.id,
   answer: sentenceAnswer,
   score: calculateChineseAccuracy(entry.zh, sentenceAnswer),
   mistakeCount: mistakes[index] ?? 0,
  };
 });
}

/** The score of a whole passage: every sentence counts as much as it has characters. */
export function passageScore(
 entries: readonly LessonDictationEntry[],
 results: readonly PassageSentenceResult[],
): number {
 const lengths = entries.map((entry) => Array.from(normalizeChineseAnswer(entry.zh)).length);
 const total = lengths.reduce((sum, length) => sum + length, 0);
 if (total === 0) return 0;
 const reached = results.reduce((sum, { score }, index) => sum + score * (lengths[index] ?? 0), 0);
 return Math.round(reached / total);
}

/**
 * Caret position in the raw `answer` just before the first mistake of `tokens`
 * (a diff of the normalized answer), or the end of the answer when it has none.
 */
export function firstMistakeCaret(tokens: readonly DictationDiffToken[], answer: string): number {
 let consumed = 0;
 const mistake = tokens.find((token) => {
  if (token.kind === "match") {
   consumed += Array.from(token.actual ?? token.value).length;
   return false;
  }
  return true;
 });
 if (!mistake) return answer.length;
 let seen = 0;
 let offset = 0;
 for (const char of answer) {
  if (normalizeChineseAnswer(char) !== "") {
   if (seen === consumed) return offset;
   seen += 1;
  }
  offset += char.length;
 }
 return answer.length;
}
