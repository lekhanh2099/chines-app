"use client";

import { useMemo } from "react";
import { useTranslations } from "next-intl";

import {
 useLearningSettings,
 useLearningState,
 useWordEdits,
} from "@/features/hanzihome/hooks/useLearningState";
import type { CustomVocabItem } from "@/features/hanzihome/types";

import { editedWordIds, learnerReadings } from "./learner-words";
import type { LearnerStoreWords } from "./store-lists";
import type { VocabularyWordEntry } from "./vocabulary-index";
import { useVocabularyEntries, useVocabularyWord } from "./useVocabularyWords";

/** The readings of `hanzi` in the store together with what the learner added and changed. */
export function useLearnerReadings(hanzi: string, entries: readonly VocabularyWordEntry[]) {
 const t = useTranslations("Inspector.store");
 const settings = useLearningSettings();
 const ownWords = t("ownWords");
 return useMemo(
  () => learnerReadings(hanzi, entries, settings.customVocab ?? [], settings, ownWords),
  [entries, hanzi, ownWords, settings],
 );
}

const noEntries: VocabularyWordEntry[] = [];

/** One written form as the learner has it, loaded on demand. */
export function useLearnerWord(hanzi: string, enabled: boolean) {
 const word = useVocabularyWord(hanzi, enabled);
 const readings = useLearnerReadings(hanzi, word.data?.entries ?? noEntries);
 return {
  // Until the store has answered, a word that the learner typed again would pass for their own.
  readings: word.isPending ? [] : readings,
  characters: word.data?.characters ?? [],
  isPending: word.isPending,
  isError: word.isError,
  refetch: word.refetch,
 };
}

const noItems: CustomVocabItem[] = [];
const noWords = { ids: [], forms: [] };

/**
 * The words the learner added and saved, the store words they edited (the latest first) and the
 * store entries of all of them. The store is only asked for those entries while `enabled`.
 */
export function useLearnerWords(enabled: boolean) {
 const { state, isLoading } = useLearningState();
 const items = state.settings.customVocab ?? noItems;
 const editedIds = useMemo(() => editedWordIds(state.settings), [state.settings]);
 const store = useVocabularyEntries(
  enabled
   ? {
      // The oldest come first, so that a new word only changes the last request.
      ids: [...items.flatMap((item) => item.wordId ?? []), ...editedIds.toReversed()],
      forms: items.filter((item) => !item.wordId).map((item) => item.hanzi),
     }
   : noWords,
 );
 return { ...store, items, editedIds, isLoading: isLoading || store.isLoading };
}

/** What the learner has done to the shared store, ready to be laid over a list of its words. */
export function useLearnerStoreWords(enabled: boolean) {
 const t = useTranslations("Inspector.store");
 const sourceLabel = t("ownWords");
 const edits = useWordEdits();
 const { items, entries, editedIds, ...request } = useLearnerWords(enabled);
 const learner = useMemo<LearnerStoreWords>(
  () => ({ learnerItems: items, learnerEntries: entries, editedIds, edits, sourceLabel }),
  [editedIds, edits, entries, items, sourceLabel],
 );
 return { ...request, learner };
}
