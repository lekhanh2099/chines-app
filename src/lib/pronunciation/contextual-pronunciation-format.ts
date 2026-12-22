import { ERHUA_WORDS } from "./pinyin-engine.ts";
import {
 classify,
 type ContextualPronunciationAnalysis,
 type ContextualPronunciationGlyph,
 type ContextualReadingUnit,
} from "./contextual-pronunciation-model.ts";

function preferredDisplayedPinyin(glyph: ContextualPronunciationGlyph): string | null {
 return glyph.evidence.includes("manual-override")
  ? (glyph.lexicalPinyin ?? glyph.spokenPinyin)
  : (glyph.spokenPinyin ?? glyph.lexicalPinyin);
}

const graphemeSegmenter = new Intl.Segmenter("zh-CN", { granularity: "grapheme" });
export const wordSegmenter = new Intl.Segmenter("zh-CN", { granularity: "word" });

// These are spelling boundaries, not pronunciation corrections. Keep the list
// constrained to the reviewed learner corpus; the contextual engine remains
// the authority for every glyph's reading.
const orthographicWords = [
 ...ERHUA_WORDS,
 "自行车",
 "冰激凌",
 "不太",
 "一双",
 "一个",
 "伤心",
 "回答",
 "很清楚",
 "很高兴",
 "怎么",
 "我得去",
 "西安",
 "女儿",
 "听得入迷",
];

const orthographicWordCandidates = [...new Set(orthographicWords)].sort(
 (left, right) => right.length - left.length,
);

const orthographicCandidateSplits = new Map<string, readonly string[]>([
 ["一会儿", ["一", "会儿"]],
 ["一点儿", ["一", "点儿"]],
 ["一个", ["一", "个"]],
 ["一双", ["一", "双"]],
 ["一句", ["一", "句"]],
 ["一座", ["一", "座"]],
 ["一起", ["一", "起"]],
 ["一点", ["一", "点"]],
 ["一天", ["一", "天"]],
 ["一连", ["一", "连"]],
 ["两只", ["两", "只"]],
 ["不太", ["不", "太"]],
 ["不很", ["不", "很"]],
 ["不好", ["不", "好"]],
 ["不错", ["不", "错"]],
 ["不是", ["不", "是"]],
 ["不能", ["不", "能"]],
 ["不见", ["不", "见"]],
 ["不小", ["不", "小"]],
 ["不多", ["不", "多"]],
 ["不懂", ["不", "懂"]],
 ["不舒服", ["不", "舒服"]],
 ["不清楚", ["不", "清楚"]],
 ["不分明", ["不", "分明"]],
 ["不知道", ["不", "知道"]],
 ["很好", ["很", "好"]],
 ["我得去", ["我", "得", "去"]],
 ["听得入迷", ["听", "得", "入迷"]],
]);

const PRONOUNS = /^[我你他她它]$/u;
// Words a pronoun begins: these stay one unit (我们, 他人, 你好).
const PRONOUN_WORD_SECOND_CHARS = /^[们人家国方俩自乡日好]$/u;
const PARTICLE_WORDS = new Set(["的确", "的士", "的话"]);
const DEGREE_AFTER_DE = /^[很太真挺更最好不多]$/u;
const SHI_PHRASES = new Set(["不就是", "也就是"]);

/**
 * The browser word segmenter fuses a function word into its neighbor (的是,
 * 得很, 他想, 我的, 似乎是). Split those so each word keeps its own pinyin group; real
 * words starting with the same characters are kept.
 */
function splitFusedFunctionWords(segment: string): readonly string[] {
 const chars = Array.from(segment);
 const [first, second] = chars;
 if (first === undefined || second === undefined) return [segment];
 if (first === "的" && !PARTICLE_WORDS.has(segment)) return [first, chars.slice(1).join("")];
 if (first === "得" && chars.length === 2 && DEGREE_AFTER_DE.test(second)) return [first, second];
 if (chars.length <= 3 && PRONOUNS.test(first) && !PRONOUN_WORD_SECOND_CHARS.test(second))
  return [first, chars.slice(1).join("")];
 // An adverb fused with 是 (似乎是, 可能是); 不是 phrases and idioms stay whole.
 if (chars.length === 3 && chars[2] === "是" && second !== "不" && !SHI_PHRASES.has(segment))
  return [chars.slice(0, 2).join(""), "是"];
 return [segment];
}

function isHanzi(value: string): boolean {
 return classify(value) === "hanzi";
}

function orthographicUnitTexts(value: string): string[] {
 const candidateByStart = new Map(
  [...wordSegmenter.segment(value)].map((segment) => [segment.index, segment.segment]),
 );
 const units: string[] = [];
 let index = 0;

 while (index < value.length) {
  const knownWord = orthographicWordCandidates.find(
   (word) =>
    value.startsWith(word, index) &&
    !(
     word.endsWith("儿") &&
     /^儿[子女童歌科戏媳孙郎化音时]/u.test(candidateByStart.get(index + word.length - 1) ?? "")
    ),
  );
  if (knownWord !== undefined) {
   const split = orthographicCandidateSplits.get(knownWord);
   units.push(...(split ?? [knownWord]));
   index += knownWord.length;
   continue;
  }

  const candidate = candidateByStart.get(index);
  if (candidate !== undefined && isHanzi(candidate)) {
   const split = orthographicCandidateSplits.get(candidate);
   units.push(...(split ?? splitFusedFunctionWords(candidate)));
   index += candidate.length;
   continue;
  }

  const grapheme = [...graphemeSegmenter.segment(value.slice(index))][0];
  if (grapheme === undefined) break;
  units.push(grapheme.segment);
  index += grapheme.segment.length;
 }

 return units;
}

// Analyses are shared by text and never change, so what is worked out from one is kept with it.
const readingUnitsByAnalysis = new WeakMap<
 ContextualPronunciationAnalysis,
 readonly ContextualReadingUnit[]
>();
const readingPinyinByAnalysis = new WeakMap<ContextualPronunciationAnalysis, string>();

export function getContextualReadingUnits(
 analysis: ContextualPronunciationAnalysis,
): readonly ContextualReadingUnit[] {
 const known = readingUnitsByAnalysis.get(analysis);
 if (known !== undefined) return known;
 const units = splitReadingUnits(analysis);
 readingUnitsByAnalysis.set(analysis, units);
 return units;
}

function splitReadingUnits(analysis: ContextualPronunciationAnalysis): ContextualReadingUnit[] {
 const graphemes = [...graphemeSegmenter.segment(analysis.normalizedText)];
 const units: ContextualReadingUnit[] = [];
 const rhoticErStarts = new Set(
  analysis.glyphs.flatMap((glyph) =>
   glyph.text === "儿" && glyph.spokenPinyin === "r" ? [glyph.start] : [],
  ),
 );
 let graphemeIndex = 0;

 while (graphemeIndex < graphemes.length) {
  const grapheme = graphemes[graphemeIndex];
  if (grapheme === undefined) break;
  const type = classify(grapheme.segment);
  if (type !== "hanzi") {
   units.push({
    id: `reading:${grapheme.index}:${grapheme.index + grapheme.segment.length}`,
    text: grapheme.segment,
    start: grapheme.index,
    end: grapheme.index + grapheme.segment.length,
    type,
   });
   graphemeIndex += 1;
   continue;
  }

  const start = grapheme.index;
  let end = start;
  let nextGraphemeIndex = graphemeIndex;
  while (nextGraphemeIndex < graphemes.length) {
   const candidate = graphemes[nextGraphemeIndex];
   if (candidate === undefined || classify(candidate.segment) !== "hanzi") break;
   end = candidate.index + candidate.segment.length;
   nextGraphemeIndex += 1;
  }

  let offset = start;
  for (const text of orthographicUnitTexts(analysis.normalizedText.slice(start, end))) {
   // A rhotic 儿 (spoken r) joins the syllable it modifies: 刺儿 reads cìr as one unit.
   const previous = units.at(-1);
   if (
    text.startsWith("儿") &&
    previous !== undefined &&
    previous.type === "hanzi" &&
    previous.end === offset &&
    rhoticErStarts.has(offset)
   ) {
    const erEnd = offset + "儿".length;
    units[units.length - 1] = {
     ...previous,
     id: `reading:${previous.start}:${erEnd}`,
     text: previous.text + "儿",
     end: erEnd,
    };
    offset = erEnd;
    if (text === "儿") continue;
    const rest = text.slice("儿".length);
    units.push({
     id: `reading:${offset}:${offset + rest.length}`,
     text: rest,
     start: offset,
     end: offset + rest.length,
     type: "hanzi",
    });
    offset += rest.length;
    continue;
   }
   units.push({
    id: `reading:${offset}:${offset + text.length}`,
    text,
    start: offset,
    end: offset + text.length,
    type: "hanzi",
   });
   offset += text.length;
  }
  graphemeIndex = nextGraphemeIndex;
 }

 return units;
}

export function shouldSeparatePinyinSyllables(previous: string, next: string): boolean {
 if (!previous || !next) return false;
 const initial = next.normalize("NFD")[0];
 return initial === "a" || initial === "e" || initial === "o";
}

function joinPinyinSyllables(readings: readonly string[]): string {
 let output = "";
 for (const reading of readings) {
  if (output && shouldSeparatePinyinSyllables(output, reading)) output += "'";
  output += reading;
 }
 return output;
}

function readingsForUnit(
 analysis: ContextualPronunciationAnalysis,
 unit: ContextualReadingUnit,
): string[] | null {
 const glyphs = analysis.glyphs.filter(
  (glyph) => glyph.start >= unit.start && glyph.end <= unit.end,
 );
 const readings = glyphs.map(preferredDisplayedPinyin);
 if (glyphs.length === 0 || readings.some((reading) => reading === null)) return null;
 return readings.filter((reading): reading is string => reading !== null);
}

export function formatContextualReadingUnitPinyin(
 analysis: ContextualPronunciationAnalysis,
 unit: ContextualReadingUnit,
): string | null {
 const readings = readingsForUnit(analysis, unit);
 return readings === null ? null : joinPinyinSyllables(readings);
}

export function formatContextualSpokenPinyin(analysis: ContextualPronunciationAnalysis): string {
 const glyphByStart = new Map(analysis.glyphs.map((glyph) => [glyph.start, glyph]));
 const graphemes = [...graphemeSegmenter.segment(analysis.normalizedText)];
 let output = "";
 let previousWasHanzi = false;

 for (const grapheme of graphemes) {
  const glyph = glyphByStart.get(grapheme.index);
  if (glyph !== undefined) {
   const reading = preferredDisplayedPinyin(glyph);
   if (reading !== null) {
    if (previousWasHanzi && reading !== "r") output += " ";
    output += reading;
    previousWasHanzi = true;
    continue;
   }
  }

  output += grapheme.segment;
  previousWasHanzi = false;
 }

 return output;
}

export function formatContextualReadingPinyin(analysis: ContextualPronunciationAnalysis): string {
 const known = readingPinyinByAnalysis.get(analysis);
 if (known !== undefined) return known;
 const pinyin = joinReadingPinyin(analysis);
 readingPinyinByAnalysis.set(analysis, pinyin);
 return pinyin;
}

function joinReadingPinyin(analysis: ContextualPronunciationAnalysis): string {
 const glyphByStart = new Map(analysis.glyphs.map((glyph) => [glyph.start, glyph]));
 let output = "";
 let previousWasHanzi = false;

 for (const unit of getContextualReadingUnits(analysis)) {
  if (unit.type === "hanzi") {
   const reading = formatContextualReadingUnitPinyin(analysis, unit);
   if (reading !== null) {
    if (previousWasHanzi && reading !== "r") output += " ";
    output += reading;
    previousWasHanzi = true;
    continue;
   }

   for (const grapheme of graphemeSegmenter.segment(unit.text)) {
    const glyph = glyphByStart.get(unit.start + grapheme.index);
    if (glyph !== undefined) {
     const fallbackReading = preferredDisplayedPinyin(glyph);
     if (fallbackReading !== null) {
      if (previousWasHanzi && fallbackReading !== "r") output += " ";
      output += fallbackReading;
      previousWasHanzi = true;
      continue;
     }
    }
    output += grapheme.segment;
    previousWasHanzi = false;
   }
   continue;
  }

  output += unit.text;
  previousWasHanzi = false;
 }

 return output;
}

export function formatContextualPinyinRange(
 analysis: ContextualPronunciationAnalysis,
 start: number,
 end: number,
): string {
 return analysis.glyphs
  .filter((glyph) => glyph.start >= start && glyph.end <= end)
  .map(preferredDisplayedPinyin)
  .filter((reading): reading is string => reading !== null)
  .join(" ")
  .replace(/ r(?= |$)/gu, "r");
}
