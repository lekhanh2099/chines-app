"use client";

import { useMemo, useState } from "react";
import { CheckCircle2, Eye, EyeOff, RotateCcw, XCircle } from "lucide-react";
import { useTranslations } from "next-intl";
import { z } from "zod";

import { Button } from "@/components/ui/actions/button";
import { Chip } from "@/components/ui/actions/chip";
import { Typography } from "@/components/ui/display/typography";
import { Card } from "@/components/ui/layout/card";
import { Separator } from "@/components/ui/layout/separator";
import type { ExerciseAnswer } from "@/features/hanzihome/practice/saved-answers/useExerciseAnswers";
import { useRoundState } from "@/features/hanzihome/practice/saved-answers/useRoundState";
import { findTokenOrder } from "@/features/hanzihome/practice/token-order";
import type { IOption } from "@/types/option";
import { filterWordOrderItems, isWordOrderAnswerCorrect } from "../model/exam-hub-data";
import {
 type ExamStudyMode,
 ExamStudyModeSchema,
 type WordOrderDataset,
 type WordOrderItem,
} from "../model/exam-hub.schema";
import { SessionItemOutcomeSchema, useExamPracticeSession } from "../model/useExamPracticeSession";
import { useExamResults } from "../model/useExamResults";
import { ExamTermHighlightText } from "./ExamHighlightedText";
import { ExamPracticeSessionShell } from "./ExamPracticeSessionShell";
import { ExamPreviousResult, ExamSavedAnswersStrip } from "./ExamSavedAnswersStrip";
import { ExamEmptyResult, ExamSourceLabel } from "./ExamSourceBadge";
import { ExamStudyToolbar } from "./ExamStudyToolbar";

const INITIAL_VISIBLE_ITEMS = 25;
const ITEM_PAGE_STEP = 25;

const WordOrderCheckStatusSchema = z.enum(["idle", "correct", "incorrect"]);
type WordOrderCheckStatus = z.infer<typeof WordOrderCheckStatusSchema>;

/** What the learner did with the sentences since the panel opened, by item id. */
type WordOrderWork = {
 selectedIndexMap: Readonly<Record<string, readonly number[]>>;
 statusMap: Readonly<Record<string, WordOrderCheckStatus>>;
 revealedIds: Readonly<Record<string, boolean>>;
};
const NO_WORK: WordOrderWork = { selectedIndexMap: {}, statusMap: {}, revealedIds: {} };

/** A complete sentence is saved; one that is only begun would be lost. */
function keepBegunSentences({ selectedIndexMap, statusMap }: WordOrderWork): WordOrderWork {
 return {
  ...NO_WORK,
  selectedIndexMap: Object.fromEntries(
   Object.entries(selectedIndexMap).filter(
    ([id, indices]) => indices.length > 0 && statusMap[id] === WordOrderCheckStatusSchema.enum.idle,
   ),
  ),
 };
}

function WordOrderCard({
 item,
 index,
 previousAnswer,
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
 previousAnswer?: ExerciseAnswer;
 isQuickReview: boolean;
 showExplanations: boolean;
 selectedIndices: readonly number[];
 checkStatus: WordOrderCheckStatus;
 isRevealed: boolean;
 focusSession?: boolean;
 onSelectChunk: (item: WordOrderItem, chunkIndex: number) => void;
 onRemoveChunk: (item: WordOrderItem, chunkIndex: number) => void;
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
     <ExamPreviousResult answer={previousAnswer} />
    </div>

    <div className="flex items-center gap-1">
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
           onClick={() => onRemoveChunk(item, chunkIdx)}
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
     <Separator />
     <div className="grid min-w-0 gap-1.5">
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
      <div className="grid min-w-0 gap-1">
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
      <div className="grid min-w-0 gap-1">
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

 const isQuickReview = mode === ExamStudyModeSchema.enum["quick-review"];
 const session = useExamPracticeSession(data.items);
 const { shownAnswers, record, ...results } = useExamResults({ isSession: session.isActive });
 const { state: work, update: updateWork } = useRoundState(NO_WORK, keepBegunSentences);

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

 const selectedIndicesOf = (item: WordOrderItem) =>
  work.selectedIndexMap[item.id] ??
  findTokenOrder(item.scrambledChunks, shownAnswers.get(item.id)?.answer.text ?? "");
 const statusOf = (itemId: string) =>
  work.statusMap[itemId] ?? WordOrderCheckStatusSchema.enum.idle;
 const isRevealedItem = (itemId: string) => work.revealedIds[itemId] === true;

 const placeChunks = (itemId: string, indices: readonly number[], status: WordOrderCheckStatus) =>
  updateWork((current) => ({
   ...current,
   selectedIndexMap: { ...current.selectedIndexMap, [itemId]: indices },
   statusMap: { ...current.statusMap, [itemId]: status },
  }));

 const handleSelectChunk = (item: WordOrderItem, chunkIndex: number) => {
  const selected = selectedIndicesOf(item);
  if (selected.includes(chunkIndex)) {
   return;
  }
  const nextIndices = [...selected, chunkIndex];
  if (nextIndices.length < item.scrambledChunks.length) {
   placeChunks(item.id, nextIndices, WordOrderCheckStatusSchema.enum.idle);
   return;
  }

  const assembled = nextIndices
   .map((idx) => item.scrambledChunks[idx])
   .filter((chunk): chunk is string => typeof chunk === "string");
  const isCorrect = isWordOrderAnswerCorrect(assembled, item);
  placeChunks(
   item.id,
   nextIndices,
   isCorrect ? WordOrderCheckStatusSchema.enum.correct : WordOrderCheckStatusSchema.enum.incorrect,
  );
  session.markOutcome(
   item.id,
   isCorrect ? SessionItemOutcomeSchema.enum.correct : SessionItemOutcomeSchema.enum.reviewed,
  );
  const text = assembled.join("");
  // The saved sentence put together again as it was is no new attempt.
  if (text !== shownAnswers.get(item.id)?.answer.text) record(item.id, text, isCorrect);
 };

 const handleRemoveChunk = (item: WordOrderItem, chunkIndex: number) =>
  placeChunks(
   item.id,
   selectedIndicesOf(item).filter((idx) => idx !== chunkIndex),
   WordOrderCheckStatusSchema.enum.idle,
  );

 const handleResetItem = (itemId: string) =>
  placeChunks(itemId, [], WordOrderCheckStatusSchema.enum.idle);

 const handleToggleReveal = (itemId: string) => {
  const willReveal = !isRevealedItem(itemId);
  if (willReveal && session.outcomes[itemId] === undefined) {
   session.markOutcome(itemId, SessionItemOutcomeSchema.enum.reviewed);
  }
  updateWork((current) => ({
   ...current,
   revealedIds: { ...current.revealedIds, [itemId]: willReveal },
  }));
 };

 const startSession = (items: readonly WordOrderItem[]) => {
  updateWork(() => NO_WORK);
  session.start(items);
 };

 if (session.isActive) {
  const current = session.currentItem;
  const status =
   current !== undefined ? statusOf(current.id) : WordOrderCheckStatusSchema.enum.idle;
  const isRevealed = current !== undefined && isRevealedItem(current.id);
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
     updateWork(() => NO_WORK);
     session.restart();
    }}
    onRetryNeedsReview={() => {
     updateWork(() => NO_WORK);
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
      selectedIndices={selectedIndicesOf(current)}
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
    onStartPractice={() => startSession(filteredItems)}
   />

   {isQuickReview ? null : (
    <ExamSavedAnswersStrip
     results={results}
     items={filteredItems}
     onContinue={startSession}
     onRedo={startSession}
    />
   )}

   {filteredItems.length === 0 ? (
    <ExamEmptyResult />
   ) : (
    <div className="grid min-w-0 gap-3">
     {filteredItems.slice(0, visibleCount).map((item, idx) => (
      <WordOrderCard
       key={item.id}
       item={item}
       index={idx}
       previousAnswer={
        isQuickReview || statusOf(item.id) !== WordOrderCheckStatusSchema.enum.idle
         ? undefined
         : shownAnswers.get(item.id)
       }
       isQuickReview={isQuickReview}
       showExplanations={showExplanations}
       selectedIndices={selectedIndicesOf(item)}
       checkStatus={statusOf(item.id)}
       isRevealed={isQuickReview || isRevealedItem(item.id)}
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
