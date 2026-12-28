"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import {
 Check,
 CheckCircle2,
 ClipboardCopy,
 Eye,
 EyeOff,
 Lightbulb,
 RotateCcw,
} from "lucide-react";
import { useTranslations } from "next-intl";

import { Button } from "@/components/ui/actions/button";
import { Typography } from "@/components/ui/display/typography";
import { AnswerInput } from "@/components/ui/forms/answer-input";
import { Card } from "@/components/ui/layout/card";
import { Separator } from "@/components/ui/layout/separator";
import type { ExerciseAnswer } from "@/features/hanzihome/practice/saved-answers/useExerciseAnswers";
import { useRoundState } from "@/features/hanzihome/practice/saved-answers/useRoundState";
import type { IOption } from "@/types/option";
import { filterErrorCorrectionItems, isErrorCorrectionCorrect } from "../model/exam-hub-data";
import {
 type ErrorCorrectionDataset,
 type ErrorCorrectionItem,
 type ExamStudyMode,
 ExamStudyModeSchema,
} from "../model/exam-hub.schema";
import { SessionItemOutcomeSchema, useExamPracticeSession } from "../model/useExamPracticeSession";
import { useExamTextWork } from "../model/useExamTextWork";
import { ExamHighlightedText } from "./ExamHighlightedText";
import { ExamPracticeSessionShell } from "./ExamPracticeSessionShell";
import { ExamPreviousResult, ExamSavedAnswersStrip } from "./ExamSavedAnswersStrip";
import { ExamEmptyResult, ExamSourceLabel } from "./ExamSourceBadge";
import { ExamStudyToolbar } from "./ExamStudyToolbar";

const NO_HINTS: Readonly<Record<string, boolean>> = {};

function ErrorCorrectionCard({
 item,
 index,
 draft,
 previousAnswer,
 isQuickReview,
 isHinted,
 isRevealed,
 showExplanations,
 focusSession = false,
 needsRecheck = false,
 onDraftChange,
 onToggleHint,
 onCheckOrAdvance,
 onToggleReveal,
}: {
 item: ErrorCorrectionItem;
 index: number;
 draft: string;
 previousAnswer?: ExerciseAnswer;
 isQuickReview: boolean;
 isHinted: boolean;
 isRevealed: boolean;
 showExplanations: boolean;
 focusSession?: boolean;
 needsRecheck?: boolean;
 onDraftChange: (id: string, value: string) => void;
 onToggleHint: (id: string) => void;
 onCheckOrAdvance: (item: ErrorCorrectionItem) => void;
 /** Left out in a session, where only a check opens the answer. */
 onToggleReveal?: () => void;
}) {
 const t = useTranslations("ExamHub");
 const inputRef = useRef<HTMLInputElement>(null);
 const hasDraft = draft.trim().length > 0;
 const isExactMatch = isErrorCorrectionCorrect(draft, item);

 useEffect(() => {
  if (focusSession) {
   inputRef.current?.focus();
  }
 }, [focusSession, item.id]);

 return (
  <Card variant="default" padding={focusSession ? "lg" : "md"} className="grid min-w-0 gap-3">
   <div className="flex min-w-0 flex-wrap items-center justify-between gap-2">
    <div className="flex min-w-0 flex-wrap items-center gap-2">
     <Typography as="span" variant="caption" tone="muted" weight="semibold">
      {item.lessonLabel} · {t("errorCorrection.itemLabel", { number: index + 1 })}
     </Typography>
     <Typography as="span" variant="caption" tone="muted">
      ·
     </Typography>
     <ExamSourceLabel source={item.source} />
     {isHinted || isRevealed ? (
      <span
       lang="zh-CN"
       className="rounded-md bg-bg-subtle px-2 py-0.5 font-hanzi text-base font-medium text-text-secondary"
      >
       {item.grammarTag}
      </span>
     ) : null}
     <ExamPreviousResult answer={previousAnswer} />
    </div>

    <div className="flex items-center gap-1">
     {!isQuickReview ? (
      <>
       <Button type="button" variant="ghost" size="compact" onClick={() => onToggleHint(item.id)}>
        <Lightbulb aria-hidden="true" />
        <span>{isHinted ? t("actions.hideHint") : t("actions.showHint")}</span>
       </Button>
       {onToggleReveal ? (
        <Button type="button" variant="ghost" size="compact" onClick={onToggleReveal}>
         {isRevealed ? <EyeOff aria-hidden="true" /> : <Eye aria-hidden="true" />}
         <span>{isRevealed ? t("actions.hideAnswer") : t("actions.showAnswer")}</span>
        </Button>
       ) : null}
      </>
     ) : null}
    </div>
   </div>

   <div className="grid min-w-0 gap-1.5">
    <div className="flex items-center justify-between gap-2">
     <Typography as="div" variant="caption" tone="muted" weight="semibold">
      {t("errorCorrection.originalLabel")}
     </Typography>
     {!isQuickReview ? (
      <Button
       type="button"
       variant="ghost"
       size="compact"
       onClick={() => {
        onDraftChange(item.id, item.plainOriginal);
        inputRef.current?.focus();
       }}
      >
       <ClipboardCopy aria-hidden="true" />
       <span>{t("session.pasteOriginal")}</span>
      </Button>
     ) : null}
    </div>
    {isHinted || isRevealed ? (
     <ExamHighlightedText text={item.originalWithErrorTag} hanzi focus={focusSession} />
    ) : (
     <span
      lang="zh-CN"
      className={
       focusSession
        ? "block font-hanzi text-2xl font-normal leading-10 text-text-primary"
        : "block font-hanzi text-xl font-normal leading-9 text-text-primary"
      }
     >
      {item.plainOriginal}
     </span>
    )}
   </div>

   {!isQuickReview ? (
    <div className="flex min-w-0 flex-wrap items-center gap-1.5 sm:flex-nowrap">
     <AnswerInput
      ref={inputRef}
      density="compact"
      surface="card"
      aria-label={t("errorCorrection.inputLabel")}
      placeholder={t("errorCorrection.inputPlaceholder")}
      value={draft}
      onChange={(event) => onDraftChange(item.id, event.target.value)}
      onKeyDown={(event) => {
       if (event.key === "Enter") {
        event.preventDefault();
        onCheckOrAdvance(item);
       }
      }}
     />
     {focusSession ? (
      <Button
       type="button"
       variant={!isRevealed || needsRecheck ? "default" : "outline"}
       size="compact"
       onClick={() => onCheckOrAdvance(item)}
      >
       <Check aria-hidden="true" />
       <span>
        {!isRevealed
         ? t("session.checkAndReview")
         : needsRecheck
           ? t("session.recheck")
           : t("session.next")}
       </span>
      </Button>
     ) : null}
     {hasDraft ? (
      <Button
       type="button"
       variant="ghost"
       size="compact"
       aria-label={t("actions.resetItem")}
       onClick={() => onDraftChange(item.id, "")}
      >
       <RotateCcw aria-hidden="true" />
      </Button>
     ) : null}
    </div>
   ) : null}

   {isHinted && !isQuickReview ? (
    <div className="grid min-w-0 gap-1 rounded-lg border border-warning/25 bg-warning-subtle/35 p-2.5">
     <Typography as="div" variant="caption" tone="warning" weight="semibold">
      {t("errorCorrection.hintLabel")}
     </Typography>
     <Typography as="p" variant="bodySmall" tone="default">
      {item.errorHint}
     </Typography>
    </div>
   ) : null}

   {isRevealed ? (
    <div className="grid min-w-0 gap-2.5">
     <Separator />
     {hasDraft && !isQuickReview ? (
      <div
       className={
        isExactMatch
         ? "flex items-center gap-2 rounded-lg border border-success/25 bg-success-subtle/35 px-3 py-2 text-success-text"
         : "flex items-center gap-2 rounded-lg border border-border-default bg-surface-muted/60 px-3 py-2 text-text-secondary"
       }
      >
       <CheckCircle2 className="size-4 shrink-0" aria-hidden="true" />
       <Typography as="span" variant="caption" tone="inherit">
        {isExactMatch ? t("errorCorrection.matchedFeedback") : t("errorCorrection.compareFeedback")}
       </Typography>
      </div>
     ) : null}

     <div className="grid min-w-0 gap-1.5">
      <Typography as="div" variant="caption" tone="success" weight="semibold">
       {t("errorCorrection.correctedLabel")}
      </Typography>
      <ExamHighlightedText text={item.correctedWithKwTag} hanzi focus={focusSession} />
     </div>

     <Typography as="p" variant="bodySmall" tone="secondary">
      {item.viMeaning}
     </Typography>

     {showExplanations ? (
      <div className="grid min-w-0 gap-1">
       <Typography as="div" variant="caption" tone="muted" weight="semibold">
        {t("errorCorrection.explanationLabel")}
       </Typography>
       <Typography as="p" variant="bodySmall" tone="default">
        {item.explanation}
       </Typography>
      </div>
     ) : null}
    </div>
   ) : null}
  </Card>
 );
}

export function ErrorCorrectionPanel({
 data,
 mode,
 onModeChange,
 showExplanations,
 onShowExplanationsChange,
}: {
 data: ErrorCorrectionDataset;
 mode: ExamStudyMode;
 onModeChange: (nextMode: ExamStudyMode) => void;
 showExplanations: boolean;
 onShowExplanationsChange: (checked: boolean) => void;
}) {
 const t = useTranslations("ExamHub");
 const [lessonKey, setLessonKey] = useState("all");
 const [source, setSource] = useState("all");
 const [query, setQuery] = useState("");

 const isQuickReview = mode === ExamStudyModeSchema.enum["quick-review"];
 const session = useExamPracticeSession(data.items);
 const work = useExamTextWork({ isSession: session.isActive });
 const { state: hintedIds, update: updateHintedIds } = useRoundState(NO_HINTS, () => NO_HINTS);

 const lessonOptions = useMemo<IOption[]>(() => {
  const seen = new Map<string, string>();
  for (const item of data.items) {
   if (!seen.has(item.lessonKey)) {
    seen.set(item.lessonKey, item.lessonLabel);
   }
  }
  return [
   { value: "all", label: t("filters.lessonAll") },
   ...Array.from(seen.entries()).map(([value, label]) => ({ value, label })),
  ];
 }, [data.items, t]);

 const sourceOptions = useMemo<IOption[]>(
  () => [
   { value: "all", label: t("filters.sourceAll") },
   { value: "review-1-6", label: t("sources.review-1-6") },
   { value: "class-set", label: t("sources.class-set") },
  ],
  [t],
 );

 const filteredItems = useMemo(
  () => filterErrorCorrectionItems(data.items, { lessonKey, source, query }),
  [data.items, lessonKey, source, query],
 );

 const checkItem = (item: ErrorCorrectionItem) => {
  const isCorrect = isErrorCorrectionCorrect(work.draftOf(item.id), item);
  work.check(item.id, isCorrect);
  session.markOutcome(
   item.id,
   isCorrect ? SessionItemOutcomeSchema.enum.correct : SessionItemOutcomeSchema.enum.reviewed,
  );
 };
 const handleCheckOrAdvance = (item: ErrorCorrectionItem) => {
  if (!work.isChecked(item.id)) checkItem(item);
  else if (session.isActive) session.next();
 };
 const toggleHint = (id: string) =>
  updateHintedIds((current) => ({ ...current, [id]: !current[id] }));
 const startAgain = () => {
  work.startAgain();
  updateHintedIds(() => NO_HINTS);
 };

 if (session.isActive) {
  const current = session.currentItem;
  const isRevealed = current !== undefined && work.isOpen(current.id);
  const isChecked = current !== undefined && work.isChecked(current.id);

  return (
   <ExamPracticeSessionShell
    currentIndex={session.currentIndex}
    total={session.stats.total}
    answeredCount={session.stats.answeredCount}
    correctCount={session.stats.correctCount}
    retryCount={session.stats.retryIds.length}
    isCompleted={session.isCompleted}
    canAdvance={isChecked}
    smartHint={isRevealed ? t("session.hintEnterNext") : t("session.hintEnterCheck")}
    showExplanations={showExplanations}
    onShowExplanationsChange={onShowExplanationsChange}
    onPrev={session.prev}
    onNext={session.next}
    onShuffle={session.shuffle}
    onRestart={() => {
     startAgain();
     session.restart();
    }}
    onRetryNeedsReview={() => {
     startAgain();
     session.retryNeedsReview();
    }}
    onExit={session.exit}
   >
    {current ? (
     <ErrorCorrectionCard
      item={current}
      index={session.currentIndex}
      draft={work.draftOf(current.id)}
      isQuickReview={false}
      isHinted={hintedIds[current.id] === true}
      isRevealed={isRevealed}
      showExplanations={showExplanations}
      focusSession
      needsRecheck={isRevealed && !isChecked}
      onDraftChange={work.setDraft}
      onToggleHint={toggleHint}
      onCheckOrAdvance={handleCheckOrAdvance}
     />
    ) : null}
   </ExamPracticeSessionShell>
  );
 }

 return (
  <div className="grid min-w-0 gap-3.5">
   <ExamStudyToolbar
    mode={mode}
    onModeChange={onModeChange}
    showExplanations={showExplanations}
    onShowExplanationsChange={onShowExplanationsChange}
    lessonOptions={lessonOptions}
    lessonKey={lessonKey}
    onLessonChange={setLessonKey}
    sourceOptions={sourceOptions}
    source={source}
    onSourceChange={setSource}
    query={query}
    onQueryChange={setQuery}
    shownCount={filteredItems.length}
    totalCount={data.items.length}
    onResetFilters={() => {
     setLessonKey("all");
     setSource("all");
     setQuery("");
    }}
    onStartPractice={() => {
     startAgain();
     session.start(filteredItems);
    }}
   />

   {isQuickReview ? null : (
    <ExamSavedAnswersStrip
     results={work.results}
     items={filteredItems}
     onContinue={(undoneItems) => {
      startAgain();
      session.start(undoneItems);
     }}
     onRedo={(needsReviewItems) => {
      startAgain();
      work.startBlank(needsReviewItems);
      session.start(needsReviewItems);
     }}
    />
   )}

   {filteredItems.length === 0 ? (
    <ExamEmptyResult />
   ) : (
    <div className="grid min-w-0 gap-3">
     {filteredItems.map((item, idx) => (
      <ErrorCorrectionCard
       key={item.id}
       item={item}
       index={idx}
       draft={work.draftOf(item.id)}
       previousAnswer={isQuickReview ? undefined : work.previousAnswerOf(item.id)}
       isQuickReview={isQuickReview}
       isHinted={isQuickReview || hintedIds[item.id] === true}
       isRevealed={isQuickReview || work.isOpen(item.id)}
       showExplanations={showExplanations}
       onDraftChange={work.setDraft}
       onToggleHint={toggleHint}
       onCheckOrAdvance={handleCheckOrAdvance}
       onToggleReveal={() => (work.isOpen(item.id) ? work.close(item.id) : checkItem(item))}
      />
     ))}
    </div>
   )}
  </div>
 );
}
