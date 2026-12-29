import {
 formatContextualReading,
 type ContextualPronunciationGlyph,
} from "@/lib/pronunciation/contextual-pronunciation";
import type { ReadingChoice } from "./learned-readings";

/** `source` with each of `syllables` replaced; it keeps the spaces and apostrophes of `source`. */
function respell(source: string, syllables: readonly string[], replacements: readonly string[]) {
 let rest = source.normalize("NFC");
 let spelled = "";
 for (const [index, syllable] of syllables.entries()) {
  const at = rest.toLocaleLowerCase().indexOf(syllable);
  if (at < 0 || /\p{L}/u.test(rest.slice(0, at))) return replacements.join(" ");
  spelled += rest.slice(0, at) + (replacements[index] ?? syllable);
  rest = rest.slice(at + syllable.length);
 }
 return spelled + rest;
}

/** The whole word of a row with the reading the learner picked for a part of it. */
export function wordReadingOf(
 pinyin: string,
 glyphs: readonly ContextualPronunciationGlyph[],
 choice: ReadingChoice,
) {
 const chosen = glyphs.filter(({ start, end }) => start >= choice.start && end <= choice.end);
 const readings = glyphs.map(
  (glyph) => choice.readings[chosen.indexOf(glyph)] ?? glyph.lexicalReadingKey ?? "",
 );
 return {
  readings,
  pinyin: respell(
   pinyin,
   glyphs.map((glyph) => glyph.lexicalPinyin ?? ""),
   readings.map(formatContextualReading),
  ),
 };
}
