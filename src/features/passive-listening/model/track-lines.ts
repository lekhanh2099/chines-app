import { getActiveCharacterIndex } from "@/features/hanzihome/components/lesson-overview/progressive-study-text-utils";
import {
 extractTextbookDictationSections,
 type DictationAudioClip,
} from "@/features/hanzihome/practice/textbook-dictation-texts";
import { splitTrailingTranslation } from "@/features/hanzihome/reader-adapters/business-chinese.adapter";
import type { TextbookLesson } from "@/features/hanzihome/static-json/textbook-catalog";

import { listeningTrackKindSchema, type ListeningTrack } from "./listening-track.schemas";

/** What is read out in one go: a sentence of a recording, or a word of the vocabulary. */
export type TrackLine = {
 startSec: number;
 /** Recorded sentences have an end. A vocabulary line includes several clips and pauses. */
 endSec?: DictationAudioClip["endSec"];
 hanzi: string;
 /** Only words bring theirs along; that of a sentence is worked out when the learner wants it. */
 pinyin?: string;
 /** Empty for a title, which no textbook translates. */
 translation: string;
 /** Who says it, on the first line of a turn. */
 speaker?: string;
 /** The first line of a paragraph, or of a turn in a dialogue. */
 startsParagraph: boolean;
};

const { vocab, exercise } = listeningTrackKindSchema.enum;

/** Whether a track reads a text aloud, sentence by sentence: not words, and not the questions of an exercise. */
export function isTextTrack({ kind }: Pick<ListeningTrack, "kind">) {
 return kind !== vocab && kind !== exercise;
}

/** Parts share the MP3's cached lines, but each seek and highlight starts at its own zero. */
export function linesForTrack(
 lines: readonly TrackLine[],
 { startSec, durationSec }: Pick<ListeningTrack, "startSec" | "durationSec">,
): readonly TrackLine[] {
 if (startSec === undefined) return lines;
 return lines.flatMap((line) => {
  const offset = line.startSec - startSec;
  if (offset < 0 || offset >= durationSec || line.endSec === undefined) return [];
  return { ...line, startSec: offset, endSec: line.endSec - startSec };
 });
}

/** Words follow the player's coarse updates. Sentences use the exact start of the recording cue. */
const WORD_LEAD_SEC = 0.15;

/** The line that is read at this position: the last one that has started, or -1 before the first. */
export function lineIndexAt(lines: readonly TrackLine[], positionSec: number) {
 const lead = lines[0]?.endSec === undefined ? WORD_LEAD_SEC : 0;
 return lines.findLastIndex(({ startSec }) => startSec <= positionSec + lead);
}

export { spokenCharacters } from "@/features/hanzihome/components/lesson-overview/progressive-study-text-utils";

/** Estimate within the recorded sentence only. The silence before the next one has no character. */
export function characterIndexAt(
 { startSec, endSec }: Pick<TrackLine, "startSec" | "endSec">,
 count: number,
 positionSec: number,
) {
 if (endSec === undefined || positionSec < startSec || positionSec >= endSec) return -1;
 return getActiveCharacterIndex(count, 0, count, (positionSec - startSec) / (endSec - startSec));
}

/**
 * The sentences of a paragraph as separate lines: straight quotes become pairs, also when a quote
 * spans some lines, and the marks that close a sentence go to its end when the next one has them.
 */
function tidyLines(sentences: readonly string[]) {
 let isQuoting = false;
 const lines: string[] = [];
 for (const sentence of sentences) {
  const text = sentence.replace(/"/gu, () => {
   isQuoting = !isQuoting;
   return isQuoting ? "“" : "”";
  });
  const [closingMarks = ""] = /^[”’)）,;，、；\s]*/u.exec(text) ?? [];
  const previous = lines.pop();
  if (previous !== undefined) lines.push(previous + closingMarks.trim());
  lines.push(text.slice(closingMarks.length));
 }
 return lines;
}

/** The sentences of a recording in their order; none when the lesson has no text for it. */
export function textLines(
 lesson: TextbookLesson,
 src: NonNullable<TextbookLesson["sections"][number]["audio"]>["src"],
): TrackLine[] {
 const { entries = [] } =
  extractTextbookDictationSections(lesson).find(({ passageAudio }) => passageAudio?.src === src) ??
  {};
 const paragraphIds = new Set(entries.map(({ blockId }) => blockId));
 return [...paragraphIds].flatMap((id) => {
  const paragraph = entries.filter(({ blockId }) => blockId === id);
  // A heading has its translation in the text itself: "(一) 阅读课文 (Bài đọc hiểu)".
  const texts = paragraph.map(({ zh, vi }) =>
   vi ? { source: zh, translation: vi } : splitTrailingTranslation(zh),
  );
  const hanzi = tidyLines(texts.map(({ source }) => source));
  const translations = tidyLines(texts.map(({ translation }) => translation));
  return paragraph.flatMap(({ audio, speaker }, index) =>
   audio
    ? {
       startSec: audio.startSec,
       endSec: audio.endSec,
       hanzi: hanzi[index] ?? "",
       translation: translations[index] ?? "",
       // Some names of two characters have a space inside: "秘 书".
       ...(index === 0 && speaker && { speaker: speaker.replace(/\s/gu, "") }),
       startsParagraph: index === 0,
      }
    : [],
  );
 });
}
