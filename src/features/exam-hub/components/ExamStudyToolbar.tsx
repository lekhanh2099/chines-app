"use client";

import { BookOpenCheck, Play, RotateCcw, Search, Zap } from "lucide-react";
import { useTranslations } from "next-intl";

import { Button } from "@/components/ui/actions/button";
import { Typography } from "@/components/ui/display/typography";
import { Input } from "@/components/ui/forms/input";
import { Label } from "@/components/ui/forms/label";
import { OptionSelect } from "@/components/ui/forms/option-select";
import { SegmentedControl } from "@/components/ui/forms/segmented-control";
import { Switch } from "@/components/ui/forms/switch";
import { Card } from "@/components/ui/layout/card";
import type { IOption } from "@/types/option";
import { type ExamStudyMode, ExamStudyModeSchema } from "../model/exam-hub.schema";

export function ExamStudyToolbar({
 mode,
 onModeChange,
 showExplanations,
 onShowExplanationsChange,
 lessonOptions,
 lessonKey,
 onLessonChange,
 sourceOptions,
 source,
 onSourceChange,
 query,
 onQueryChange,
 shownCount,
 totalCount,
 onResetFilters,
 onStartPractice,
}: {
 mode: ExamStudyMode;
 onModeChange: (nextMode: ExamStudyMode) => void;
 showExplanations: boolean;
 onShowExplanationsChange: (checked: boolean) => void;
 lessonOptions?: IOption[];
 lessonKey?: string;
 onLessonChange?: (nextLesson: string) => void;
 sourceOptions?: IOption[];
 source?: string;
 onSourceChange?: (nextSource: string) => void;
 query: string;
 onQueryChange: (nextQuery: string) => void;
 shownCount: number;
 totalCount: number;
 onResetFilters: () => void;
 onStartPractice?: () => void;
}) {
 const t = useTranslations("ExamHub");
 const hasActiveFilter =
  query.trim().length > 0 ||
  (lessonKey !== undefined && lessonKey !== "all") ||
  (source !== undefined && source !== "all");

 return (
  <Card variant="subtle" padding="sm" className="grid min-w-0 gap-2.5">
   <div className="flex min-w-0 flex-wrap items-center justify-between gap-2.5">
    <div className="flex min-w-0 flex-wrap items-center gap-3">
     {onStartPractice ? (
      <Button
       type="button"
       variant="default"
       size="compact"
       disabled={shownCount === 0}
       onClick={onStartPractice}
      >
       <Play aria-hidden="true" />
       <span>{t("session.startButton", { count: shownCount })}</span>
      </Button>
     ) : null}

     <div className="min-w-0">
      <SegmentedControl
       aria-label={t("modes.ariaLabel")}
       value={mode}
       onChange={onModeChange}
       items={[
        {
         key: ExamStudyModeSchema.enum.practice,
         label: t("modes.practice"),
         icon: BookOpenCheck,
        },
        {
         key: ExamStudyModeSchema.enum["quick-review"],
         label: t("modes.quickReview"),
         icon: Zap,
        },
       ]}
      />
     </div>

     <div className="flex items-center gap-2">
      <Switch
       id="exam-hub-explanations-switch"
       size="sm"
       tone="accent"
       checked={showExplanations}
       onCheckedChange={onShowExplanationsChange}
      />
      <Label htmlFor="exam-hub-explanations-switch" variant="caption" tone="secondary">
       {t("modes.showExplanations")}
      </Label>
     </div>
    </div>

    <div className="flex items-center gap-2">
     <Typography as="span" variant="caption" tone="muted">
      {t("filters.resultCount", { shown: shownCount, total: totalCount })}
     </Typography>
     {hasActiveFilter ? (
      <Button type="button" variant="ghost" size="compact" onClick={onResetFilters}>
       <RotateCcw aria-hidden="true" />
       <span>{t("filters.resetFilters")}</span>
      </Button>
     ) : null}
    </div>
   </div>

   <div className="grid min-w-0 gap-2 sm:grid-cols-2 lg:grid-cols-4">
    {lessonOptions && lessonOptions.length > 0 && onLessonChange ? (
     <div className="min-w-0">
      <OptionSelect
       ariaLabel={t("filters.lessonLabel")}
       value={lessonKey ?? "all"}
       options={lessonOptions}
       onValueChange={onLessonChange}
      />
     </div>
    ) : null}

    {sourceOptions && sourceOptions.length > 0 && onSourceChange ? (
     <div className="min-w-0">
      <OptionSelect
       ariaLabel={t("filters.sourceLabel")}
       value={source ?? "all"}
       options={sourceOptions}
       onValueChange={onSourceChange}
      />
     </div>
    ) : null}

    <div className="relative flex min-w-0 items-center sm:col-span-2">
     <Search
      aria-hidden="true"
      className="pointer-events-none absolute left-3 size-4 text-text-muted"
     />
     <Input
      type="search"
      density="compact"
      surface="card"
      adornment="start"
      aria-label={t("filters.searchLabel")}
      placeholder={t("filters.searchPlaceholder")}
      value={query}
      onChange={(event) => onQueryChange(event.target.value)}
     />
    </div>
   </div>
  </Card>
 );
}
