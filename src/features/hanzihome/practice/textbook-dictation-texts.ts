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

function sentenceAudioClip(block: TextbookBlock, sentence: string): DictationAudioClip | undefined {
 const key = dictationSentenceKey(sentence);
 if (!key) return undefined;
 const cue = block.sentenceAudioCues?.find(
  (candidate) => candidate.label !== undefined && dictationSentenceKey(candidate.label) === key,
 );
 return cue ? { src: cue.src, startSec: cue.startSec, endSec: cue.endSec } : undefined;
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

function splitVietnameseSentences(text: string): string[] {
 return (text.match(/[^.!?…]+(?:[.!?…]+["”’)]*|$)/gu) ?? [])
  .map((sentence) => sentence.trim())
  .filter((sentence) => sentence.length > 0);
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

   const viTurn = splitDialogueTurn(rawVi);
   const cleanVi = (viTurn.content || rawVi).trim();

   const sentences = splitChineseSentences(cleanZh);
   if (sentences.length <= 1) {
    const audio = sentenceAudioClip(block, cleanZh);
    entries.push({
     id: block.id,
     zh: cleanZh,
     vi: cleanVi,
     ...(audio ? { audio } : {}),
    });
   } else {
    const viSentences = splitVietnameseSentences(cleanVi);
    const viPerSentence = viSentences.length === sentences.length;
    for (const [index, sentence] of sentences.entries()) {
     const trimmed = sentence.trim();
     const previous = entries.at(-1);
     if (!dictationSentenceKey(trimmed)) {
      // A fragment without hanzi (a footnote mark such as "[3]") stays with its sentence.
      if (trimmed && previous?.id.startsWith(`${block.id}:sentence-`)) {
       previous.zh += trimmed;
      }
      continue;
     }
     const audio = sentenceAudioClip(block, trimmed);
     entries.push({
      id: `${block.id}:sentence-${index + 1}`,
      zh: trimmed,
      vi: viPerSentence ? (viSentences[index] ?? "") : index === 0 ? cleanVi : "",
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
