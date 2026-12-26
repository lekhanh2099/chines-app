import { containsHanziText } from "@/features/hanzihome/components/lesson-overview/hanzi-typography";
import {
 splitDialogueTurn,
 splitTrailingTranslation,
 stripLeadingEmoji,
} from "@/features/hanzihome/reader-adapters/business-chinese.adapter";
import type { TextbookLesson } from "@/features/hanzihome/static-json/textbook-catalog";

type TextbookBlock = TextbookLesson["sections"][number]["blocks"][number];
type TextbookSentenceAudioCue = NonNullable<TextbookBlock["sentenceAudioCues"]>[number];

/** The recording span of one dictation sentence inside a lesson audio file. */
export type DictationAudioClip = Pick<TextbookSentenceAudioCue, "src" | "startSec" | "endSec">;

export type TextbookDictationEntry = {
 id: string;
 /** The paragraph or the turn of a dialogue that the sentence belongs to. */
 blockId: string;
 /** Who says it, in a dialogue. */
 speaker?: string;
 zh: string;
 vi: string;
 audio?: DictationAudioClip;
};

export type TextbookDictationTextSection = {
 id: string;
 label: string;
 entries: TextbookDictationEntry[];
 /** Whole-section recording fallback when sentence-level timestamps are unavailable. */
 passageAudio?: DictationAudioClip;
};

const CLOSING_PUNCTUATION = new Set(["”", "’", "」", "』", "）", ")"]);
const HAN_CHARACTER_PATTERN = /[\p{Script=Han}]/gu;
/** A source note such as "（选自《老舍幽默文集》。有改动。）" is not read in the recording. */
const SOURCE_NOTE_PATTERN = /^[（(]\s*(?:选自|摘自|节选自|根据)/u;

/** Hanzi-only form of a sentence, used to match a sentence to its recorded span. */
export function dictationSentenceKey(value: string): string {
 return (value.match(HAN_CHARACTER_PATTERN) ?? []).join("");
}

/**
 * Whether the text that a learner began to write down is still this one. Some of its sentences can
 * have been corrected since: what the learner typed is what the recording says.
 */
export function isSameDictationText(before: readonly string[], now: readonly string[]) {
 const unchanged = now.filter(
  (sentence, index) => dictationSentenceKey(sentence) === dictationSentenceKey(before[index] ?? ""),
 );
 return before.length === now.length && unchanged.length * 2 >= now.length;
}

/**
 * Finds the recording of the sentences of a block, asked for in their order: one that is said twice
 * has two places in the recording.
 */
function sentenceAudioClips(block: TextbookBlock) {
 const cues = [...(block.sentenceAudioCues ?? [])];
 return (sentence: string) => {
  const key = dictationSentenceKey(sentence);
  if (!key) return undefined;
  const index = cues.findIndex(({ label = "" }) => dictationSentenceKey(label) === key);
  const [cue] = index < 0 ? [] : cues.splice(index, 1);
  return cue ? { src: cue.src, startSec: cue.startSec, endSec: cue.endSec } : undefined;
 };
}

export function splitChineseSentences(text: string): string[] {
 const sentences: string[] = [];
 let current = "";
 for (const char of text) {
  const previous = sentences.at(-1);
  if (CLOSING_PUNCTUATION.has(char) && current.trim() === "" && previous !== undefined) {
   sentences[sentences.length - 1] = previous + char;
   continue;
  }
  current += char;
  if (char === "。" || char === "！" || char === "？" || char === "\n") {
   const trimmed = current.trim();
   if (trimmed) sentences.push(trimmed);
   current = "";
  }
 }
 const remaining = current.trim();
 if (remaining) sentences.push(remaining);
 return sentences.length > 0 ? sentences : [text.trim()];
}

/**
 * The sentences of a Vietnamese text by two readings of its marks: every one of them ends a sentence,
 * or only one before a space does and dots are a pause.
 */
function vietnameseReadings(text: string) {
 return [
  text.match(/[^.!?…]+(?:[.!?…]+["”’)]*|$)/gu) ?? [],
  text.split(/(?<=(?<![.…])[.!?]["”’)]*)\s+/u),
 ].map((sentences) => sentences.map((sentence) => sentence.trim()).filter(Boolean));
}

/**
 * The translation of each Chinese sentence. When neither reading gives as many Vietnamese sentences,
 * the first one has the whole translation.
 */
function translateSentences(sentences: readonly string[], translation: string): string[] {
 // A quote that closes the last sentence can stand by itself; no Vietnamese sentence belongs to it.
 const hasWords = (sentence: string) => /[\p{L}\p{N}]/u.test(sentence);
 const count = sentences.filter(hasWords).length;
 const translations = vietnameseReadings(translation)
  .find((reading) => reading.length === count)
  ?.values();
 return sentences.map((sentence, index) => {
  if (!translations) return index === 0 ? translation : "";
  return hasWords(sentence) ? (translations.next().value ?? "") : "";
 });
}

/** Extracts sentence-level Mandarin dictation texts from a textbook lesson without pinyin-pro. */
export function extractTextbookDictationSections(
 lesson: TextbookLesson | null | undefined,
): TextbookDictationTextSection[] {
 if (!lesson) return [];
 const sources: TextbookDictationTextSection[] = [];

 const pairedTranslations = new Map<string, string>();
 const translationIndex = lesson.sections.findIndex((s) => s.title.includes("DỊCH BÀI KHÓA"));
 const sourceSection = translationIndex > 0 ? lesson.sections[translationIndex - 1] : undefined;
 const translationSection = translationIndex >= 0 ? lesson.sections[translationIndex] : undefined;
 if (sourceSection && translationSection) {
  sourceSection.blocks.forEach((block, index) => {
   const trans = translationSection.blocks[index];
   if (trans?.text) pairedTranslations.set(block.id, trans.text);
  });
 }

 for (const section of lesson.sections) {
  if (section.title.includes("DỊCH BÀI KHÓA")) continue;
  if (section.category !== "text") continue;
  const label = stripLeadingEmoji(section.title) || section.title || "Bài khóa";
  const entries: TextbookDictationEntry[] = [];

  for (const block of section.blocks) {
   if (block.type === "table") continue;
   const blockText = block.text?.trim() ?? "";
   if (!blockText) continue;

   let rawZh = blockText;
   let rawVi = "";

   if (block.translation !== undefined) {
    rawVi = block.translation.trim();
   } else {
    rawVi = (pairedTranslations.get(block.id) ?? "").trim();
    if (!rawVi) {
     const inline = splitTrailingTranslation(blockText);
     if (inline.translation) {
      rawZh = inline.source;
      rawVi = inline.translation;
     }
    }
   }

   const zhTurn =
    block.translation !== undefined
     ? { speaker: block.speaker ?? "", content: rawZh }
     : splitDialogueTurn(rawZh);
   const cleanZh = stripLeadingEmoji(zhTurn.content || rawZh).trim();
   if (!cleanZh || !containsHanziText(cleanZh) || SOURCE_NOTE_PATTERN.test(cleanZh)) continue;

   // A translation of its own never names the speaker: "Ông nói: …" is part of the sentence there.
   const cleanVi =
    block.translation !== undefined ? rawVi : (splitDialogueTurn(rawVi).content || rawVi).trim();

   const place = { blockId: block.id, ...(zhTurn.speaker && { speaker: zhTurn.speaker }) };
   const nextAudioClip = sentenceAudioClips(block);
   const sentences = splitChineseSentences(cleanZh);
   if (sentences.length <= 1) {
    const audio = nextAudioClip(cleanZh);
    entries.push({
     id: block.id,
     ...place,
     zh: cleanZh,
     vi: cleanVi,
     ...(audio ? { audio } : {}),
    });
   } else {
    const translations = translateSentences(sentences, cleanVi);
    for (const [index, sentence] of sentences.entries()) {
     const trimmed = sentence.trim();
     const vi = translations[index] ?? "";
     const previous = entries.at(-1);
     if (!dictationSentenceKey(trimmed)) {
      // A fragment without hanzi (a footnote mark such as "[3]") stays with its sentence.
      if (trimmed && previous?.blockId === block.id) {
       previous.zh += trimmed;
       previous.vi = `${previous.vi} ${vi}`.trim();
      }
      continue;
     }
     const audio = nextAudioClip(trimmed);
     entries.push({
      id: `${block.id}:sentence-${index + 1}`,
      ...place,
      zh: trimmed,
      vi,
      ...(audio ? { audio } : {}),
     });
    }
   }
  }

  if (entries.length > 0) {
   const durationSec = section.audio?.durationSec;
   const passageAudio =
    section.audio && durationSec !== undefined && durationSec > 0
     ? { src: section.audio.src, startSec: 0, endSec: durationSec }
     : undefined;
   sources.push({
    id: section.id,
    label,
    entries,
    ...(passageAudio ? { passageAudio } : {}),
   });
  }
 }

 return sources;
}
