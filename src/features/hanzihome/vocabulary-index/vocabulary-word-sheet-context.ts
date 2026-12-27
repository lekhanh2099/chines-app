"use client";

import { createContext, useContext } from "react";

type VocabularyWordSheetControls = {
 /** False outside a list that shows its words in a sheet; there a word opens its own page. */
 isAvailable: boolean;
 /** Shows one word over the current page. */
 openWord: (hanzi: string) => void;
 /** The word on show, empty while the sheet is closed. */
 activeHanzi: string;
};

export const VocabularyWordSheetContext = createContext<VocabularyWordSheetControls>({
 isAvailable: false,
 openWord: () => undefined,
 activeHanzi: "",
});

export function useVocabularyWordSheet() {
 return useContext(VocabularyWordSheetContext);
}
