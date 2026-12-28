"use client";

import { useMemo, useState } from "react";
import { Eye, EyeOff, FileText, Languages } from "lucide-react";
import { useTranslations } from "next-intl";
import { z } from "zod";

import { Button } from "@/components/ui/actions/button";
import { SegmentedControl } from "@/components/ui/forms/segmented-control";
import type { IOption } from "@/types/option";
import { filterTranslationParagraphs, filterTranslationSentences } from "../model/exam-hub-data";
import {
 type ExamStudyMode,
 ExamStudyModeSchema,
 type TranslationDataset,
 type TranslationParagraph,
 type TranslationSentence,
} from "../model/exam-hub.schema";
import {
 isTranslationParagraphCorrect,
 isTranslationSentenceCorrect,
 SessionItemOutcomeSchema,
 useExamPracticeSession,
} from "../model/useExamPracticeSession";
import { useExamTextWork } from "../model/useExamTextWork";
import { ExamPracticeSessionShell } from "./ExamPracticeSessionShell";
import { ExamSavedAnswersStrip } from "./ExamSavedAnswersStrip";
import { ExamEmptyResult } from "./ExamSourceBadge";
import { ExamStudyToolbar } from "./ExamStudyToolbar";
import { TranslationParagraphCard, TranslationSentenceCard } from "./TranslationCards";

const INITIAL_VISIBLE_SENTENCES = 25;
const SENTENCE_PAGE_STEP = 25;

const TranslationSubTabSchema = z.enum(["sentences", "paragraphs"]);
type TranslationSubTab = z.infer<typeof TranslationSubTabSchema>;

function buildLessonFilterOptions(
 items: readonly { lessonKey: string; lessonLabel: string }[],
 allLabel: string,
): IOption[] {
 const seen = new Map<string, string>();
 for (const item of items) {
  if (!seen.has(item.lessonKey)) {
   seen.set(item.lessonKey, item.lessonLabel);
  }
 }
 return [
  { value: "all", label: allLabel },
  ...Array.from(seen.entries()).map(([value, label]) => ({ value, label })),
 ];
}

function TranslationSentenceSessionView({
 session,
 work,
 showExplanations,
 onShowExplanationsChange,
 onCheckOrAdvance,
}: {
 session: ReturnType<typeof useExamPracticeSession<TranslationSentence>>;
 work: ReturnType<typeof useExamTextWork>;
 showExplanations: boolean;
 onShowExplanationsChange: (checked: boolean) => void;
 onCheckOrAdvance: (item: TranslationSentence) => void;
}) {
 const t = useTranslations("ExamHub");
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
    work.startAgain();
    session.restart();
   }}
   onRetryNeedsReview={() => {
    work.startAgain();
    session.retryNeedsReview();
   }}
   onExit={session.exit}
  >
   {current ? (
    <TranslationSentenceCard
     item={current}
     draft={work.draftOf(current.id)}
     isQuickReview={false}
     isRevealed={isRevealed}
     showExplanations={showExplanations}
     focusSession
     needsRecheck={isRevealed && !isChecked}
     onDraftChange={work.setDraft}
     onCheckOrAdvance={onCheckOrAdvance}
    />
   ) : null}
  </ExamPracticeSessionShell>
 );
}

function TranslationParagraphSessionView({
 session,
 work,
 showExplanations,
 onShowExplanationsChange,
 onCheckOrAdvance,
}: {
 session: ReturnType<typeof useExamPracticeSession<TranslationParagraph>>;
 work: ReturnType<typeof useExamTextWork>;
 showExplanations: boolean;
 onShowExplanationsChange: (checked: boolean) => void;
 onCheckOrAdvance: (para: TranslationParagraph) => void;
}) {
 const t = useTranslations("ExamHub");
 const current = session.currentItem;
 const isRevealed = current !== undefined && work.isOpen(current.id);

 return (
  <ExamPracticeSessionShell
   currentIndex={session.currentIndex}
   total={session.stats.total}
   answeredCount={session.stats.answeredCount}
   correctCount={session.stats.correctCount}
   retryCount={session.stats.retryIds.length}
   isCompleted={session.isCompleted}
   canAdvance={isRevealed}
   smartHint={t("session.hintCtrlEnterParagraph")}
   showExplanations={showExplanations}
   onShowExplanationsChange={onShowExplanationsChange}
   onPrev={session.prev}
   onNext={session.next}
   onShuffle={session.shuffle}
   onRestart={() => {
    work.startAgain();
    session.restart();
   }}
   onRetryNeedsReview={() => {
    work.startAgain();
    session.retryNeedsReview();
   }}
   onExit={session.exit}
  >
   {current ? (
    <TranslationParagraphCard
     para={current}
     draft={work.draftOf(current.id)}
     isQuickReview={false}
     isRevealed={isRevealed}
     showExplanations={showExplanations}
     focusSession
     onDraftChange={work.setDraft}
     onCheckOrAdvance={onCheckOrAdvance}
    />
   ) : null}
  </ExamPracticeSessionShell>
 );
}

export function TranslationReviewPanel({
 data,
 mode,
 onModeChange,
 showExplanations,
 onShowExplanationsChange,
}: {
 data: TranslationDataset;
 mode: ExamStudyMode;
 onModeChange: (nextMode: ExamStudyMode) => void;
 showExplanations: boolean;
 onShowExplanationsChange: (checked: boolean) => void;
}) {
 const t = useTranslations("ExamHub");
 const [subTab, setSubTab] = useState<TranslationSubTab>(TranslationSubTabSchema.enum.sentences);
 const [lessonKey, setLessonKey] = useState("all");
 const [source, setSource] = useState("all");
 const [query, setQuery] = useState("");
 const [visibleSentenceCount, setVisibleSentenceCount] = useState(INITIAL_VISIBLE_SENTENCES);

 const isQuickReview = mode === ExamStudyModeSchema.enum["quick-review"];
 const isSentencesTab = subTab === TranslationSubTabSchema.enum.sentences;

 const sentenceSession = useExamPracticeSession(data.sentences);
 const paragraphSession = useExamPracticeSession(data.paragraphs);
 const work = useExamTextWork({
  isSession: isSentencesTab ? sentenceSession.isActive : paragraphSession.isActive,
 });

 const sentenceLessonOptions = useMemo(
  () => buildLessonFilterOptions(data.sentences, t("filters.lessonAll")),
  [data.sentences, t],
 );

 const paragraphLessonOptions = useMemo(
  () => buildLessonFilterOptions(data.paragraphs, t("filters.lessonAll")),
  [data.paragraphs, t],
 );

 const sourceOptions = useMemo<IOption[]>(
  () => [
   { value: "all", label: t("filters.sourceAll") },
   { value: "co-huong", label: t("sources.co-huong") },
   { value: "thay-minh", label: t("sources.thay-minh") },
   { value: "class-set", label: t("sources.class-set") },
   { value: "review-1-6", label: t("sources.review-1-6") },
  ],
  [t],
 );

 const filteredSentences = useMemo(
  () => filterTranslationSentences(data.sentences, { lessonKey, source, query }),
  [data.sentences, lessonKey, source, query],
 );

 const filteredParagraphs = useMemo(
  () => filterTranslationParagraphs(data.paragraphs, { lessonKey, source: "all", query }),
  [data.paragraphs, lessonKey, query],
 );

 const checkSentence = (item: TranslationSentence) => {
  const isCorrect = isTranslationSentenceCorrect(work.draftOf(item.id), item);
  work.check(item.id, isCorrect);
  sentenceSession.markOutcome(
   item.id,
   isCorrect ? SessionItemOutcomeSchema.enum.correct : SessionItemOutcomeSchema.enum.reviewed,
  );
 };
 const checkParagraph = (para: TranslationParagraph) => {
  const isCorrect = isTranslationParagraphCorrect(work.draftOf(para.id), para);
  work.check(para.id, isCorrect);
  paragraphSession.markOutcome(
   para.id,
   isCorrect ? SessionItemOutcomeSchema.enum.correct : SessionItemOutcomeSchema.enum.reviewed,
  );
 };
 const handleSentenceCheckOrAdvance = (item: TranslationSentence) => {
  if (!work.isChecked(item.id)) checkSentence(item);
  else if (sentenceSession.isActive) sentenceSession.next();
 };
 const handleParagraphCheckOrAdvance = (para: TranslationParagraph) => {
  if (!work.isOpen(para.id)) checkParagraph(para);
  else if (paragraphSession.isActive) paragraphSession.next();
 };

 if (isSentencesTab && sentenceSession.isActive) {
  return (
   <TranslationSentenceSessionView
    session={sentenceSession}
    work={work}
    showExplanations={showExplanations}
    onShowExplanationsChange={onShowExplanationsChange}
    onCheckOrAdvance={handleSentenceCheckOrAdvance}
   />
  );
 }

 if (!isSentencesTab && paragraphSession.isActive) {
  return (
   <TranslationParagraphSessionView
    session={paragraphSession}
    work={work}
    showExplanations={showExplanations}
    onShowExplanationsChange={onShowExplanationsChange}
    onCheckOrAdvance={handleParagraphCheckOrAdvance}
   />
  );
 }

 const activeCount = isSentencesTab ? filteredSentences.length : filteredParagraphs.length;
 const totalCount = isSentencesTab ? data.sentences.length : data.paragraphs.length;

 return (
  <div className="grid min-w-0 gap-3.5">
   <div className="flex min-w-0 flex-wrap items-center justify-between gap-2.5">
    <div className="min-w-0">
     <SegmentedControl
      aria-label={t("translation.subtabsAria")}
      value={subTab}
      onChange={(next) => {
       setSubTab(next);
       setLessonKey("all");
       setSource("all");
      }}
      items={[
       {
        key: TranslationSubTabSchema.enum.sentences,
        label: t("translation.sentencesTab", { count: data.sentences.length }),
        icon: Languages,
       },
       {
        key: TranslationSubTabSchema.enum.paragraphs,
        label: t("translation.paragraphsTab", { count: data.paragraphs.length }),
        icon: FileText,
       },
      ]}
     />
    </div>

    {!isQuickReview && activeCount > 0 ? (
     <div className="flex items-center gap-1">
      <Button
       type="button"
       variant="ghost"
       size="compact"
       onClick={() => {
        if (isSentencesTab) filteredSentences.forEach(checkSentence);
        else filteredParagraphs.forEach(checkParagraph);
       }}
      >
       <Eye aria-hidden="true" />
       <span>{t("actions.expandAll")}</span>
      </Button>
      <Button type="button" variant="ghost" size="compact" onClick={work.closeAll}>
       <EyeOff aria-hidden="true" />
       <span>{t("actions.collapseAll")}</span>
      </Button>
     </div>
    ) : null}
   </div>

   <ExamStudyToolbar
    mode={mode}
    onModeChange={onModeChange}
    showExplanations={showExplanations}
    onShowExplanationsChange={onShowExplanationsChange}
    lessonOptions={isSentencesTab ? sentenceLessonOptions : paragraphLessonOptions}
    lessonKey={lessonKey}
    onLessonChange={(next) => {
     setLessonKey(next);
     setVisibleSentenceCount(INITIAL_VISIBLE_SENTENCES);
    }}
    sourceOptions={isSentencesTab ? sourceOptions : undefined}
    source={source}
    onSourceChange={(next) => {
     setSource(next);
     setVisibleSentenceCount(INITIAL_VISIBLE_SENTENCES);
    }}
    query={query}
    onQueryChange={(next) => {
     setQuery(next);
     setVisibleSentenceCount(INITIAL_VISIBLE_SENTENCES);
    }}
    shownCount={activeCount}
    totalCount={totalCount}
    onResetFilters={() => {
     setLessonKey("all");
     setSource("all");
     setQuery("");
     setVisibleSentenceCount(INITIAL_VISIBLE_SENTENCES);
    }}
    onStartPractice={() => {
     work.startAgain();
     if (isSentencesTab) sentenceSession.start(filteredSentences);
     else paragraphSession.start(filteredParagraphs);
    }}
   />

   {isQuickReview ? null : isSentencesTab ? (
    <ExamSavedAnswersStrip
     results={work.results}
     items={filteredSentences}
     onContinue={(undoneItems) => {
      work.startAgain();
      sentenceSession.start(undoneItems);
     }}
     onRedo={(needsReviewItems) => {
      work.startBlank(needsReviewItems);
      sentenceSession.start(needsReviewItems);
     }}
    />
   ) : (
    <ExamSavedAnswersStrip
     results={work.results}
     items={filteredParagraphs}
     onContinue={(undoneItems) => {
      work.startAgain();
      paragraphSession.start(undoneItems);
     }}
     onRedo={(needsReviewItems) => {
      work.startBlank(needsReviewItems);
      paragraphSession.start(needsReviewItems);
     }}
    />
   )}

   {isSentencesTab ? (
    filteredSentences.length === 0 ? (
     <ExamEmptyResult />
    ) : (
     <div className="grid min-w-0 gap-3">
      {filteredSentences.slice(0, visibleSentenceCount).map((item) => (
       <TranslationSentenceCard
        key={item.id}
        item={item}
        draft={work.draftOf(item.id)}
        previousAnswer={isQuickReview ? undefined : work.previousAnswerOf(item.id)}
        isQuickReview={isQuickReview}
        isRevealed={isQuickReview || work.isOpen(item.id)}
        showExplanations={showExplanations}
        onDraftChange={work.setDraft}
        onCheckOrAdvance={handleSentenceCheckOrAdvance}
        onToggleReveal={() => (work.isOpen(item.id) ? work.close(item.id) : checkSentence(item))}
       />
      ))}
      {filteredSentences.length > visibleSentenceCount ? (
       <div className="flex flex-wrap items-center justify-center gap-2 pt-1">
        <Button
         type="button"
         variant="outline"
         size="compact"
         onClick={() => setVisibleSentenceCount((prev) => prev + SENTENCE_PAGE_STEP)}
        >
         {t("actions.showMore", {
          count: Math.min(SENTENCE_PAGE_STEP, filteredSentences.length - visibleSentenceCount),
         })}
        </Button>
        <Button
         type="button"
         variant="ghost"
         size="compact"
         onClick={() => setVisibleSentenceCount(filteredSentences.length)}
        >
         {t("actions.showAll", { count: filteredSentences.length })}
        </Button>
       </div>
      ) : null}
     </div>
    )
   ) : filteredParagraphs.length === 0 ? (
    <ExamEmptyResult />
   ) : (
    <div className="grid min-w-0 gap-3.5">
     {filteredParagraphs.map((para) => (
      <TranslationParagraphCard
       key={para.id}
       para={para}
       draft={work.draftOf(para.id)}
       previousAnswer={isQuickReview ? undefined : work.previousAnswerOf(para.id)}
       isQuickReview={isQuickReview}
       isRevealed={isQuickReview || work.isOpen(para.id)}
       showExplanations={showExplanations}
       onDraftChange={work.setDraft}
       onCheckOrAdvance={handleParagraphCheckOrAdvance}
       onToggleReveal={() => (work.isOpen(para.id) ? work.close(para.id) : checkParagraph(para))}
      />
     ))}
    </div>
   )}
  </div>
 );
}
