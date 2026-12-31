import {
 noLearnedReadings,
 type LearnedReadings,
} from "@/features/hanzihome/pronunciation/learned-readings";
import {
 analyzeContextualPronunciation,
 formatContextualReadingUnitPinyin,
 getContextualReadingUnits,
} from "@/lib/pronunciation/contextual-pronunciation";

/** A word of a line, or what stands between two words; that has no pinyin. */
export type LineWord = { text: string; start: number; pinyin?: string };

/** The words of a sentence with the pinyin that they have in it. */
export function lineWords(
 hanzi: string,
 learnedReadings: LearnedReadings = noLearnedReadings,
): LineWord[] {
 const analysis = analyzeContextualPronunciation({
  text: hanzi,
  overrides: learnedReadings({ placeId: "", text: hanzi }),
 });
 return getContextualReadingUnits(analysis).map((unit) => ({
  text: unit.text,
  start: unit.start,
  pinyin: formatContextualReadingUnitPinyin(analysis, unit) ?? undefined,
 }));
}
