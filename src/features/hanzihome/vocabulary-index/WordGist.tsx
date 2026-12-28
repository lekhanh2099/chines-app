"use client";

import type { ReactNode } from "react";
import { useTranslations } from "next-intl";

import { Typography } from "@/components/ui/display/typography";
import {
 HanziAwareText,
 HanziText,
 PinyinText,
 StudyInstructionText,
} from "@/features/hanzihome/components/lesson-overview/hanzi-typography";

import type { VocabularyEntry } from "./vocabulary-index";

/** A word at a glance: how it is written and read, its first meaning and where that comes from. */
export function WordGist({
 entry,
 linkWord = (word) => word,
 source,
 mark,
 actions,
}: {
 entry: VocabularyEntry;
 /** Puts the written form in a link. */
 linkWord?: (word: ReactNode) => ReactNode;
 /** Stands in for the place the meaning comes from. */
 source?: string;
 /** The state of the word, after its source. */
 mark?: ReactNode;
 /** Buttons beside the reading. */
 actions?: ReactNode;
}) {
 const t = useTranslations("Inspector.store");
 const [place] = entry.occurrences;
 const label = place?.source.label ?? "";
 const otherCount = entry.occurrences.length - 1;

 return (
  <div className="grid min-w-0 content-start gap-1.5">
   <div className="flex min-w-0 items-start gap-2">
    <div className="flex min-w-0 flex-1 flex-wrap items-baseline gap-x-2 gap-y-1">
     {linkWord(
      <HanziText as="span" size="card" tone="primary" weight="black" leading="none">
       {entry.hanzi}
      </HanziText>,
     )}
     {entry.pinyin ? (
      <PinyinText tone="accent" weight="bold">
       {entry.pinyin}
      </PinyinText>
     ) : null}
     {entry.hanViet ? (
      <StudyInstructionText as="span" variant="bodySmall" tone="purple" transform="uppercase">
       {entry.hanViet}
      </StudyInstructionText>
     ) : null}
    </div>
    {actions ? <div className="flex shrink-0 items-center">{actions}</div> : null}
   </div>
   {place ? (
    <HanziAwareText text={place.meaning} variant="bodySmall" tone="default" clamp="two" />
   ) : null}
   <div className="flex min-w-0 flex-wrap items-center gap-x-2.5 gap-y-1">
    <Typography as="span" variant="bodySmall" tone="muted" className="min-w-0">
     {source ??
      (otherCount > 0 ? t("occurrenceSummary", { source: label, count: otherCount }) : label)}
    </Typography>
    {mark}
   </div>
  </div>
 );
}
