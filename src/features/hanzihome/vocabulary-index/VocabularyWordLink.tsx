"use client";

import type { ComponentProps } from "react";

import { DetailSheetLink } from "@/components/layout/workspace/detail-sheet";

import { vocabularyWordHref } from "./vocabulary-index";
import { useVocabularyWordSheet } from "./vocabulary-word-sheet-context";

/** Opens one word: in the sheet of the list around it, else on the word's page. */
export function VocabularyWordLink({
 hanzi,
 onOpened,
 ...props
}: Omit<ComponentProps<typeof DetailSheetLink>, "href" | "onOpen"> & {
 hanzi: string;
 onOpened?: () => void;
}) {
 const sheet = useVocabularyWordSheet();
 const word = hanzi.trim();

 return (
  <DetailSheetLink
   {...props}
   href={vocabularyWordHref(word)}
   aria-current={sheet.activeHanzi === word ? "true" : undefined}
   onOpen={
    sheet.isAvailable
     ? () => {
        sheet.openWord(word);
        onOpened?.();
       }
     : undefined
   }
  />
 );
}
