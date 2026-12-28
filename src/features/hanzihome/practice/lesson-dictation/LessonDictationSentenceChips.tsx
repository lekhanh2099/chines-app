"use client";

import { useTranslations } from "next-intl";

import { Button } from "@/components/ui/actions/button";
import { Typography } from "@/components/ui/display/typography";
import { SavedAnswersNotice } from "@/features/hanzihome/practice/saved-answers/SavedAnswersNotice";
import type { DictationAnswers } from "@/features/hanzihome/practice/saved-answers/useDictationAnswers";
import { cn } from "@/lib/utils";

import type { LessonDictationEntry } from "./lesson-dictation-model";
import { LessonDictationProgress } from "./LessonDictationProgress";

/** One numbered chip per sentence, coloured by its last score. */
export function LessonDictationSentenceChips({
 entries,
 activeIndex,
 scores,
 savedAnswers,
 onSelect,
}: {
 entries: readonly LessonDictationEntry[];
 activeIndex: number;
 scores: ReadonlyMap<string, number>;
 savedAnswers?: Pick<DictationAnswers, "status" | "waitingCount">;
 onSelect: (index: number) => void;
}) {
 const t = useTranslations("Dictation.lesson");

 return (
  <div className="grid min-w-0 gap-2">
   <div className="flex flex-wrap items-center justify-between gap-2 in-data-[room=open]:hidden">
    <div className="flex flex-wrap items-center gap-3">
     <LegendDot className="bg-success" label={t("legendCorrect")} />
     <LegendDot className="bg-warning" label={t("legendMistakes")} />
     <LegendDot className="bg-primary" label={t("legendCurrent")} />
    </div>
    <LessonDictationProgress scores={scores} total={entries.length} savedAnswers={savedAnswers} />
    {savedAnswers ? <SavedAnswersNotice {...savedAnswers} className="basis-full" /> : null}
   </div>
   <div
    role="group"
    aria-label={t("chipsAria")}
    className="flex min-w-0 gap-1.5 max-sm:overflow-x-auto max-sm:pb-1 sm:flex-wrap"
   >
    {entries.map((entry, index) => {
     const score = scores.get(entry.id);
     const active = index === activeIndex;
     return (
      <Button
       key={entry.id}
       type="button"
       size="icon-toolbar"
       aria-current={active ? "step" : undefined}
       aria-label={t("sentenceLabel", { number: index + 1 })}
       variant={
        active ? "default" : score === undefined ? "outline" : score === 100 ? "success" : "warning"
       }
       className="shrink-0 tabular-nums"
       onClick={() => onSelect(index)}
      >
       {index + 1}
      </Button>
     );
    })}
   </div>
  </div>
 );
}

function LegendDot({ className, label }: { className: string; label: string }) {
 return (
  <span className="inline-flex items-center gap-1.5">
   <span aria-hidden="true" className={cn("size-2.5 rounded-full", className)} />
   <Typography as="span" variant="caption" tone="muted">
    {label}
   </Typography>
  </span>
 );
}
