import type { CustomVocabItem, UserLearningState } from "@/features/hanzihome/types";
import { isSameWord } from "@/features/hanzihome/vocabulary-index/learner-words";
import type { VocabularyEntry } from "@/features/hanzihome/vocabulary-index/vocabulary-index";

export function applySettingsUpdate(
 current: UserLearningState,
 settings: Partial<UserLearningState["settings"]>,
): UserLearningState {
 return {
  ...current,
  settings: {
   ...current.settings,
   ...settings,
   ...(settings.bookDisplayModes
    ? {
       bookDisplayModes: { ...current.settings.bookDisplayModes, ...settings.bookDisplayModes },
      }
    : {}),
   ...(settings.bookResume
    ? { bookResume: { ...current.settings.bookResume, ...settings.bookResume } }
    : {}),
   ...(settings.bookLastStudiedAt
    ? {
       bookLastStudiedAt: {
        ...current.settings.bookLastStudiedAt,
        ...settings.bookLastStudiedAt,
       },
      }
    : {}),
  },
 };
}

export function applyBookmarkToggle(
 current: UserLearningState,
 scope: keyof UserLearningState["bookmarks"],
 id: string,
): UserLearningState {
 const existing = current.bookmarks[scope] || [];
 const nextItems = existing.includes(id)
  ? existing.filter((item) => item !== id)
  : [...existing, id];

 return {
  ...current,
  bookmarks: { ...current.bookmarks, [scope]: nextItems },
 };
}

/** A word on its way into the learner's own. */
export type NewCustomVocabItem = Omit<CustomVocabItem, "id" | "createdAt">;

const filled = (text = "") => text.trim() || undefined;

function withCustomVocab(
 current: UserLearningState,
 customVocab: CustomVocabItem[],
): UserLearningState {
 return { ...current, settings: { ...current.settings, customVocab } };
}

/** Adds words. One the learner already has keeps its id and place, and takes the text that is new. */
export function applyCustomVocabAdd(
 current: UserLearningState,
 items: readonly NewCustomVocabItem[],
): UserLearningState {
 const words = [...(current.settings.customVocab ?? [])];
 const now = new Date().toISOString();

 for (const [order, item] of items.entries()) {
  const hanzi = item.hanzi.trim();
  const meaning = item.meaning.trim();
  if (!hanzi || !meaning) continue;
  const known = words.find((word) => isSameWord(word, item));
  const word: CustomVocabItem = {
   id: known?.id ?? `custom-vocab-${Date.now()}-${order}-${Math.random().toString(36).slice(2, 7)}`,
   wordId: item.wordId ?? known?.wordId,
   placeId: item.placeId ?? known?.placeId,
   hanzi,
   pinyin: filled(item.pinyin) ?? known?.pinyin ?? "",
   meaning,
   hanviet: filled(item.hanviet) ?? known?.hanviet,
   pos: filled(item.pos) ?? known?.pos,
   note: filled(item.note) ?? known?.note,
   exampleZh: filled(item.exampleZh) ?? known?.exampleZh,
   exampleVi: filled(item.exampleVi) ?? known?.exampleVi,
   sourceLabel: filled(item.sourceLabel) ?? known?.sourceLabel,
   createdAt: known?.createdAt ?? now,
  };
  if (known) words[words.indexOf(known)] = word;
  else words.push(word);
 }

 return withCustomVocab(current, words);
}

/** Changes one word; it keeps its text where the written form or the meaning is left empty. */
export function applyCustomVocabUpdate(
 current: UserLearningState,
 id: string,
 patch: Partial<NewCustomVocabItem>,
): UserLearningState {
 const words = (current.settings.customVocab ?? []).map((word): CustomVocabItem => {
  if (word.id !== id) return word;
  const next = { ...word, ...patch };
  return {
   ...next,
   hanzi: filled(next.hanzi) ?? word.hanzi,
   pinyin: next.pinyin.trim(),
   meaning: filled(next.meaning) ?? word.meaning,
   hanviet: filled(next.hanviet),
   pos: filled(next.pos),
   note: filled(next.note),
   exampleZh: filled(next.exampleZh),
   exampleVi: filled(next.exampleVi),
  };
 });
 return withCustomVocab(current, words);
}

export function applyCustomVocabRemove(current: UserLearningState, id: string): UserLearningState {
 return withCustomVocab(
  current,
  (current.settings.customVocab ?? []).filter((word) => word.id !== id),
 );
}

/** Puts a removed word back where it was: the words are in the order they were added. */
export function applyCustomVocabRestore(
 current: UserLearningState,
 item: CustomVocabItem,
): UserLearningState {
 return withCustomVocab(
  current,
  [...(current.settings.customVocab ?? []), item].sort((left, right) =>
   left.createdAt.localeCompare(right.createdAt),
  ),
 );
}

/** Saves a word, or takes it out again when the learner already has it. */
export function applyCustomVocabToggle(
 current: UserLearningState,
 item: NewCustomVocabItem,
): UserLearningState {
 if (!item.hanzi.trim()) return current;
 const words = current.settings.customVocab ?? [];
 const others = words.filter((word) => !isSameWord(word, item));
 return others.length < words.length
  ? withCustomVocab(current, others)
  : applyCustomVocabAdd(current, [{ ...item, meaning: item.meaning.trim() || item.hanzi }]);
}

/** A store word as the learner wrote it in the edit form. */
export type WordDraft = {
 pinyin: string;
 hanViet: string;
 /** By the id of the place, or of the learner's own item where they typed the word themselves. */
 meanings: ReadonlyMap<string, string>;
};

/**
 * Keeps what the learner wrote in place of the store. Text that is empty or reads as the store has
 * it is no edit: there the word goes on following the store.
 */
export function applyWordEdit(
 current: UserLearningState,
 entry: Pick<VocabularyEntry, "id" | "pinyin" | "hanViet" | "occurrences">,
 draft: WordDraft,
): UserLearningState {
 const editedAt = new Date().toISOString();
 const changed = (text: string, stored: string) =>
  text.trim() === stored ? undefined : filled(text);

 const { [entry.id]: known, ...wordEdits } = current.settings.wordEdits ?? {};
 const pinyin = changed(draft.pinyin, entry.pinyin);
 const hanviet = changed(draft.hanViet, entry.hanViet);
 if (pinyin ?? hanviet) {
  const isKnown = known?.pinyin === pinyin && known?.hanviet === hanviet;
  wordEdits[entry.id] = { pinyin, hanviet, editedAt: isKnown ? known.editedAt : editedAt };
 }

 const places = new Map(entry.occurrences.map((occurrence) => [occurrence.id, occurrence]));
 const meaningEdits = Object.fromEntries(
  Object.entries(current.settings.meaningEdits ?? {}).filter(([placeId]) => !places.has(placeId)),
 );
 for (const [placeId, { wordId, meaning: stored }] of places) {
  const meaning = changed(draft.meanings.get(placeId) ?? "", stored);
  if (!meaning) continue;
  const previous = current.settings.meaningEdits?.[placeId];
  meaningEdits[placeId] = previous?.meaning === meaning ? previous : { wordId, meaning, editedAt };
 }

 // The form writes the word for every place, so a reading picked at one place gives way to it.
 const placePinyinEdits =
  pinyin === known?.pinyin
   ? current.settings.placePinyinEdits
   : Object.fromEntries(
      Object.entries(current.settings.placePinyinEdits ?? {}).filter(
       ([, { wordId }]) => wordId !== entry.id,
      ),
     );
 const edited = {
  ...current,
  settings: {
   ...current.settings,
   wordEdits,
   meaningEdits,
   ...(placePinyinEdits ? { placePinyinEdits } : {}),
  },
 };
 const own = current.settings.customVocab ?? [];
 if (!own.some((item) => draft.meanings.has(item.id))) return edited;
 return withCustomVocab(
  edited,
  own.map((item) => ({ ...item, meaning: filled(draft.meanings.get(item.id)) ?? item.meaning })),
 );
}

type Settings = UserLearningState["settings"];
type ReadingEdit = NonNullable<Settings["readingEdits"]>[string];
type PlacePinyinEdit = NonNullable<Settings["placePinyinEdits"]>[string];

/** Keeps how characters of a text read; `key` and `edit` come from `readingEditOf`. */
export function applyReadingEdit(
 current: UserLearningState,
 key: string,
 edit: ReadingEdit,
): UserLearningState {
 const readingEdits = { ...current.settings.readingEdits, [key]: edit };
 return { ...current, settings: { ...current.settings, readingEdits } };
}

/** Keeps how the word of one content row reads there; other rows of the word stay as they are. */
export function applyPlacePinyinEdit(
 current: UserLearningState,
 placeId: string,
 edit: Omit<PlacePinyinEdit, "editedAt">,
): UserLearningState {
 const placePinyinEdits = {
  ...current.settings.placePinyinEdits,
  [placeId]: { ...edit, editedAt: new Date().toISOString() },
 };
 return { ...current, settings: { ...current.settings, placePinyinEdits } };
}

/** Takes back a corrected reading, by the key of its text or the id of its row. */
export function applyReadingRemove(current: UserLearningState, id: string): UserLearningState {
 const without = <Edit>(edits: Record<string, Edit> = {}) =>
  Object.fromEntries(Object.entries(edits).filter(([key]) => key !== id));
 const readingEdits = without(current.settings.readingEdits);
 const placePinyinEdits = without(current.settings.placePinyinEdits);
 return { ...current, settings: { ...current.settings, readingEdits, placePinyinEdits } };
}
