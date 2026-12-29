import type { UserLearningState } from "@/features/hanzihome/types";
import type { PronunciationOverride } from "@/lib/pronunciation/contextual-pronunciation";

// Every page of the app loads this file, so it imports types only and not the pinyin dictionary.
//
// The readings a learner corrected in a text, and where else each of them holds. A character with
// several readings is never changed everywhere: a correction goes on only with its surroundings.

export type LearnedReadingSettings = Pick<
 UserLearningState["settings"],
 "readingEdits" | "placePinyinEdits"
>;
type ReadingEdit = NonNullable<LearnedReadingSettings["readingEdits"]>[string];

/** What the learner picked in the pronunciation popover: `text` at `start` reads as `readings`. */
export type ReadingChoice = {
 text: string;
 readings: readonly string[];
 start: number;
 end: number;
};

export type ReadingPlace = {
 /** The id of the text on the screen. */
 placeId: string;
 text: string;
 /** Pinyin that the content itself gives; only a correction of the same words goes before it. */
 sourcePinyin?: string | null;
};

/** The overrides that the corrections of a learner make in one text. */
export type LearnedReadings = (place: ReadingPlace) => readonly PronunciationOverride[];

const NO_OVERRIDES: readonly PronunciationOverride[] = [];
export const noLearnedReadings: LearnedReadings = () => NO_OVERRIDES;

const wordSegmenter = new Intl.Segmenter("zh-CN", { granularity: "word" });
const clauseBreak = /[\s\p{Punctuation}\p{Symbol}]/u;
const han = /\p{Script=Han}/u;

/** The part between two punctuation marks that has the characters from `start` to `end`. */
function clauseAround(text: string, start: number, end: number) {
 let from = start;
 let to = end;
 while (from > 0 && !clauseBreak.test(text[from - 1] ?? "")) from -= 1;
 while (to < text.length && !clauseBreak.test(text[to] ?? "")) to += 1;
 return { clause: text.slice(from, to), start: start - from };
}

function startsOf(text: string, part: string) {
 const starts: number[] = [];
 for (let at = text.indexOf(part); at >= 0; at = text.indexOf(part, at + 1)) starts.push(at);
 return starts;
}

/** The word of `text` that has the characters from `start` to `end`, when it is longer than them. */
function wordAround(text: string, start: number, end: number) {
 const word = [...wordSegmenter.segment(text)].find(
  ({ index, segment }) => index <= start && index + segment.length >= end,
 );
 return word && Array.from(word.segment).length > 1
  ? { text: word.segment, start: start - word.index }
  : undefined;
}

type Rule = {
 key: string;
 edit: ReadingEdit;
 /** Lower goes first where two corrections meet. */
 rank: number;
 /** Whether the rule also holds where the content gives the pinyin itself. */
 overSource: boolean;
 /** Where the corrected characters start in a text that this rule holds for. */
 find: (place: ReadingPlace) => number[];
};

function rulesOf(key: string, edit: ReadingEdit): Rule[] {
 const { clause, start, text, placeId } = edit;
 const end = start + text.length;
 const isAlone = clause === text;
 const rules: Rule[] = [
  {
   key,
   edit,
   rank: 0,
   overSource: true,
   find: (place) =>
    isAlone && place.placeId !== placeId
     ? []
     : startsOf(place.text, clause)
        .map((at) => at + start)
        .filter((at) => clauseAround(place.text, at, at + text.length).clause === clause),
  },
 ];
 const word = wordAround(clause, start, end);
 if (word) {
  rules.push({
   key,
   edit,
   rank: 1,
   overSource: false,
   find: (place) =>
    place.text.includes(word.text)
     ? [...wordSegmenter.segment(place.text)].flatMap(({ index, segment }) =>
        segment === word.text ? [index + word.start] : [],
       )
     : [],
  });
 }
 const before = clause[start - 1] ?? "";
 const after = clause[end] ?? "";
 if (han.test(before) && han.test(after)) {
  rules.push({
   key,
   edit,
   rank: 2,
   overSource: false,
   find: (place) => startsOf(place.text, before + text + after).map((at) => at + before.length),
  });
 }
 return rules;
}

/**
 * Where the corrections hold: in the same words between two punctuation marks, in the same word of
 * two or more characters, and between the same two neighbours. A character on its own (a word card,
 * a table cell) has no surroundings, so its reading stays in that place.
 */
export function createLearnedReadings({
 readingEdits = {},
 placePinyinEdits = {},
}: LearnedReadingSettings): LearnedReadings {
 const rules = Object.entries(readingEdits)
  .flatMap(([key, edit]) => rulesOf(key, edit))
  .sort(
   (left, right) => left.rank - right.rank || right.edit.editedAt.localeCompare(left.edit.editedAt),
  );
 if (rules.length === 0 && Object.keys(placePinyinEdits).length === 0) return noLearnedReadings;

 return (place) => {
  const overrides: PronunciationOverride[] = [];
  const add = (id: string, text: string, readings: string[], start: number, updatedAt: string) => {
   const end = start + text.length;
   if (overrides.some((item) => (item.start ?? 0) < end && (item.end ?? 0) > start)) return;
   overrides.push({
    id,
    text,
    readings,
    scope: "sentence-instance",
    sentenceText: place.text,
    start,
    end,
    updatedAt,
   });
  };
  const row = placePinyinEdits[place.placeId];
  // The id of a word begins with its written form.
  const isRow = row?.wordId.startsWith(place.text);
  if (row && isRow && row.readings.length === Array.from(place.text).length) {
   add(place.placeId, place.text, row.readings, 0, row.editedAt);
  }
  for (const { key, edit, overSource, find } of rules) {
   if (place.sourcePinyin && !overSource) continue;
   for (const start of find(place)) {
    add(key, edit.text, edit.readings, start, edit.editedAt);
   }
  }
  return overrides.length > 0 ? overrides : NO_OVERRIDES;
 };
}

/** The correction of a text as it is kept, and the key it is kept under. */
export function readingEditOf(
 { placeId, text }: Pick<ReadingPlace, "placeId" | "text">,
 choice: ReadingChoice,
 editedAt = new Date().toISOString(),
): { key: string; edit: ReadingEdit } {
 const { clause, start } = clauseAround(text, choice.start, choice.end);
 return {
  key: clause === choice.text ? `${placeId}|${clause}` : `${clause}|${start}`,
  edit: { placeId, clause, start, text: choice.text, readings: [...choice.readings], editedAt },
 };
}
