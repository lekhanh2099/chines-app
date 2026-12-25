import type { TextbookLesson } from "@/features/hanzihome/static-json/textbook-catalog";
import { cleanMandarinSpeechText, cleanVietnameseSpeechText } from "@/lib/speech/speech-text-clean";

export type VocabWord = Pick<TextbookLesson["vocab"][number], "hanzi" | "pinyin" | "meaning">;

/** The two texts of a word as the voice pack knows them. */
export function spokenTexts({ hanzi, meaning }: Pick<VocabWord, "hanzi" | "meaning">) {
 return {
  zh: cleanMandarinSpeechText(hanzi),
  vi: cleanVietnameseSpeechText(meaning),
 };
}

/**
 * How a word is read: Chinese, Vietnamese and Chinese again, each followed by a pause. The Chinese
 * voice only starts half a second into its clips, so the pauses in front of it are heard longer.
 */
export const vocabReading: readonly {
 voice: keyof ReturnType<typeof spokenTexts>;
 pauseSec: number;
}[] = [
 { voice: "zh", pauseSec: 0.6 },
 { voice: "vi", pauseSec: 0.1 },
 { voice: "zh", pauseSec: 0.7 },
];

/** Fitted to the clips of all lessons: off by 1% for most of them and by 4% at worst. */
const SEC_PER_WORD = 3.45;
const SEC_PER_CHARACTER = 0.507;
const SEC_PER_SYLLABLE = 0.344;

/** How long the words will take, from their texts alone. */
export function estimateReadingSec(words: readonly Pick<VocabWord, "hanzi" | "meaning">[]) {
 return words
  .map(spokenTexts)
  .reduce(
   (total, { zh, vi }) =>
    total + SEC_PER_WORD + SEC_PER_CHARACTER * zh.length + SEC_PER_SYLLABLE * vi.split(" ").length,
   0,
  );
}
