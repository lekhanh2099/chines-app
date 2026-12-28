"use client";

import { createContext, useContext } from "react";
import { z } from "zod";

const studySheetKindSchema = z.enum(["radical", "character", "word"]);

/** One radical by its id, or one character or word by its written form. */
export type StudySheetItem = {
 kind: z.infer<typeof studySheetKindSchema>;
 id: string;
 /** The ids it was listed with, its own included: what comes before and after it. */
 list: readonly string[];
 /** The word whose edit form is open at once; empty to read first. */
 editWordId: string;
};

type StudySheetControls = {
 /** False outside a page that shows its items in a sheet; there a link leads to their address. */
 isAvailable: boolean;
 /** Each of these shows an item over the page, or over the item on show with a way back to it. */
 openRadical: (radicalId: string, list: readonly string[]) => void;
 openCharacter: (hanzi: string, list: readonly string[]) => void;
 openWord: (hanzi: string, editWordId?: string) => void;
 /** Leaves the item on show for the one below it, or for the page. */
 back: () => void;
};

export const StudySheetContext = createContext<StudySheetControls>({
 isAvailable: false,
 openRadical: () => undefined,
 openCharacter: () => undefined,
 openWord: () => undefined,
 back: () => undefined,
});

export function useStudySheet() {
 return useContext(StudySheetContext);
}
