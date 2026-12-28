"use client";

import type { ComponentProps } from "react";

import { DetailSheetLink } from "@/components/layout/workspace/detail-sheet";
import { useStudySheet } from "@/features/hanzihome/study-sheet/study-sheet-context";

import { vocabularyWordHref } from "./vocabulary-index";

/** Opens one word: in the sheet of the page around it, else on the word's own page. */
export function VocabularyWordLink({
 hanzi,
 onOpened,
 ...props
}: Omit<ComponentProps<typeof DetailSheetLink>, "href" | "onOpen"> & {
 hanzi: string;
 onOpened?: () => void;
}) {
 const sheet = useStudySheet();
 const word = hanzi.trim();

 return (
  <DetailSheetLink
   {...props}
   href={vocabularyWordHref(word)}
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
