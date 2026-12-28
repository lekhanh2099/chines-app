"use client";

import type { ComponentProps } from "react";

import { Badge } from "@/components/ui/display/badge";
import { Button } from "@/components/ui/actions/button";
import { Card } from "@/components/ui/layout/card";
import { SegmentedControl } from "@/components/ui/forms/segmented-control";
import { Typography } from "@/components/ui/display/typography";
import { AppLoading } from "@/components/ui/feedback/app-loading";
import { ContextualReaderText } from "@/features/hanzihome/components/reading/ContextualReaderText";
import type { LessonDisplayMode } from "@/features/hanzihome/components/lesson-overview/types";
import { cn } from "@/lib/utils";

import { PreviousAnswersSwitch } from "./saved-answers/PreviousAnswersSwitch";
import { SavedAnswersNotice } from "./saved-answers/SavedAnswersNotice";
import type { TranslationAnswers } from "./saved-answers/useTranslationAnswers";
import type { TranslationDirection, TranslationSegment } from "./translation-practice";
import type { TranslationEvaluationCard } from "./TranslationEvaluationCard";

function segmentButtonVariant({
 isActive,
 score,
}: {
 isActive: boolean;
 score: number | null;
}): "active" | "success" | "warning" | "destructive" | "outline" {
 if (isActive) return "active";
 if (score === null) return "outline";
 if (score === 100) return "success";
 if (score >= 70) return "warning";
 return "destructive";
}

export function TranslationSegmentNavigator({
 activeIndex,
 direction,
 segment,
 segments,
 scoreById,
 savedAnswers,
 onDirectionChange,
 onMove,
}: {
 activeIndex: number;
 direction: TranslationDirection;
 segment: TranslationSegment;
 segments: TranslationSegment[];
 /** The last result of every segment that was translated in this direction. */
 scoreById: ReadonlyMap<string, number>;
 savedAnswers?: Pick<TranslationAnswers, "status" | "waitingCount">;
 onDirectionChange: (direction: TranslationDirection) => void;
 onMove: (index: number) => void;
}) {
 const hasSavedAnswers = savedAnswers !== undefined && savedAnswers.status !== "hidden";
 return (
  <Card variant="section" padding="md" className="grid gap-3">
   <div
    className={cn(
     "flex min-w-0 flex-col gap-2.5",
     // The switch needs more room before the controls fit beside the title.
     hasSavedAnswers
      ? "lg:flex-row lg:items-center lg:justify-between"
      : "sm:flex-row sm:items-center sm:justify-between",
    )}
   >
    <div className="flex min-w-0 flex-wrap items-center gap-2">
     <Badge variant="accent" casing="natural">
      Luyện dịch
     </Badge>
     <Typography as="h2" variant="cardTitle" weight="black">
      Luyện dịch hai chiều
     </Typography>
     <Typography variant="caption" tone="muted" className="hidden md:inline">
      {segment.sourceLabel}
     </Typography>
    </div>

    <div className="flex min-w-0 flex-wrap items-center gap-x-3.5 gap-y-1 self-stretch sm:shrink-0 sm:self-auto">
     {hasSavedAnswers ? <PreviousAnswersSwitch /> : null}
     <div className="flex min-w-0 grow items-center gap-2 sm:grow-0">
      <SegmentedControl
       value={direction}
       items={[
        { key: "zh-vi", label: "Trung → Việt" },
        { key: "vi-zh", label: "Việt → Trung" },
       ]}
       onChange={onDirectionChange}
       aria-label="Hướng dịch"
      />
      {savedAnswers?.status === "loading" ? (
       <AppLoading variant="inline" className="shrink-0" />
      ) : (
       <Badge casing="natural" className="shrink-0">
        {scoreById.size}/{segments.length}
       </Badge>
      )}
     </div>
    </div>
   </div>
   {hasSavedAnswers ? <SavedAnswersNotice {...savedAnswers} /> : null}

   <div
    className="flex flex-wrap items-center gap-1.5 border-t border-border-default pt-2.5"
    aria-label="Đoạn dịch"
   >
    <span className="text-xs font-semibold text-foreground-muted">
     Đoạn {segment.order}/{segments.length}:
    </span>
    {segments.map((candidate, index) => {
     const candidateScore = scoreById.get(candidate.id) ?? null;
     const isActive = index === activeIndex;
     return (
      <Button
       key={candidate.id}
       type="button"
       size="compact"
       variant={segmentButtonVariant({ isActive, score: candidateScore })}
       aria-current={isActive ? "step" : undefined}
       aria-label={`Chọn ${candidate.sourceLabel}, đoạn ${candidate.order}`}
       title={`${candidate.sourceLabel} · Đoạn ${candidate.order}${candidateScore !== null ? ` (${candidateScore}%)` : ""}`}
       onClick={() => onMove(index)}
      >
       {candidate.order}
      </Button>
     );
    })}
   </div>
  </Card>
 );
}

export function TranslationSourceCard({
 direction,
 effectiveDisplayMode,
 segment,
 showPinyin,
 sourceAnalysis,
 sourceText,
 onTogglePinyin,
}: {
 direction: TranslationDirection;
 effectiveDisplayMode: LessonDisplayMode;
 segment: TranslationSegment;
 showPinyin: boolean;
 sourceAnalysis: ComponentProps<typeof TranslationEvaluationCard>["referenceAnalysis"];
 sourceText: string;
 onTogglePinyin: () => void;
}) {
 return (
  <Card variant="section" padding="md" className="grid min-w-0 content-start gap-3">
   <div className="flex items-center justify-between gap-2 text-sm text-foreground-muted">
    <div className="flex items-center gap-2">
     <span>Đoạn {segment.order}</span>
     <span>·</span>
     <span>{Array.from(sourceText).length} ký tự</span>
    </div>
    {direction === "zh-vi" ? (
     <div className="flex items-center gap-1.5">
      <Button
       type="button"
       variant={showPinyin ? "active" : "outline"}
       size="compact"
       onClick={onTogglePinyin}
       aria-label={showPinyin ? "Ẩn pinyin" : "Hiện pinyin"}
      >
       Pinyin
      </Button>
     </div>
    ) : null}
   </div>
   {direction === "zh-vi" && sourceAnalysis ? (
    <div className="min-w-0">
     <ContextualReaderText
      analysis={sourceAnalysis}
      displayMode={effectiveDisplayMode}
      showPinyin={showPinyin}
      pinyinPresentation="ruby"
      sourcePinyin={segment.pinyin}
     />
    </div>
   ) : (
    <Typography as="p" variant="body" wrapping="preWrap" leading="relaxed">
     {sourceText}
    </Typography>
   )}
   <Typography as="p" variant="caption" tone="muted">
    Bản dịch tham chiếu sẽ hiện sau khi bạn kiểm tra câu trả lời.
   </Typography>
  </Card>
 );
}

export function TranslationAnswerActions({
 activeIndex,
 checked,
 canCheckAgain,
 draft,
 score,
 segmentCount,
 onCheckAnswer,
 onEditAgain,
 onMove,
}: {
 activeIndex: number;
 /** Whether the draft has its score: checked just now, or saved with it before. */
 checked: boolean;
 canCheckAgain: boolean;
 draft: string;
 score: Parameters<typeof segmentButtonVariant>[0]["score"];
 segmentCount: number;
 onCheckAnswer: () => void;
 onEditAgain: () => void;
 onMove: (index: number) => void;
}) {
 return (
  <div className="flex flex-wrap items-center gap-2">
   {!checked ? (
    <>
     <Button type="button" disabled={!draft.trim()} onClick={onCheckAnswer}>
      Kiểm tra
     </Button>
     {!draft.trim() ? (
      <Button type="button" variant="ghost" onClick={onCheckAnswer}>
       Xem đáp án
      </Button>
     ) : null}
    </>
   ) : score === 100 && activeIndex < segmentCount - 1 ? (
    <>
     <Button type="button" onClick={() => onMove(activeIndex + 1)}>
      Đoạn tiếp theo
     </Button>
     <Button type="button" variant="ghost" onClick={onEditAgain}>
      Sửa lại
     </Button>
    </>
   ) : (
    <>
     <Button type="button" onClick={onEditAgain}>
      Sửa lại
     </Button>
     {canCheckAgain ? (
      <Button type="button" variant="outline" onClick={onCheckAnswer}>
       Kiểm tra lại
      </Button>
     ) : null}
    </>
   )}
   <Button
    type="button"
    variant="outline"
    disabled={activeIndex === 0}
    onClick={() => onMove(activeIndex - 1)}
   >
    Đoạn trước
   </Button>
   <Button
    type="button"
    variant="outline"
    disabled={activeIndex >= segmentCount - 1}
    onClick={() => onMove(activeIndex + 1)}
   >
    Đoạn sau
   </Button>
  </div>
 );
}
