"use client";

import { useTranslations } from "next-intl";
import { toast } from "sonner";

import type { NewCustomVocabItem } from "@/features/hanzihome/hooks/learning-state-update-model";
import { useLearningState } from "@/features/hanzihome/hooks/useLearningState";
import type { CustomVocabItem } from "@/features/hanzihome/types";

import { isSameWord } from "./learner-words";

/** Deletes a word the learner typed, with a way back while the message about it is on show. */
export function useOwnWordDelete() {
 const t = useTranslations("Inspector.store.form");
 const { removeCustomVocab, restoreCustomVocab } = useLearningState();
 return (item: CustomVocabItem) => {
  removeCustomVocab(item.id);
  toast(t("deleted", { hanzi: item.hanzi }), {
   action: { label: t("undo"), onClick: () => restoreCustomVocab(item) },
  });
 };
}

/** Whether the learner has the word among their own, and what puts it there or takes it out. */
export function useSavedWord(word: NewCustomVocabItem) {
 const { state, toggleCustomVocab } = useLearningState();
 const deleteOwnWord = useOwnWordDelete();
 const saved = (state.settings.customVocab ?? []).find((item) => isSameWord(item, word));
 return {
  isSaved: saved !== undefined,
  toggle: () => {
   // A store word can be saved again; what the learner typed would be gone.
   if (saved && !saved.wordId) deleteOwnWord(saved);
   else toggleCustomVocab(word);
  },
 };
}
