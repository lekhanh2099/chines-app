import {
 analyzeContextualPronunciation,
 formatContextualReadingUnitPinyin,
 getContextualReadingUnits,
} from "@/lib/pronunciation/contextual-pronunciation";

/** A word of a line, or what stands between two words; that has no pinyin. */
export type LineWord = { text: string; pinyin?: string };

/** The words of a sentence with the pinyin that they have in it. */
export function lineWords(hanzi: string): LineWord[] {
 const analysis = analyzeContextualPronunciation({ text: hanzi, sourcePinyin: null });
 return getContextualReadingUnits(analysis).map((unit) => ({
  text: unit.text,
  pinyin: formatContextualReadingUnitPinyin(analysis, unit) ?? undefined,
 }));
}
