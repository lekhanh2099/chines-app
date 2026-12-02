"use client";

import { useMemo, useState } from "react";
import { CheckCircle2, Eye, EyeOff, RotateCcw, XCircle } from "lucide-react";
import { useTranslations } from "next-intl";
import { z } from "zod";

import { Button } from "@/components/ui/actions/button";
import { Chip } from "@/components/ui/actions/chip";
import { Typography } from "@/components/ui/display/typography";
import { Card } from "@/components/ui/layout/card";
import { MandarinSpeakButton } from "@/features/hanzihome/listening/MandarinSpeakButton";
import type { IOption } from "@/types/option";
import { filterWordOrderItems, isWordOrderAnswerCorrect } from "../model/exam-hub-data";
import {
 type ExamStudyMode,
 ExamStudyModeSchema,
 type WordOrderDataset,
 type WordOrderItem,
} from "../model/exam-hub.schema";
import { SessionItemOutcomeSchema, useExamPracticeSession } from "../model/useExamPracticeSession";
import { ExamTermHighlightText } from "./ExamHighlightedText";
import { ExamPracticeSessionShell } from "./ExamPracticeSessionShell";
import { ExamEmptyResult, ExamSourceLabel } from "./ExamSourceBadge";
import { ExamStudyToolbar } from "./ExamStudyToolbar";

const INITIAL_VISIBLE_ITEMS = 25;
const ITEM_PAGE_STEP = 25;

const WordOrderCheckStatusSchema = z.enum(["idle", "correct", "incorrect"]);
type WordOrderCheckStatus = z.infer<typeof WordOrderCheckStatusSchema>;

function WordOrderCard({
 item,
 index,
 isQuickReview,
 showExplanations,
 selectedIndices,
 checkStatus,
 isRevealed,
 focusSession = false,
 onSelectChunk,
 onRemoveChunk,
 onResetItem,
 onToggleReveal,
}: {
 item: WordOrderItem;
 index: number;
 isQuickReview: boolean;
 showExplanations: boolean;
 selectedIndices: readonly number[];
 checkStatus: WordOrderCheckStatus;
 isRevealed: boolean;
 focusSession?: boolean;
 onSelectChunk: (item: WordOrderItem, chunkIndex: number) => void;
 onRemoveChunk: (itemId: string, chunkIndex: number) => void;
 onResetItem: (itemId: string) => void;
 onToggleReveal: (itemId: string) => void;
}) {
 const t = useTranslations("ExamHub");
 const isCorrect = checkStatus === WordOrderCheckStatusSchema.enum.correct;
 const isIncorrect = checkStatus === WordOrderCheckStatusSchema.enum.incorrect;

 return (
  <Card variant="default" padding={focusSession ? "lg" : "md"} className="grid min-w-0 gap-3">
   <div className="flex min-w-0 flex-wrap items-center justify-between gap-2">
    <div className="flex min-w-0 flex-wrap items-center gap-2">
     <Typography as="span" variant="caption" tone="muted" weight="semibold">
      {item.lessonLabel} · {t("wordOrder.itemLabel", { number: index + 1 })}
     </Typography>
     <Typography as="span" variant="caption" tone="muted">
      ·
     </Typography>
     <ExamSourceLabel source={item.source} />
     <span
      lang="zh-CN"
      className="rounded-md bg-bg-subtle px-2 py-0.5 font-hanzi text-base font-medium text-text-secondary"
     >
      {item.tag}
     </span>
    </div>

    <div className="flex items-center gap-1">
     {isRevealed || isCorrect ? <MandarinSpeakButton text={item.answer} /> : null}
     {!isQuickReview && selectedIndices.length > 0 ? (
      <Button type="button" variant="ghost" size="compact" onClick={() => onResetItem(item.id)}>
       <RotateCcw aria-hidden="true" />
       <span>{t("actions.resetItem")}</span>
      </Button>
     ) : null}
     {!isQuickReview ? (
      <Button type="button" variant="ghost" size="compact" onClick={() => onToggleReveal(item.id)}>
       {isRevealed ? <EyeOff aria-hidden="true" /> : <Eye aria-hidden="true" />}
       <span>
        {isRevealed
         ? t("actions.hideAnswer")
         : focusSession
           ? t("session.revealFix")
           : t("actions.showAnswer")}
       </span>
      </Button>
     ) : null}
    </div>
   </div>

   {!isQuickReview ? (
    <div className="grid min-w-0 gap-3">
     <div className="grid min-w-0 gap-1.5 rounded-lg border border-border-default bg-surface-muted/40 p-3.5">
      {selectedIndices.length === 0 ? (
       <Typography as="p" variant="bodySmall" tone="muted">
        {t("wordOrder.answerZoneEmpty")}
       </Typography>
      ) : (
       <div className="flex min-w-0 flex-wrap items-center gap-2">
        {selectedIndices.map((chunkIdx) => {
         const chunk = item.scrambledChunks[chunkIdx];
         if (chunk === undefined) {
          return null;
         }
         const placedVariant = isCorrect ? "success" : isIncorrect ? "danger" : "default";
         return (
          <Chip
           key={`${item.id}-sel-${chunkIdx}`}
           variant={placedVariant}
           size="lg"
           aria-label={t("wordOrder.removeChunkAria", { chunk })}
           onClick={() => onRemoveChunk(item.id, chunkIdx)}
          >
           <span lang="zh-CN" className="font-hanzi text-lg font-normal">
            {chunk}
           </span>
          </Chip>
         );
        })}
       </div>
      )}
     </div>

     <div className="flex min-w-0 flex-wrap items-center gap-2">
      {item.scrambledChunks.map((chunk, chunkIdx) => {
       const isUsed = selectedIndices.includes(chunkIdx);
       return (
        <Chip
         key={`${item.id}-pool-${chunkIdx}`}
         variant="default"
         size="lg"
         disabled={isUsed}
         aria-label={t("wordOrder.addChunkAria", { chunk })}
         onClick={() => onSelectChunk(item, chunkIdx)}
        >
         <span lang="zh-CN" className="font-hanzi text-lg font-normal text-text-primary">
          {chunk}
         </span>
        </Chip>
       );
      })}
     </div>

     {isCorrect ? (
      <div className="flex items-center gap-2 rounded-lg border border-success/25 bg-success-subtle/35 px-3 py-2 text-success-text">
       <CheckCircle2 className="size-4 shrink-0" aria-hidden="true" />
       <Typography as="span" variant="caption" tone="inherit">
        {t("wordOrder.correctFeedback")}
       </Typography>
      </div>
     ) : null}

     {isIncorrect ? (
      <div className="flex items-center gap-2 rounded-lg border border-danger/25 bg-danger-subtle/35 px-3 py-2 text-danger-text">
       <XCircle className="size-4 shrink-0" aria-hidden="true" />
       <Typography as="span" variant="caption" tone="inherit">
        {t("wordOrder.incorrectFeedback")}
       </Typography>
      </div>
     ) : null}
    </div>
   ) : (
    <div className="flex min-w-0 flex-wrap items-center gap-2">
     {item.scrambledChunks.map((chunk, chunkIdx) => (
      <span
       key={`${item.id}-preview-${chunkIdx}`}
       lang="zh-CN"
       className="rounded-md border border-border-default bg-surface-muted/50 px-2.5 py-1 font-hanzi text-lg text-text-secondary"
      >
       {chunk}
      </span>
     ))}
    </div>
   )}

   {isRevealed || isCorrect ? (
    <div className="grid min-w-0 gap-2.5">
     <div className="grid min-w-0 gap-1.5 rounded-lg border border-border-default bg-surface-muted/60 p-3">
      <Typography as="div" variant="caption" tone="success" weight="semibold">
       {t("wordOrder.standardAnswerLabel")}
      </Typography>
      <ExamTermHighlightText
       text={item.answer}
       terms={item.highlightTerms}
       hanzi
       focus={focusSession}
      />
     </div>

     {item.altAnswers.length > 0 ? (
      <div className="grid min-w-0 gap-1 rounded-lg border border-border-default bg-surface-muted/40 p-2.5">
       <Typography as="div" variant="caption" tone="muted" weight="semibold">
        {t("wordOrder.altAnswersLabel")}
       </Typography>
       {item.altAnswers.map((alt, altIdx) => (
        <ExamTermHighlightText
         key={`${item.id}-alt-${altIdx}`}
         text={alt}
         terms={item.highlightTerms}
         hanzi
        />
       ))}
      </div>
     ) : null}

     <Typography as="p" variant="bodySmall" tone="secondary">
      {item.viMeaning}
     </Typography>

     {showExplanations ? (
      <div className="grid min-w-0 gap-1 rounded-lg border border-border-default bg-surface-muted/40 p-3">
       <Typography as="div" variant="caption" tone="muted" weight="semibold">
        {t("wordOrder.structureTipLabel")}
       </Typography>
       <Typography as="p" variant="bodySmall" tone="default">
        {item.structureTip}
       </Typography>
      </div>
     ) : null}
    </div>
   ) : null}
  </Card>
 );
}

export function WordOrderPanel({
 data,
 mode,
 onModeChange,
 showExplanations,
 onShowExplanationsChange,
}: {
 data: WordOrderDataset;
 mode: ExamStudyMode;
 onModeChange: (nextMode: ExamStudyMode) => void;
 showExplanations: boolean;
 onShowExplanationsChange: (checked: boolean) => void;
}) {
 const t = useTranslations("ExamHub");
 const [lessonKey, setLessonKey] = useState("all");
 const [source, setSource] = useState("all");
 const [query, setQuery] = useState("");
 const [visibleCount, setVisibleCount] = useState(INITIAL_VISIBLE_ITEMS);
 const [selectedIndexMap, setSelectedIndexMap] = useState<Record<string, number[]>>({});
 const [statusMap, setStatusMap] = useState<Record<string, WordOrderCheckStatus>>({});
 const [revealedIds, setRevealedIds] = useState<Record<string, boolean>>({});

 const isQuickReview = mode === ExamStudyModeSchema.enum["quick-review"];
 const session = useExamPracticeSession(data.items);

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
   { value: "class-set", label: t("sources.class-set") },
   { value: "textbook-practice", label: t("sources.textbook-practice") },
  ],
  [t],
 );

 const filteredItems = useMemo(
  () => filterWordOrderItems(data.items, { lessonKey, source, query }),
  [data.items, lessonKey, source, query],
 );

 const handleSelectChunk = (item: WordOrderItem, chunkIndex: number) => {
  const current = selectedIndexMap[item.id] ?? [];
  if (current.includes(chunkIndex)) {
   return;
  }
  const nextIndices = [...current, chunkIndex];
  setSelectedIndexMap((prev) => ({ ...prev, [item.id]: nextIndices }));

  if (nextIndices.length === item.scrambledChunks.length) {
   const assembled = nextIndices
    .map((idx) => item.scrambledChunks[idx])
    .filter((chunk): chunk is string => typeof chunk === "string");
   const ok = isWordOrderAnswerCorrect(assembled, item);
   setStatusMap((prev) => ({
    ...prev,
    [item.id]: ok
     ? WordOrderCheckStatusSchema.enum.correct
     : WordOrderCheckStatusSchema.enum.incorrect,
   }));
   session.markOutcome(
    item.id,
    ok ? SessionItemOutcomeSchema.enum.correct : SessionItemOutcomeSchema.enum.reviewed,
   );
  } else {
   setStatusMap((prev) => ({ ...prev, [item.id]: WordOrderCheckStatusSchema.enum.idle }));
  }
 };

 const handleRemoveChunk = (itemId: string, chunkIndex: number) => {
  setSelectedIndexMap((prev) => {
   const current = prev[itemId] ?? [];
   return { ...prev, [itemId]: current.filter((idx) => idx !== chunkIndex) };
  });
  setStatusMap((prev) => ({ ...prev, [itemId]: WordOrderCheckStatusSchema.enum.idle }));
 };

 const handleResetItem = (itemId: string) => {
  setSelectedIndexMap((prev) => ({ ...prev, [itemId]: [] }));
  setStatusMap((prev) => ({ ...prev, [itemId]: WordOrderCheckStatusSchema.enum.idle }));
 };

 const handleToggleReveal = (itemId: string) => {
  setRevealedIds((prev) => {
   const nextVal = !prev[itemId];
   if (nextVal && session.outcomes[itemId] === undefined) {
    session.markOutcome(itemId, SessionItemOutcomeSchema.enum.reviewed);
   }
   return { ...prev, [itemId]: nextVal };
  });
 };

 const resetSessionLocalState = () => {
  setSelectedIndexMap({});
  setStatusMap({});
  setRevealedIds({});
 };

 if (session.isActive) {
  const current = session.currentItem;
  const status =
   current !== undefined
    ? (statusMap[current.id] ?? WordOrderCheckStatusSchema.enum.idle)
    : WordOrderCheckStatusSchema.enum.idle;
  const isRevealed = current !== undefined && revealedIds[current.id] === true;
  const canAdvance = status === WordOrderCheckStatusSchema.enum.correct || isRevealed;

  return (
   <ExamPracticeSessionShell
    currentIndex={session.currentIndex}
    total={session.stats.total}
    answeredCount={session.stats.answeredCount}
    correctCount={session.stats.correctCount}
    retryCount={session.stats.retryIds.length}
    isCompleted={session.isCompleted}
    canAdvance={canAdvance}
    smartHint={canAdvance ? t("session.hintPressNext") : t("session.hintWordOrderAuto")}
    showExplanations={showExplanations}
    onShowExplanationsChange={onShowExplanationsChange}
    onPrev={session.prev}
    onNext={session.next}
    onShuffle={session.shuffle}
    onRestart={() => {
     resetSessionLocalState();
     session.restart();
    }}
    onRetryNeedsReview={() => {
     resetSessionLocalState();
     session.retryNeedsReview();
    }}
    onExit={session.exit}
   >
    {current ? (
     <WordOrderCard
      item={current}
      index={session.currentIndex}
      isQuickReview={false}
      showExplanations={showExplanations}
      selectedIndices={selectedIndexMap[current.id] ?? []}
      checkStatus={status}
      isRevealed={isRevealed}
      focusSession
      onSelectChunk={handleSelectChunk}
      onRemoveChunk={handleRemoveChunk}
      onResetItem={handleResetItem}
      onToggleReveal={handleToggleReveal}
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
    onLessonChange={(next) => {
     setLessonKey(next);
     setVisibleCount(INITIAL_VISIBLE_ITEMS);
    }}
    sourceOptions={sourceOptions}
    source={source}
    onSourceChange={(next) => {
     setSource(next);
     setVisibleCount(INITIAL_VISIBLE_ITEMS);
    }}
    query={query}
    onQueryChange={(next) => {
     setQuery(next);
     setVisibleCount(INITIAL_VISIBLE_ITEMS);
    }}
    shownCount={filteredItems.length}
    totalCount={data.items.length}
    onResetFilters={() => {
     setLessonKey("all");
     setSource("all");
     setQuery("");
     setVisibleCount(INITIAL_VISIBLE_ITEMS);
    }}
    onStartPractice={() => {
     resetSessionLocalState();
     session.start(filteredItems);
    }}
   />

   {filteredItems.length === 0 ? (
    <ExamEmptyResult />
   ) : (
    <div className="grid min-w-0 gap-3">
     {filteredItems.slice(0, visibleCount).map((item, idx) => (
      <WordOrderCard
       key={item.id}
       item={item}
       index={idx}
       isQuickReview={isQuickReview}
       showExplanations={showExplanations}
       selectedIndices={selectedIndexMap[item.id] ?? []}
       checkStatus={statusMap[item.id] ?? WordOrderCheckStatusSchema.enum.idle}
       isRevealed={isQuickReview || revealedIds[item.id] === true}
       onSelectChunk={handleSelectChunk}
       onRemoveChunk={handleRemoveChunk}
       onResetItem={handleResetItem}
       onToggleReveal={handleToggleReveal}
      />
     ))}
     {filteredItems.length > visibleCount ? (
      <div className="flex flex-wrap items-center justify-center gap-2 pt-1">
       <Button
        type="button"
        variant="outline"
        size="compact"
        onClick={() => setVisibleCount((prev) => prev + ITEM_PAGE_STEP)}
       >
        {t("actions.showMore", {
         count: Math.min(ITEM_PAGE_STEP, filteredItems.length - visibleCount),
        })}
       </Button>
       <Button
        type="button"
        variant="ghost"
        size="compact"
        onClick={() => setVisibleCount(filteredItems.length)}
       >
        {t("actions.showAll", { count: filteredItems.length })}
       </Button>
      </div>
     ) : null}
    </div>
   )}
  </div>
 );
}
