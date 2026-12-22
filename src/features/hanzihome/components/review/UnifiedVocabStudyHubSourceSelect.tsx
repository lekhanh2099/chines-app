"use client";

import type { ComponentProps } from "react";
import { useTranslations } from "next-intl";

import {
 Select,
 SelectContent,
 SelectGroup,
 SelectItem,
 SelectTrigger,
 SelectValue,
} from "@/components/ui/forms/select";
import type { useVocabStudyHubDeck } from "./useVocabStudyHubDeck";
import { parseSourceMode } from "./vocab-hub-model";

type VocabStudyHubDeck = ReturnType<typeof useVocabStudyHubDeck>;

/** Picks the hub's word source: bookmarked lessons, IT quick study, private vault or any lesson. */
export function VocabHubSourceSelect({
 deck,
 size = "compact",
 className,
}: {
 deck: VocabStudyHubDeck;
 size?: ComponentProps<typeof SelectTrigger>["size"];
 className?: string;
}) {
 const t = useTranslations("BusinessChinese.vocabHub");
 const labels = {
  "bookmarked-lessons": t("workspace.sourceBookmarked", { count: deck.totalBookmarkedLessons }),
  "it-quick": t("workspace.sourceIt", { count: deck.itCorpus.meta.vocabCount }),
  "custom-vault": t("workspace.sourceCustom", { count: deck.customVocabItems.length }),
  lessons: t("anyLesson.source"),
 } satisfies Record<VocabStudyHubDeck["sourceMode"], string>;

 return (
  <Select
   value={deck.sourceMode}
   onValueChange={(value) => deck.setUserSelectedSource(parseSourceMode(value))}
  >
   <SelectTrigger size={size} aria-label={t("workspace.sourceSelect")} className={className}>
    <SelectValue placeholder={labels[deck.sourceMode]}>{labels[deck.sourceMode]}</SelectValue>
   </SelectTrigger>
   <SelectContent align="end">
    <SelectGroup>
     <SelectItem value="bookmarked-lessons">{labels["bookmarked-lessons"]}</SelectItem>
     <SelectItem value="it-quick">{labels["it-quick"]}</SelectItem>
     <SelectItem value="custom-vault">{labels["custom-vault"]}</SelectItem>
     <SelectItem value="lessons">{labels.lessons}</SelectItem>
    </SelectGroup>
   </SelectContent>
  </Select>
 );
}
