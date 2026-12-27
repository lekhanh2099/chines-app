"use client";

import type { ComponentProps } from "react";

import { Link } from "@/i18n/navigation";

import { vocabularyWordHref } from "./vocabulary-index";
import { useVocabularyWordSheet } from "./vocabulary-word-sheet-context";

/**
 * Opens one word: in the sheet of the list around it, else on the word's page. The address stays
 * real, so opening it in a new tab works either way.
 */
export function VocabularyWordLink({
 hanzi,
 onOpened,
 ...props
}: Omit<ComponentProps<typeof Link>, "href" | "prefetch" | "onClick"> & {
 hanzi: string;
 onOpened?: () => void;
}) {
 const sheet = useVocabularyWordSheet();
 const word = hanzi.trim();

 return (
  <Link
   {...props}
   href={vocabularyWordHref(word)}
   prefetch={false}
   aria-haspopup={sheet.isAvailable ? "dialog" : undefined}
   aria-current={sheet.activeHanzi === word ? "true" : undefined}
   onClick={(event) => {
    if (!sheet.isAvailable) return;
    if (event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return;
    event.preventDefault();
    sheet.openWord(word);
    onOpened?.();
   }}
  />
 );
}
