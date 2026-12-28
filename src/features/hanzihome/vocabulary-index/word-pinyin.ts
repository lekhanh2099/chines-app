import { generateSmartPinyin } from "@/lib/pronunciation/pinyin-engine";

// Holds the whole pinyin dictionary: import it on demand.

/** The longest text that is spelled as one word; a longer one is a phrase and keeps its spaces. */
const MAX_WORD_LENGTH = 4;

/** The pinyin of a word the learner types, spelled like the words of the store ("zhùcè", "xī'ān"). */
export function wordPinyin(hanzi: string): string {
 const { pinyin, syllables } = generateSmartPinyin(hanzi.trim());
 if (syllables.length > MAX_WORD_LENGTH) return pinyin;
 return syllables
  .map(
   (syllable, index) => (index > 0 && /^[aāáǎàeēéěèoōóǒò]/u.test(syllable) ? "'" : "") + syllable,
  )
  .join("");
}
