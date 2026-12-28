import { z } from "zod";

import { normalizeSearchText } from "@/features/hanzihome/search/normalize";
import type { StoreWord } from "@/features/hanzihome/static-json/textbook-catalog";
import { getUniqueChineseCharacters } from "./hanzi-characters";

const vocabularySourceSchema = z.object({ label: z.string(), href: z.string() });
export type VocabularySource = z.output<typeof vocabularySourceSchema>;

/** The meaning a word carries in one lesson, drill or note. */
const vocabularyOccurrenceSchema = z.object({
 /** The content row; a learner's own meaning for this place refers to it. */
 id: z.string(),
 /** The word of the row, or the first one when the row teaches several at once. */
 wordId: z.string(),
 meaning: z.string(),
 /** The part of speech as the source writes it ("连", "động từ"), empty when it has none. */
 pos: z.string(),
 source: vocabularySourceSchema,
 /** An explanation of the character from the radical notes, not a meaning of the word. */
 isCharacterNote: z.boolean(),
});
export type VocabularyOccurrence = z.output<typeof vocabularyOccurrenceSchema>;

/** One word of the shared store with every place that teaches it. */
const vocabularyEntrySchema = z.object({
 id: z.string(),
 hanzi: z.string(),
 pinyin: z.string(),
 hanViet: z.string(),
 occurrences: z.array(vocabularyOccurrenceSchema),
});
export type VocabularyEntry = z.output<typeof vocabularyEntrySchema>;

/** A sentence of the lesson that uses the word. */
const vocabularyExampleSchema = z.object({ zh: z.string(), vi: z.string() });
export type VocabularyExample = z.output<typeof vocabularyExampleSchema>;

const vocabularyWordOccurrenceSchema = vocabularyOccurrenceSchema.extend({
 examples: z.array(vocabularyExampleSchema),
});
export type VocabularyWordOccurrence = z.output<typeof vocabularyWordOccurrenceSchema>;

const vocabularyWordEntrySchema = vocabularyEntrySchema.extend({
 occurrences: z.array(vocabularyWordOccurrenceSchema),
});
export type VocabularyWordEntry = z.output<typeof vocabularyWordEntrySchema>;

/** One character of a word with the words that use it, each with the first of its places only. */
const vocabularyWordCharacterSchema = z.object({
 hanzi: z.string(),
 /** The character as a word of its own, where the store has it. */
 word: vocabularyEntrySchema.optional(),
 relatedWords: z.array(vocabularyEntrySchema),
});
export type VocabularyWordCharacter = z.output<typeof vocabularyWordCharacterSchema>;

/** Every reading of one written form with its characters, as served to study surfaces. */
export const vocabularyWordSchema = z.object({
 entries: z.array(vocabularyWordEntrySchema),
 characters: z.array(vocabularyWordCharacterSchema),
});
export type VocabularyWord = z.output<typeof vocabularyWordSchema>;

/** Words of the store asked for by id or by written form. */
export const vocabularyEntriesResponseSchema = z.object({
 entries: z.array(vocabularyEntrySchema),
});

/** Written forms that occur in more than one lesson, textbook or note. */
export const reusedVocabularyResponseSchema = z.object({ words: z.array(z.string()) });

export const VOCABULARY_PAGE_SIZE = 60;

/** Well above the longest word of the store, so nothing longer can be in it. */
export const VOCABULARY_WORD_MAX_LENGTH = 24;

/** Words that one request may ask for, few enough that its address stays short. */
export const VOCABULARY_LOOKUP_SIZE = 40;

const MAX_RELATED_WORDS = 6;

/** Words at one place of the content. */
export type VocabularyPlace = {
 words: readonly StoreWord[];
 occurrence: VocabularyOccurrence;
};

/**
 * Every word with its places, in the order the places come. A place that repeats the meaning a word
 * already has in the same source is left out.
 */
export function buildVocabularyEntries(places: readonly VocabularyPlace[]): VocabularyEntry[] {
 const entries = new Map<string, VocabularyEntry>();
 const seen = new Set<string>();
 for (const { words, occurrence } of places) {
  for (const { id, hanzi, pinyin, hanviet } of words) {
   const entry = entries.get(id) ?? { id, hanzi, pinyin, hanViet: hanviet, occurrences: [] };
   entries.set(id, entry);
   const { source, meaning } = occurrence;
   const key = [id, source.href, source.label, normalizeSearchText(meaning)].join("\u0000");
   if (seen.has(key)) continue;
   seen.add(key);
   entry.occurrences.push(occurrence);
  }
 }
 return [...entries.values()];
}

/** A store prepared for searching: every field is normalized once, not per query. */
export type VocabularySearchIndex = {
 entry: VocabularyEntry;
 hanzi: string;
 pinyin: string;
 compactPinyin: string;
 hanViet: string;
 meanings: string[];
}[];

export function buildVocabularySearchIndex(
 entries: readonly VocabularyEntry[],
): VocabularySearchIndex {
 return entries.map((entry) => {
  const pinyin = normalizeSearchText(entry.pinyin);
  return {
   entry,
   hanzi: entry.hanzi.toLocaleLowerCase(),
   pinyin,
   compactPinyin: pinyin.replaceAll(" ", ""),
   hanViet: normalizeSearchText(entry.hanViet),
   meanings: entry.occurrences.map((occurrence) => normalizeSearchText(occurrence.meaning)),
  };
 });
}

/** Lower is better; `-1` means the entry does not match. */
function matchRank(item: VocabularySearchIndex[number], query: string, compactQuery: string) {
 if (item.hanzi === query) return 0;
 if (item.hanzi.startsWith(query)) return 1;
 if (item.hanzi.includes(query)) return 2;
 if (item.pinyin.includes(query) || item.compactPinyin.includes(compactQuery)) return 3;
 if (item.hanViet.includes(query)) return 4;
 if (item.meanings.some((meaning) => meaning.includes(query))) return 5;
 return -1;
}

/** Entries matching `query` by word, toneless pinyin, Hán-Việt or meaning, best match first. */
export function searchVocabularyIndex(
 index: VocabularySearchIndex,
 query: string,
): VocabularyEntry[] {
 const normalizedQuery = normalizeSearchText(query);
 if (!normalizedQuery) return index.map((item) => item.entry);
 const compactQuery = normalizedQuery.replaceAll(" ", "");
 return index
  .map((item, order) => ({ item, order, rank: matchRank(item, normalizedQuery, compactQuery) }))
  .filter((match) => match.rank >= 0)
  .sort((left, right) => left.rank - right.rank || left.order - right.order)
  .map((match) => match.item.entry);
}

/** One page of a word list; a page number outside the list leads to the nearest page. */
export function paginateVocabulary<Item>(list: readonly Item[], page: number) {
 const pageCount = Math.max(1, Math.ceil(list.length / VOCABULARY_PAGE_SIZE));
 const currentPage = Math.min(Math.max(1, Math.trunc(page) || 1), pageCount);
 const start = (currentPage - 1) * VOCABULARY_PAGE_SIZE;
 return {
  items: list.slice(start, start + VOCABULARY_PAGE_SIZE),
  total: list.length,
  page: currentPage,
  pageCount,
 };
}

const withFirstPlace = (entry: VocabularyEntry): VocabularyEntry => ({
 ...entry,
 occurrences: entry.occurrences.slice(0, 1),
});

/** The characters of `hanzi`, each with the most reused other words of the store that contain it. */
export function buildVocabularyWordCharacters(
 index: VocabularySearchIndex,
 hanzi: string,
): VocabularyWordCharacter[] {
 return getUniqueChineseCharacters(hanzi).map((character) => {
  const own = index.find((item) => item.entry.hanzi === character)?.entry;
  const related = new Map<string, VocabularyEntry>();
  for (const { entry } of index) {
   if (entry.hanzi === hanzi || entry.hanzi === character) continue;
   if (entry.hanzi.includes(character) && !related.has(entry.hanzi))
    related.set(entry.hanzi, entry);
  }
  return {
   hanzi: character,
   ...(own ? { word: withFirstPlace(own) } : {}),
   relatedWords: [...related.values()]
    .sort((left, right) => right.occurrences.length - left.occurrences.length)
    .slice(0, MAX_RELATED_WORDS)
    .map(withFirstPlace),
  };
 });
}

/** Detail page of one word of the store. */
export function vocabularyWordHref(hanzi: string): string {
 return `/inspector/${encodeURIComponent(hanzi)}`;
}
