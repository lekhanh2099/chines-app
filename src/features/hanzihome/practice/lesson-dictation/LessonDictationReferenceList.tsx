"use client";

import { useTranslations } from "next-intl";

import { Typography } from "@/components/ui/display/typography";
import { Card } from "@/components/ui/layout/card";
import {
 HanziText,
 TranslationText,
} from "@/features/hanzihome/components/lesson-overview/hanzi-typography";
import { cn } from "@/lib/utils";

import type { LessonDictationEntryStatus } from "./LessonDictationPlayerBar";
import type { LessonDictationEntry } from "./lesson-dictation-model";

/** The section's text, revealed sentence by sentence as each one is checked. */
export function LessonDictationReferenceList({
 title,
 entries,
 activeIndex,
 statusById,
 scoreById,
}: {
 title: string;
 entries: readonly LessonDictationEntry[];
 activeIndex: number;
 statusById: ReadonlyMap<string, LessonDictationEntryStatus>;
 scoreById: ReadonlyMap<string, number>;
}) {
 const t = useTranslations("Dictation.lesson");
 // Only checked sentences are listed: the numbered chips already show the rest.
 const revealed = entries.flatMap((entry, index) =>
  statusById.get(entry.id)?.checked ? [{ entry, index }] : [],
 );

 return (
  <Card
   variant="section"
   padding="md"
   className="grid min-w-0 content-start gap-3 xl:absolute xl:inset-0 xl:flex xl:flex-col"
  >
   <div className="flex min-w-0 items-baseline justify-between gap-2">
    <Typography as="h3" variant="cardTitle" clamp="one">
     {title}
    </Typography>
    <Typography variant="caption" tone="muted" className="shrink-0 tabular-nums">
     {t("referenceCount", { revealed: revealed.length, total: entries.length })}
    </Typography>
   </div>
   {revealed.length === 0 ? (
    <Typography variant="caption" tone="muted">
     {t("referenceEmpty")}
    </Typography>
   ) : null}
   <ol className="grid min-w-0 content-start gap-2 overflow-y-auto overscroll-contain xl:min-h-0 xl:flex-1">
    {revealed.map(({ entry, index }) => {
     const status = statusById.get(entry.id);
     const active = index === activeIndex;
     const score = scoreById.get(entry.id);
     return (
      <li
       key={entry.id}
       aria-current={active ? "step" : undefined}
       className={cn(
        "grid min-w-0 gap-1 rounded-lg border px-3 py-2",
        active
         ? "border-primary/40 bg-primary/5"
         : status?.checked && !status.perfect
           ? "border-warning/30 bg-warning-subtle"
           : "border-border-default",
       )}
      >
       <div className="flex items-center justify-between gap-2">
        <Typography variant="caption" tone={active ? "accent" : "muted"}>
         {t("sentenceLabel", { number: index + 1 })}
        </Typography>
        {score !== undefined ? (
         <Typography
          variant="caption"
          tone={score === 100 ? "success" : "warning"}
          className="tabular-nums"
         >
          {`${score}%`}
         </Typography>
        ) : null}
       </div>
       <HanziText as="p" size="large" leading="relaxed" wrapping="preWrap">
        {entry.zh}
       </HanziText>
       {entry.vi ? (
        <TranslationText variant="caption" tone="muted" wrapping="preWrap">
         {entry.vi}
        </TranslationText>
       ) : null}
      </li>
     );
    })}
   </ol>
  </Card>
 );
}
