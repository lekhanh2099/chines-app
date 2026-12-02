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
 evaluateRequiredVocabDraft,
 evaluateTranslationSentenceDraft,
 SessionItemOutcomeSchema,
 useExamPracticeSession,
} from "../model/useExamPracticeSession";
import { ExamPracticeSessionShell } from "./ExamPracticeSessionShell";
import { ExamEmptyResult } from "./ExamSourceBadge";
import { ExamStudyToolbar } from "./ExamStudyToolbar";
import { TranslationParagraphCard, TranslationSentenceCard } from "./TranslationCards";

function buildRevealAllMap(ids: readonly { id: string }[]): Record<string, boolean> {
 const next: Record<string, boolean> = {};
 for (const item of ids) next[item.id] = true;
 return next;
}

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
 drafts,
 checkedDrafts,
 revealedIds,
 showExplanations,
 onShowExplanationsChange,
 onDraftChange,
 onCheckOrAdvance,
 onToggleReveal,
 onResetReveals,
}: {
 session: ReturnType<typeof useExamPracticeSession<TranslationSentence>>;
 drafts: Readonly<Record<string, string>>;
 checkedDrafts: Readonly<Record<string, string>>;
 revealedIds: Readonly<Record<string, boolean>>;
 showExplanations: boolean;
 onShowExplanationsChange: (checked: boolean) => void;
 onDraftChange: (id: string, value: string) => void;
 onCheckOrAdvance: (item: TranslationSentence) => void;
 onToggleReveal: (id: string) => void;
 onResetReveals: () => void;
}) {
 const t = useTranslations("ExamHub");
 const current = session.currentItem;
 const isRevealed = current !== undefined && revealedIds[current.id] === true;
 const needsRecheck =
  current !== undefined && isRevealed && checkedDrafts[current.id] !== (drafts[current.id] ?? "");

 return (
  <ExamPracticeSessionShell
   currentIndex={session.currentIndex}
   total={session.stats.total}
   answeredCount={session.stats.answeredCount}
   correctCount={session.stats.correctCount}
   retryCount={session.stats.retryIds.length}
   isCompleted={session.isCompleted}
   canAdvance={isRevealed && !needsRecheck}
   smartHint={isRevealed ? t("session.hintEnterNext") : t("session.hintEnterCheck")}
   showExplanations={showExplanations}
   onShowExplanationsChange={onShowExplanationsChange}
   onPrev={session.prev}
   onNext={session.next}
   onShuffle={session.shuffle}
   onRestart={() => {
    onResetReveals();
    session.restart();
   }}
   onRetryNeedsReview={() => {
    onResetReveals();
    session.retryNeedsReview();
   }}
   onExit={session.exit}
  >
   {current ? (
    <TranslationSentenceCard
     item={current}
     draft={drafts[current.id] ?? ""}
     isQuickReview={false}
     isRevealed={isRevealed}
     showExplanations={showExplanations}
     focusSession
     needsRecheck={needsRecheck}
     onDraftChange={onDraftChange}
     onCheckOrAdvance={onCheckOrAdvance}
     onToggleReveal={onToggleReveal}
    />
   ) : null}
  </ExamPracticeSessionShell>
 );
}

function TranslationParagraphSessionView({
 session,
 drafts,
 revealedIds,
 showExplanations,
 onShowExplanationsChange,
 onDraftChange,
 onCheckOrAdvance,
 onToggleReveal,
 onResetReveals,
}: {
 session: ReturnType<typeof useExamPracticeSession<TranslationParagraph>>;
 drafts: Readonly<Record<string, string>>;
 revealedIds: Readonly<Record<string, boolean>>;
 showExplanations: boolean;
 onShowExplanationsChange: (checked: boolean) => void;
 onDraftChange: (id: string, value: string) => void;
 onCheckOrAdvance: (para: TranslationParagraph) => void;
 onToggleReveal: (id: string) => void;
 onResetReveals: () => void;
}) {
 const t = useTranslations("ExamHub");
 const current = session.currentItem;
 const isRevealed = current !== undefined && revealedIds[current.id] === true;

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
    onResetReveals();
    session.restart();
   }}
   onRetryNeedsReview={() => {
    onResetReveals();
    session.retryNeedsReview();
   }}
   onExit={session.exit}
  >
   {current ? (
    <TranslationParagraphCard
     para={current}
     draft={drafts[current.id] ?? ""}
     isQuickReview={false}
     isRevealed={isRevealed}
     showExplanations={showExplanations}
     focusSession
     onDraftChange={onDraftChange}
     onCheckOrAdvance={onCheckOrAdvance}
     onToggleReveal={onToggleReveal}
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
 const [drafts, setDrafts] = useState<Record<string, string>>({});
 const [checkedDrafts, setCheckedDrafts] = useState<Record<string, string>>({});
 const [revealedIds, setRevealedIds] = useState<Record<string, boolean>>({});

 const isQuickReview = mode === ExamStudyModeSchema.enum["quick-review"];
 const isSentencesTab = subTab === TranslationSubTabSchema.enum.sentences;

 const sentenceSession = useExamPracticeSession(data.sentences);
 const paragraphSession = useExamPracticeSession(data.paragraphs);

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

 const handleSentenceCheckOrAdvance = (item: TranslationSentence) => {
  const draft = drafts[item.id] ?? "";
  const alreadyRevealed = revealedIds[item.id] === true;
  const editedSinceCheck = alreadyRevealed && checkedDrafts[item.id] !== draft;

  if (!alreadyRevealed || editedSinceCheck) {
   setRevealedIds((prev) => ({ ...prev, [item.id]: true }));
   setCheckedDrafts((prev) => ({ ...prev, [item.id]: draft }));
   const result = evaluateTranslationSentenceDraft(draft, item);
   const passed =
    result.isExactMatch ||
    (result.matchedKeywords.length > 0 && result.missingKeywords.length === 0);
   sentenceSession.markOutcome(
    item.id,
    passed ? SessionItemOutcomeSchema.enum.correct : SessionItemOutcomeSchema.enum.reviewed,
   );
   return;
  }

  if (sentenceSession.isActive) {
   sentenceSession.next();
  }
 };

 const handleParagraphCheckOrAdvance = (para: TranslationParagraph) => {
  const draft = drafts[para.id] ?? "";
  if (revealedIds[para.id] !== true) {
   setRevealedIds((prev) => ({ ...prev, [para.id]: true }));
   const vocab = evaluateRequiredVocabDraft(draft, para.vocabList);
   const allMatched = para.vocabList.length > 0 && vocab.missing.length === 0;
   paragraphSession.markOutcome(
    para.id,
    allMatched ? SessionItemOutcomeSchema.enum.correct : SessionItemOutcomeSchema.enum.reviewed,
   );
   return;
  }
  if (paragraphSession.isActive) {
   paragraphSession.next();
  }
 };

 const resetSessionReveal = () => {
  setRevealedIds({});
  setCheckedDrafts({});
 };

 if (isSentencesTab && sentenceSession.isActive) {
  return (
   <TranslationSentenceSessionView
    session={sentenceSession}
    drafts={drafts}
    checkedDrafts={checkedDrafts}
    revealedIds={revealedIds}
    showExplanations={showExplanations}
    onShowExplanationsChange={onShowExplanationsChange}
    onDraftChange={(id, value) => setDrafts((prev) => ({ ...prev, [id]: value }))}
    onCheckOrAdvance={handleSentenceCheckOrAdvance}
    onToggleReveal={(id) => setRevealedIds((prev) => ({ ...prev, [id]: !prev[id] }))}
    onResetReveals={resetSessionReveal}
   />
  );
 }

 if (!isSentencesTab && paragraphSession.isActive) {
  return (
   <TranslationParagraphSessionView
    session={paragraphSession}
    drafts={drafts}
    revealedIds={revealedIds}
    showExplanations={showExplanations}
    onShowExplanationsChange={onShowExplanationsChange}
    onDraftChange={(id, value) => setDrafts((prev) => ({ ...prev, [id]: value }))}
    onCheckOrAdvance={handleParagraphCheckOrAdvance}
    onToggleReveal={(id) => setRevealedIds((prev) => ({ ...prev, [id]: !prev[id] }))}
    onResetReveals={() => setRevealedIds({})}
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
       onClick={() =>
        setRevealedIds((prev) => ({
         ...prev,
         ...buildRevealAllMap(isSentencesTab ? filteredSentences : filteredParagraphs),
        }))
       }
      >
       <Eye aria-hidden="true" />
       <span>{t("actions.expandAll")}</span>
      </Button>
      <Button type="button" variant="ghost" size="compact" onClick={() => setRevealedIds({})}>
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
     resetSessionReveal();
     if (isSentencesTab) sentenceSession.start(filteredSentences);
     else paragraphSession.start(filteredParagraphs);
    }}
   />

   {isSentencesTab ? (
    filteredSentences.length === 0 ? (
     <ExamEmptyResult />
    ) : (
     <div className="grid min-w-0 gap-3">
      {filteredSentences.slice(0, visibleSentenceCount).map((item) => (
       <TranslationSentenceCard
        key={item.id}
        item={item}
        draft={drafts[item.id] ?? ""}
        isQuickReview={isQuickReview}
        isRevealed={isQuickReview || revealedIds[item.id] === true}
        showExplanations={showExplanations}
        onDraftChange={(id, value) => setDrafts((prev) => ({ ...prev, [id]: value }))}
        onCheckOrAdvance={handleSentenceCheckOrAdvance}
        onToggleReveal={(id) => setRevealedIds((prev) => ({ ...prev, [id]: !prev[id] }))}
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
       draft={drafts[para.id] ?? ""}
       isQuickReview={isQuickReview}
       isRevealed={isQuickReview || revealedIds[para.id] === true}
       showExplanations={showExplanations}
       onDraftChange={(id, value) => setDrafts((prev) => ({ ...prev, [id]: value }))}
       onCheckOrAdvance={handleParagraphCheckOrAdvance}
       onToggleReveal={(id) => setRevealedIds((prev) => ({ ...prev, [id]: !prev[id] }))}
      />
     ))}
    </div>
   )}
  </div>
 );
}
