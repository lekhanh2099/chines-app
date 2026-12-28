import type { CustomVocabItem } from "@/features/hanzihome/types";

import { editVocabularyEntry, joinLearnerWords, type WordEdits } from "./learner-words";
import {
 buildVocabularySearchIndex,
 searchVocabularyIndex,
 VOCABULARY_PAGE_SIZE,
 type VocabularyEntry,
} from "./vocabulary-index";

/** One card of the store page: a word as the learner has it. */
export type StoreListItem = {
 id: string;
 entry: VocabularyEntry;
 /** When the learner added the word; empty for a word of the store. */
 addedAt: string;
 isEdited: boolean;
};

function storeItem(id: string, stored: VocabularyEntry, edits: WordEdits): StoreListItem {
 const entry = editVocabularyEntry(stored, edits);
 return { id, entry, addedAt: "", isEdited: entry !== stored };
}

const search = (entries: readonly VocabularyEntry[], query: string) =>
 searchVocabularyIndex(buildVocabularySearchIndex(entries), query);

/** The matching items, best match first; without a query all of them in their own order. */
function searchItems(items: StoreListItem[], query: string): StoreListItem[] {
 const byEntry = new Map(items.map((item) => [item.entry, item]));
 return search([...byEntry.keys()], query).flatMap((entry) => byEntry.get(entry) ?? []);
}

/** What the learner has done to the shared store, with the store words it is about. */
export type LearnerStoreWords = {
 learnerItems: readonly CustomVocabItem[];
 /** The store words that the learner saved, typed again or edited. */
 learnerEntries: readonly VocabularyEntry[];
 editedIds: readonly string[];
 edits: WordEdits;
 /** Names the learner's own words as the source of a meaning. */
 sourceLabel: string;
};

/**
 * The lists of the store page: a page of the whole store as the server found it, and the learner's
 * own lists, each with its latest word first. The server knows neither the words the learner added
 * nor what they changed, so those that match lead the first page.
 */
export function buildStoreLists({
 query,
 page,
 storeItems,
 storeTotal,
 learnerItems,
 learnerEntries,
 editedIds,
 edits,
 sourceLabel,
}: LearnerStoreWords & {
 query: string;
 page: number;
 /** The server's page for `query`, and how many words it found. */
 storeItems: readonly VocabularyEntry[];
 storeTotal: number;
}) {
 const words = joinLearnerWords(learnerItems, learnerEntries, sourceLabel);
 const added = searchItems(
  words.added.map(({ item: { id, createdAt }, entry }) => ({
   id,
   entry,
   addedAt: createdAt,
   isEdited: false,
  })),
  query,
 );
 const saved = searchItems(
  words.saved.map(({ item, entry }) => storeItem(item.id, entry, edits)),
  query,
 );
 const storedById = new Map(learnerEntries.map((entry) => [entry.id, entry]));
 const editedEntries = editedIds.flatMap((id) => storedById.get(id) ?? []);
 const edited = searchItems(
  editedEntries.map((entry) => storeItem(entry.id, entry, edits)),
  query,
 );
 const foundAsStored = new Set(search(editedEntries, query).map((entry) => entry.id));
 const foundAsEdited = edited.filter((item) => !foundAsStored.has(item.id));

 const isFirstPage = page <= 1;
 return {
  all: {
   items: [
    ...(isFirstPage ? [...added.slice(0, VOCABULARY_PAGE_SIZE), ...foundAsEdited] : []),
    ...storeItems.map((entry) => storeItem(entry.id, entry, edits)),
   ],
   total: storeTotal + added.length + foundAsEdited.length,
   /** The first page leads with so many of the added words; the others are in their own list. */
   hasMoreAdded: isFirstPage && added.length > VOCABULARY_PAGE_SIZE,
  },
  added,
  edited,
  saved,
 };
}
