"use client";

import { useMemo, useState } from "react";
import { CheckCircle2, Eye, EyeOff, FileText, Languages, RotateCcw, Sparkles } from "lucide-react";
import { useTranslations } from "next-intl";
import { z } from "zod";

import { Button } from "@/components/ui/actions/button";
import { Badge } from "@/components/ui/display/badge";
import { Typography } from "@/components/ui/display/typography";
import { Input } from "@/components/ui/forms/input";
import { SegmentedControl } from "@/components/ui/forms/segmented-control";
import { Textarea } from "@/components/ui/forms/textarea";
import { Card } from "@/components/ui/layout/card";
import { MandarinSpeakButton } from "@/features/hanzihome/listening/MandarinSpeakButton";
import type { IOption } from "@/types/option";
import {
 filterTranslationParagraphs,
 filterTranslationSentences,
 normalizeMandarinAnswer,
 stripInlineExamTags,
} from "../model/exam-hub-data";
import {
 type ExamStudyMode,
 ExamStudyModeSchema,
 type TranslationDataset,
 TranslationDirectionSchema,
 type TranslationParagraph,
 type TranslationSentence,
} from "../model/exam-hub.schema";
import { ExamHighlightedText, ExamTermHighlightText } from "./ExamHighlightedText";
import { ExamEmptyResult, ExamSourceLabel } from "./ExamSourceBadge";
import { ExamStudyToolbar } from "./ExamStudyToolbar";

const TranslationSubTabSchema = z.enum(["sentences", "paragraphs"]);
type TranslationSubTab = z.infer<typeof TranslationSubTabSchema>;

function isTranslationDraftExactMatch(draft: string, item: TranslationSentence): boolean {
 const normalizedDraft = normalizeMandarinAnswer(draft);
 if (normalizedDraft.length === 0) {
  return false;
 }
 const candidates = [item.answer, item.teacherModelZh, item.altAnswer].filter(
  (candidate) => candidate.trim().length > 0,
 );
 return candidates.some((candidate) => normalizeMandarinAnswer(candidate) === normalizedDraft);
}

function TranslationSentenceCard({
 item,
 draft,
 isQuickReview,
 isRevealed,
 showExplanations,
 onDraftChange,
 onReveal,
 onToggleReveal,
}: {
 item: TranslationSentence;
 draft: string;
 isQuickReview: boolean;
 isRevealed: boolean;
 showExplanations: boolean;
 onDraftChange: (id: string, value: string) => void;
 onReveal: (id: string) => void;
 onToggleReveal: (id: string) => void;
}) {
 const t = useTranslations("ExamHub");
 const isViToZh = item.direction === TranslationDirectionSchema.enum["vi-to-zh"];
 const speakableZh = isViToZh ? stripInlineExamTags(item.answer) : stripInlineExamTags(item.prompt);
 const hasDraft = draft.trim().length > 0;
 const isExactMatch = hasDraft && isTranslationDraftExactMatch(draft, item);

 return (
  <Card variant="default" padding="md" className="grid min-w-0 gap-2.5">
   <div className="flex min-w-0 flex-wrap items-center justify-between gap-2">
    <div className="flex min-w-0 flex-wrap items-center gap-2">
     <Typography as="span" variant="caption" tone="muted" weight="semibold">
      {item.lessonLabel} · {t("translation.sentenceLabel", { number: item.numberLabel })}
     </Typography>
     <Typography as="span" variant="caption" tone="muted">
      ·
     </Typography>
     <ExamSourceLabel source={item.source} />
     <Typography as="span" variant="caption" tone="muted">
      · {isViToZh ? t("translation.directionViToZh") : t("translation.directionZhToVi")}
     </Typography>
     {item.grammarHint.length > 0 ? (
      <Badge variant="default" size="sm" casing="natural">
       {item.grammarHint}
      </Badge>
     ) : null}
    </div>

    <div className="flex items-center gap-1">
     {!isViToZh || isRevealed ? <MandarinSpeakButton text={speakableZh} /> : null}
     {!isQuickReview ? (
      <Button type="button" variant="ghost" size="compact" onClick={() => onToggleReveal(item.id)}>
       {isRevealed ? <EyeOff aria-hidden="true" /> : <Eye aria-hidden="true" />}
       <span>{isRevealed ? t("actions.hideAnswer") : t("actions.showAnswer")}</span>
      </Button>
     ) : null}
    </div>
   </div>

   <div className="min-w-0">
    <ExamHighlightedText text={item.prompt} hanzi={!isViToZh} />
   </div>

   {!isQuickReview ? (
    <div className="flex min-w-0 items-center gap-1.5">
     <Input
      density="compact"
      surface="card"
      aria-label={t("translation.sentenceInputLabel")}
      placeholder={t("translation.sentenceInputPlaceholder")}
      value={draft}
      onChange={(event) => onDraftChange(item.id, event.target.value)}
      onKeyDown={(event) => {
       if (event.key === "Enter" && hasDraft) {
        event.preventDefault();
        onReveal(item.id);
       }
      }}
     />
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

   {isRevealed ? (
    <div className="grid min-w-0 gap-2">
     {hasDraft && !isQuickReview ? (
      <div
       className={
        isExactMatch
         ? "flex items-center gap-2 rounded-lg border border-success/25 bg-success-subtle/35 px-3 py-1.5 text-success-text"
         : "flex items-center gap-2 rounded-lg border border-border-default bg-surface-muted/60 px-3 py-1.5 text-text-secondary"
       }
      >
       <CheckCircle2 className="size-3.5 shrink-0" aria-hidden="true" />
       <Typography as="span" variant="caption" tone="inherit">
        {isExactMatch ? t("translation.matchedFeedback") : t("translation.compareFeedback")}
       </Typography>
      </div>
     ) : null}

     <div className="grid min-w-0 gap-1 rounded-lg border border-border-default bg-surface-muted/60 p-3">
      <Typography as="div" variant="caption" tone="success" weight="semibold">
       {t("translation.answerLabel")}
      </Typography>
      {item.highlightTerms.length > 0 && !item.answer.includes("<kw>") ? (
       <ExamTermHighlightText text={item.answer} terms={item.highlightTerms} hanzi={isViToZh} />
      ) : (
       <ExamHighlightedText text={item.answer} hanzi={isViToZh} />
      )}
     </div>

     {item.teacherModelZh.length > 0 ? (
      <div className="grid min-w-0 gap-1 rounded-lg border border-purple/20 bg-purple-subtle/35 p-3">
       <div className="flex items-center justify-between gap-2">
        <div className="flex items-center gap-1.5 text-purple-text">
         <Sparkles className="size-3.5 shrink-0" aria-hidden="true" />
         <Typography as="span" variant="caption" tone="purple" weight="semibold">
          {t("translation.teacherModelLabel")}
         </Typography>
        </div>
        <MandarinSpeakButton text={stripInlineExamTags(item.teacherModelZh)} />
       </div>
       <ExamHighlightedText text={item.teacherModelZh} hanzi />
      </div>
     ) : null}

     {item.altAnswer.length > 0 ? (
      <div className="grid min-w-0 gap-1 rounded-lg border border-border-default bg-surface-muted/40 p-2.5">
       <Typography as="div" variant="caption" tone="muted" weight="semibold">
        {t("translation.altAnswerLabel")}
       </Typography>
       <ExamHighlightedText text={item.altAnswer} hanzi={isViToZh} />
      </div>
     ) : null}

     {showExplanations && item.notes.length > 0 ? (
      <div className="grid min-w-0 gap-1 rounded-lg border border-border-default bg-surface-muted/40 p-3">
       <Typography as="div" variant="caption" tone="muted" weight="semibold">
        {t("translation.explanationLabel")}
       </Typography>
       <div className="grid min-w-0 gap-1">
        {item.notes.map((note, idx) => (
         <div key={`${item.id}-note-${idx}`} className="min-w-0">
          <ExamHighlightedText text={note} />
         </div>
        ))}
       </div>
      </div>
     ) : null}
    </div>
   ) : null}
  </Card>
 );
}

function TranslationParagraphCard({
 para,
 draft,
 isQuickReview,
 isRevealed,
 showExplanations,
 onDraftChange,
 onToggleReveal,
}: {
 para: TranslationParagraph;
 draft: string;
 isQuickReview: boolean;
 isRevealed: boolean;
 showExplanations: boolean;
 onDraftChange: (id: string, value: string) => void;
 onToggleReveal: (id: string) => void;
}) {
 const t = useTranslations("ExamHub");
 const plainAnswer = stripInlineExamTags(para.answerZh);

 return (
  <Card variant="default" padding="md" className="grid min-w-0 gap-3">
   <div className="flex min-w-0 flex-wrap items-center justify-between gap-2">
    <div className="flex min-w-0 flex-wrap items-center gap-2">
     <Typography as="span" variant="caption" tone="muted" weight="semibold">
      {para.lessonLabel} · {t("translation.paragraphLabel", { number: para.numberLabel })}
     </Typography>
     <Typography as="span" variant="caption" tone="muted">
      · {para.lessonTitleZh}
     </Typography>
    </div>

    <div className="flex items-center gap-1">
     {isRevealed ? <MandarinSpeakButton text={plainAnswer} /> : null}
     {!isQuickReview ? (
      <Button type="button" variant="ghost" size="compact" onClick={() => onToggleReveal(para.id)}>
       {isRevealed ? <EyeOff aria-hidden="true" /> : <Eye aria-hidden="true" />}
       <span>{isRevealed ? t("actions.hideAnswer") : t("actions.showAnswer")}</span>
      </Button>
     ) : null}
    </div>
   </div>

   {para.vocabList.length > 0 ? (
    <div className="flex min-w-0 flex-wrap items-center gap-1.5">
     <Typography as="span" variant="caption" tone="muted">
      {t("translation.requiredVocabLabel")}:
     </Typography>
     {para.vocabList.map((word) => (
      <Badge key={`${para.id}-${word}`} variant="default" size="sm" casing="natural">
       {word}
      </Badge>
     ))}
    </div>
   ) : null}

   <div className="min-w-0 rounded-lg border border-border-default bg-surface-muted/40 p-3">
    <ExamHighlightedText text={para.promptVi} />
   </div>

   {!isQuickReview ? (
    <Textarea
     density="compact"
     aria-label={t("translation.sentenceInputLabel")}
     placeholder={t("translation.paragraphInputPlaceholder")}
     value={draft}
     onChange={(event) => onDraftChange(para.id, event.target.value)}
    />
   ) : null}

   {isRevealed ? (
    <div className="grid min-w-0 gap-2">
     <div className="grid min-w-0 gap-1 rounded-lg border border-border-default bg-surface-muted/60 p-3">
      <Typography as="div" variant="caption" tone="success" weight="semibold">
       {t("translation.answerLabel")}
      </Typography>
      <ExamHighlightedText text={para.answerZh} hanzi />
     </div>

     {showExplanations && para.notes.length > 0 ? (
      <div className="grid min-w-0 gap-1 rounded-lg border border-border-default bg-surface-muted/40 p-3">
       <Typography as="div" variant="caption" tone="muted" weight="semibold">
        {t("translation.explanationLabel")}
       </Typography>
       <div className="grid min-w-0 gap-1">
        {para.notes.map((note, idx) => (
         <div key={`${para.id}-note-${idx}`} className="min-w-0">
          <ExamHighlightedText text={note} />
         </div>
        ))}
       </div>
      </div>
     ) : null}
    </div>
   ) : null}
  </Card>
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
 const [drafts, setDrafts] = useState<Record<string, string>>({});
 const [revealedIds, setRevealedIds] = useState<Record<string, boolean>>({});

 const isQuickReview = mode === ExamStudyModeSchema.enum["quick-review"];

 const sentenceLessonOptions = useMemo<IOption[]>(() => {
  const seen = new Map<string, string>();
  for (const item of data.sentences) {
   if (!seen.has(item.lessonKey)) {
    seen.set(item.lessonKey, item.lessonLabel);
   }
  }
  return [
   { value: "all", label: t("filters.lessonAll") },
   ...Array.from(seen.entries()).map(([value, label]) => ({ value, label })),
  ];
 }, [data.sentences, t]);

 const paragraphLessonOptions = useMemo<IOption[]>(() => {
  const seen = new Map<string, string>();
  for (const item of data.paragraphs) {
   if (!seen.has(item.lessonKey)) {
    seen.set(item.lessonKey, item.lessonLabel);
   }
  }
  return [
   { value: "all", label: t("filters.lessonAll") },
   ...Array.from(seen.entries()).map(([value, label]) => ({ value, label })),
  ];
 }, [data.paragraphs, t]);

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

 const handleDraftChange = (id: string, value: string) => {
  setDrafts((prev) => ({ ...prev, [id]: value }));
 };

 const handleReveal = (id: string) => {
  setRevealedIds((prev) => ({ ...prev, [id]: true }));
 };

 const toggleReveal = (id: string) => {
  setRevealedIds((prev) => ({ ...prev, [id]: !prev[id] }));
 };

 const isSentencesTab = subTab === TranslationSubTabSchema.enum.sentences;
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
        const next: Record<string, boolean> = {};
        if (isSentencesTab) {
         for (const item of filteredSentences) {
          next[item.id] = true;
         }
        } else {
         for (const item of filteredParagraphs) {
          next[item.id] = true;
         }
        }
        setRevealedIds((prev) => ({ ...prev, ...next }));
       }}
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
    onLessonChange={setLessonKey}
    sourceOptions={isSentencesTab ? sourceOptions : undefined}
    source={source}
    onSourceChange={setSource}
    query={query}
    onQueryChange={setQuery}
    shownCount={activeCount}
    totalCount={totalCount}
    onResetFilters={() => {
     setLessonKey("all");
     setSource("all");
     setQuery("");
    }}
   />

   {isSentencesTab ? (
    filteredSentences.length === 0 ? (
     <ExamEmptyResult />
    ) : (
     <div className="grid min-w-0 gap-3">
      {filteredSentences.map((item) => (
       <TranslationSentenceCard
        key={item.id}
        item={item}
        draft={drafts[item.id] ?? ""}
        isQuickReview={isQuickReview}
        isRevealed={isQuickReview || revealedIds[item.id] === true}
        showExplanations={showExplanations}
        onDraftChange={handleDraftChange}
        onReveal={handleReveal}
        onToggleReveal={toggleReveal}
       />
      ))}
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
       onDraftChange={handleDraftChange}
       onToggleReveal={toggleReveal}
      />
     ))}
    </div>
   )}
  </div>
 );
}
