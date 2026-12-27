"use client";

import { useState } from "react";
import { ArrowRight, Layers } from "lucide-react";
import { useTranslations } from "next-intl";

import { DetailHint } from "@/features/hanzihome/components/DetailHint";

import { useIsReusedVocabularyWord } from "./useVocabularyWords";
import { vocabularyWordHref } from "./vocabulary-index";
import { useVocabularyWordSheet } from "./vocabulary-word-sheet-context";
import { VocabularyWordLink } from "./VocabularyWordLink";
import { WordOccurrenceList } from "./WordOccurrenceList";

const previewOccurrenceCount = 5;

/**
 * A marker beside a word the learner has also met elsewhere. Hover (or tap on
 * touch) lists the meaning it carries in each place; pressing it opens the word. Renders nothing for a word that occurs only once.
 */
export function WordOccurrencesHint({ hanzi }: { hanzi: string }) {
 const t = useTranslations("Inspector.store");
 const [open, setOpen] = useState(false);
 const sheet = useVocabularyWordSheet();
 const reused = useIsReusedVocabularyWord(hanzi);
 if (!reused) return null;
 const href = vocabularyWordHref(hanzi.trim());

 return (
  <DetailHint
   href={href}
   label={t("reuseHintAria", { hanzi })}
   open={open}
   onOpenChange={setOpen}
   onOpenDetail={sheet.isAvailable ? () => sheet.openWord(hanzi) : undefined}
   icon={<Layers />}
  >
   <WordOccurrenceList hanzi={hanzi} enabled={open} limit={previewOccurrenceCount} />
   <VocabularyWordLink
    hanzi={hanzi}
    onOpened={() => setOpen(false)}
    className="flex items-center gap-1 text-sm font-bold text-primary"
   >
    {t("openWord", { hanzi })}
    <ArrowRight className="size-3.5" />
   </VocabularyWordLink>
  </DetailHint>
 );
}
