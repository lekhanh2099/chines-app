import {
 fillWordColumns,
 joinStoreWords,
 wordsOfPlace,
} from "@/features/hanzihome/static-json/lesson-words";
import type {
 PlacedWord,
 StoreWord,
 TextbookLesson,
} from "@/features/hanzihome/static-json/textbook-catalog";
import type { CustomVocabItem, UserLearningState } from "@/features/hanzihome/types";

import type {
 VocabularyEntry,
 VocabularyOccurrence,
 VocabularyWordEntry,
 VocabularyWordOccurrence,
} from "./vocabulary-index";
import { wordPinyinKey } from "./word-key";

// The learner's part of the shared store. The words come from the content files; what a learner
// changed or added is in their learning state and is laid over the words here, wherever they show.

/** What the learner changed of the store words. */
export type WordEdits = Pick<
 UserLearningState["settings"],
 "wordEdits" | "meaningEdits" | "placePinyinEdits"
>;

type WordIdentity = Pick<CustomVocabItem, "hanzi" | "pinyin" | "wordId">;

/** The same store word or, where one side has no id, the same written form and reading. */
export function isSameWord(left: WordIdentity, right: WordIdentity) {
 if (left.wordId && right.wordId) return left.wordId === right.wordId;
 const hanzi = left.hanzi.trim();
 if (hanzi !== right.hanzi.trim()) return false;
 const [leftKey, rightKey] = [left, right].map(({ pinyin }) => wordPinyinKey(hanzi, pinyin));
 return !leftKey || !rightKey || leftKey === rightKey;
}

/** The same list when `change` leaves every item alone, so that nothing has to render again. */
function changeEach<Item>(items: Item[], change: (item: Item) => Item): Item[] {
 const changed = items.map(change);
 return changed.some((item, index) => item !== items[index]) ? changed : items;
}

function editStoreWord(word: StoreWord, { wordEdits }: WordEdits): StoreWord {
 const edit = wordEdits?.[word.id];
 return edit
  ? { ...word, pinyin: edit.pinyin ?? word.pinyin, hanviet: edit.hanviet ?? word.hanviet }
  : word;
}

/** Whether the learner changed a word of this row, or what the row says it means. */
export function isEditedPlace(
 { id, wordId, words }: Pick<PlacedWord, "id" | "wordId" | "words">,
 { wordEdits, meaningEdits, placePinyinEdits }: WordEdits,
) {
 const wordIds = words?.map((word) => word.id) ?? [wordId];
 return (
  wordIds.some((word) => wordEdits?.[word]) ||
  meaningEdits?.[id]?.wordId === wordId ||
  placePinyinEdits?.[id]?.wordId === wordId
 );
}

type MeaningPlace = Pick<PlacedWord, "id" | "wordId" | "meaning">;

/** What a place says the word means, in the learner's words where they wrote their own. */
function placeMeaning({ id, wordId, meaning }: MeaningPlace, { meaningEdits }: WordEdits) {
 const edit = meaningEdits?.[id];
 return edit?.wordId === wordId ? edit.meaning : meaning;
}

/** How the word reads at one place, where the learner corrected it there. */
function placePinyin({ id, wordId }: Pick<PlacedWord, "id" | "wordId">, edits: WordEdits) {
 const edit = edits.placePinyinEdits?.[id];
 return edit?.wordId === wordId ? edit.pinyin : undefined;
}

/** A row of the content with its words as the learner has them; the same row without an edit. */
export function editPlacedWord<Row extends PlacedWord>(row: Row, edits: WordEdits): Row {
 const words = [...wordsOfPlace(row)];
 const editedWords = changeEach(words, (word) => editStoreWord(word, edits));
 const meaning = placeMeaning(row, edits);
 const pinyin = placePinyin(row, edits);
 if (editedWords === words && meaning === row.meaning && !pinyin) return row;
 return {
  ...row,
  ...joinStoreWords(editedWords),
  ...(pinyin ? { pinyin } : {}),
  meaning,
  ...(row.words ? { words: editedWords } : {}),
 };
}

/** A lesson with the learner's edits in its word list and in every table that lists words. */
export function editTextbookLesson(lesson: TextbookLesson, edits: WordEdits): TextbookLesson {
 const vocab = changeEach(lesson.vocab, (row) => editPlacedWord(row, edits));
 const sections = changeEach(lesson.sections, (section) => {
  const blocks = changeEach(section.blocks, (block) => {
   if (block.listsLessonWords) {
    return vocab === lesson.vocab ? block : { ...block, rows: fillWordColumns(block.rows, vocab) };
   }
   if (!block.words) return block;
   const words = changeEach(block.words, (row) => editPlacedWord(row, edits));
   return words === block.words
    ? block
    : { ...block, words, rows: fillWordColumns(block.rows, words) };
  });
  return blocks === section.blocks ? section : { ...section, blocks };
 });
 return vocab === lesson.vocab && sections === lesson.sections
  ? lesson
  : { ...lesson, vocab, sections };
}

/** The word list of a reading document with the learner's edits; the same list without one. */
export function editReaderVocabulary<Row extends MeaningPlace & Pick<PlacedWord, "pinyin">>(
 rows: Row[],
 edits: WordEdits,
): Row[] {
 return changeEach(rows, (row) => {
  const pinyin = placePinyin(row, edits) ?? edits.wordEdits?.[row.wordId]?.pinyin ?? row.pinyin;
  const meaning = placeMeaning(row, edits);
  return pinyin === row.pinyin && meaning === row.meaning ? row : { ...row, pinyin, meaning };
 });
}

type EntryWithPlaces<Place extends VocabularyOccurrence> = Omit<VocabularyEntry, "occurrences"> & {
 occurrences: Place[];
};

/** A store word with the learner's edits in all its places; the same entry without an edit. */
export function editVocabularyEntry<Place extends VocabularyOccurrence>(
 entry: EntryWithPlaces<Place>,
 edits: WordEdits,
): EntryWithPlaces<Place> {
 const edit = edits.wordEdits?.[entry.id];
 const occurrences = changeEach(entry.occurrences, (occurrence) => {
  const meaning = placeMeaning(occurrence, edits);
  return meaning === occurrence.meaning ? occurrence : { ...occurrence, meaning };
 });
 if (!edit && occurrences === entry.occurrences) return entry;
 return {
  ...entry,
  pinyin: edit?.pinyin ?? entry.pinyin,
  hanViet: edit?.hanviet ?? entry.hanViet,
  occurrences,
 };
}

/** The store words with an edit, the latest edit first. */
export function editedWordIds({ wordEdits, meaningEdits }: WordEdits) {
 const editedAt = new Map<string, string>();
 const edits = [
  ...Object.entries(wordEdits ?? {}).map(([wordId, edit]) => ({ wordId, at: edit.editedAt })),
  ...Object.values(meaningEdits ?? {}).map((edit) => ({ wordId: edit.wordId, at: edit.editedAt })),
 ];
 for (const { wordId, at } of edits) {
  if (at > (editedAt.get(wordId) ?? "")) editedAt.set(wordId, at);
 }
 return [...editedAt].sort(([, left], [, right]) => right.localeCompare(left)).map(([id]) => id);
}

/** What the learner wrote about a word, as one more place that has it. */
function ownWordPlace(item: CustomVocabItem, sourceLabel: string): VocabularyWordOccurrence {
 return {
  id: item.id,
  wordId: item.wordId ?? item.id,
  meaning: item.meaning,
  pos: item.pos ?? "",
  source: { label: sourceLabel, href: "" },
  isCharacterNote: false,
  examples: item.exampleZh ? [{ zh: item.exampleZh, vi: item.exampleVi ?? "" }] : [],
 };
}

/** A word of the learner on its own, in the shape of a store word. */
function ownWordEntry(item: CustomVocabItem, sourceLabel: string): VocabularyWordEntry {
 const { id, wordId = id, hanzi, pinyin, hanviet = "" } = item;
 return {
  id: wordId,
  hanzi,
  pinyin,
  hanViet: hanviet,
  occurrences: [ownWordPlace(item, sourceLabel)],
 };
}

/** The store word that an item of the learner stands for: the one they saved, or typed again. */
function storeEntryOf<Entry extends Pick<VocabularyEntry, "id" | "hanzi" | "pinyin">>(
 item: CustomVocabItem,
 entries: readonly Entry[],
) {
 return entries.find((entry) =>
  isSameWord(item, { hanzi: entry.hanzi, pinyin: entry.pinyin, wordId: entry.id }),
 );
}

/** One reading of a written form as the learner has it. */
export type LearnerReading = {
 entry: VocabularyWordEntry;
 /** The word as the content has it; absent for a word that only the learner has. */
 stored?: VocabularyWordEntry;
 /** The places of `entry` that the learner wrote themselves. */
 ownItems: CustomVocabItem[];
};

/** Every reading of `hanzi`: the given store words, then the words that only the learner has. */
export function learnerReadings(
 hanzi: string,
 entries: readonly VocabularyWordEntry[],
 items: readonly CustomVocabItem[],
 edits: WordEdits,
 sourceLabel: string,
): LearnerReading[] {
 const typed = items.filter((item) => !item.wordId);
 const readings = entries.map((stored): LearnerReading => {
  const ownItems = typed.filter((item) => storeEntryOf(item, entries) === stored);
  const edited = editVocabularyEntry(stored, edits);
  const ownPlaces = ownItems.map((item) => ownWordPlace(item, sourceLabel));
  const entry = { ...edited, occurrences: [...edited.occurrences, ...ownPlaces] };
  return { entry, stored, ownItems };
 });
 const added = typed
  .filter((item) => item.hanzi.trim() === hanzi.trim() && !storeEntryOf(item, entries))
  .map((item): LearnerReading => ({ entry: ownWordEntry(item, sourceLabel), ownItems: [item] }));
 return [...readings, ...added];
}

/**
 * The learner's items beside the store, the latest first. `added` are the words that no lesson
 * teaches; `saved` are words of the store, with the learner's own meaning where they typed one.
 */
export function joinLearnerWords(
 items: readonly CustomVocabItem[],
 entries: readonly VocabularyEntry[],
 sourceLabel: string,
) {
 const added: { item: CustomVocabItem; entry: VocabularyEntry }[] = [];
 const saved: typeof added = [];
 for (const item of items.toReversed()) {
  const own = ownWordEntry(item, sourceLabel);
  const entry = storeEntryOf(item, entries);
  if (entry) {
   const occurrences = item.wordId ? entry.occurrences : [...entry.occurrences, ...own.occurrences];
   saved.push({ item, entry: { ...entry, occurrences } });
  } else {
   // A saved word whose entry is not here, such as without a network, reads as it was saved.
   (item.wordId ? saved : added).push({ item, entry: own });
  }
 }
 return { added, saved };
}

/** What the learner saves of a store word they see: its reading with the first of its meanings. */
export function savedWordOf({ id, hanzi, pinyin, hanViet, occurrences }: VocabularyEntry) {
 const [place] = occurrences;
 return {
  wordId: id,
  placeId: place?.id,
  hanzi,
  pinyin,
  hanviet: hanViet,
  meaning: place?.meaning || hanzi,
  pos: place?.pos ?? "",
 };
}

/** An item to study: a saved word reads as the store and the learner have it now. */
export function currentLearnerItem(
 item: CustomVocabItem,
 entries: readonly VocabularyEntry[],
 edits: WordEdits,
): CustomVocabItem {
 const stored = storeEntryOf(item, entries);
 if (!stored) return item;
 const { id, hanzi, pinyin, hanViet, occurrences } = editVocabularyEntry(stored, edits);
 const place = occurrences.find((occurrence) => occurrence.id === item.placeId);
 return {
  ...item,
  wordId: id,
  hanzi,
  pinyin: (place && placePinyin(place, edits)) ?? pinyin,
  hanviet: hanViet,
  meaning: place?.meaning ?? item.meaning,
 };
}
