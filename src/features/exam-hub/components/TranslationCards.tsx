"use client";

import { useEffect, useMemo, useRef } from "react";
import { Check, CheckCircle2, Eye, EyeOff, RotateCcw, Sparkles } from "lucide-react";
import { useTranslations } from "next-intl";

import { Button } from "@/components/ui/actions/button";
import { Typography } from "@/components/ui/display/typography";
import { Input } from "@/components/ui/forms/input";
import { Textarea } from "@/components/ui/forms/textarea";
import { Card } from "@/components/ui/layout/card";
import { MandarinSpeakButton } from "@/features/hanzihome/listening/MandarinSpeakButton";
import { stripInlineExamTags } from "../model/exam-hub-data";
import {
 TranslationDirectionSchema,
 type TranslationParagraph,
 type TranslationSentence,
} from "../model/exam-hub.schema";
import {
 evaluateRequiredVocabDraft,
 evaluateTranslationSentenceDraft,
} from "../model/useExamPracticeSession";
import { ExamHighlightedText, ExamTermHighlightText } from "./ExamHighlightedText";
import { ExamSourceLabel } from "./ExamSourceBadge";

export function TranslationSentenceCard({
 item,
 draft,
 isQuickReview,
 isRevealed,
 showExplanations,
 focusSession = false,
 needsRecheck = false,
 onDraftChange,
 onCheckOrAdvance,
 onToggleReveal,
}: {
 item: TranslationSentence;
 draft: string;
 isQuickReview: boolean;
 isRevealed: boolean;
 showExplanations: boolean;
 focusSession?: boolean;
 needsRecheck?: boolean;
 onDraftChange: (id: string, value: string) => void;
 onCheckOrAdvance: (item: TranslationSentence) => void;
 onToggleReveal: (id: string) => void;
}) {
 const t = useTranslations("ExamHub");
 const inputRef = useRef<HTMLInputElement>(null);
 const isViToZh = item.direction === TranslationDirectionSchema.enum["vi-to-zh"];
 const speakableZh = isViToZh ? stripInlineExamTags(item.answer) : stripInlineExamTags(item.prompt);
 const hasDraft = draft.trim().length > 0;
 const check = useMemo(
  () => (hasDraft && isRevealed ? evaluateTranslationSentenceDraft(draft, item) : null),
  [draft, hasDraft, isRevealed, item],
 );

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
      <span
       lang="zh-CN"
       className="rounded-md bg-bg-subtle px-2 py-0.5 font-hanzi text-base font-medium text-text-secondary"
      >
       {item.grammarHint}
      </span>
     ) : null}
    </div>

    <div className="flex items-center gap-1">
     {!isViToZh || isRevealed ? <MandarinSpeakButton text={speakableZh} /> : null}
     {!isQuickReview && !focusSession ? (
      <Button type="button" variant="ghost" size="compact" onClick={() => onToggleReveal(item.id)}>
       {isRevealed ? <EyeOff aria-hidden="true" /> : <Eye aria-hidden="true" />}
       <span>{isRevealed ? t("actions.hideAnswer") : t("actions.showAnswer")}</span>
      </Button>
     ) : null}
    </div>
   </div>

   <div className="min-w-0">
    <ExamHighlightedText text={item.prompt} hanzi={!isViToZh} focus={focusSession} />
   </div>

   {!isQuickReview ? (
    <div className="flex min-w-0 flex-wrap items-center gap-1.5 sm:flex-nowrap">
     <Input
      ref={inputRef}
      density="compact"
      surface="card"
      aria-label={t("translation.sentenceInputLabel")}
      placeholder={t("translation.sentenceInputPlaceholder")}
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

   {isRevealed ? (
    <div className="grid min-w-0 gap-2.5">
     {check !== null && !isQuickReview ? (
      <div
       className={
        check.isExactMatch ||
        (check.matchedKeywords.length > 0 && check.missingKeywords.length === 0)
         ? "flex flex-wrap items-center gap-2 rounded-lg border border-success/25 bg-success-subtle/35 px-3 py-2 text-success-text"
         : "flex flex-wrap items-center gap-2 rounded-lg border border-border-default bg-surface-muted/60 px-3 py-2 text-text-secondary"
       }
      >
       <CheckCircle2 className="size-4 shrink-0" aria-hidden="true" />
       <Typography as="span" variant="caption" tone="inherit">
        {check.isExactMatch
         ? t("translation.matchedFeedback")
         : check.matchedKeywords.length > 0 && check.missingKeywords.length === 0
           ? t("session.keywordsMatched", { words: check.matchedKeywords.join(" · ") })
           : check.missingKeywords.length > 0
             ? t("session.keywordsMissing", { words: check.missingKeywords.join(" · ") })
             : t("translation.compareFeedback")}
       </Typography>
      </div>
     ) : null}

     <div className="grid min-w-0 gap-1.5 rounded-lg border border-border-default bg-surface-muted/60 p-3">
      <Typography as="div" variant="caption" tone="success" weight="semibold">
       {t("translation.answerLabel")}
      </Typography>
      {item.highlightTerms.length > 0 && !item.answer.includes("<kw>") ? (
       <ExamTermHighlightText
        text={item.answer}
        terms={item.highlightTerms}
        hanzi={isViToZh}
        focus={focusSession}
       />
      ) : (
       <ExamHighlightedText text={item.answer} hanzi={isViToZh} focus={focusSession} />
      )}
     </div>

     {item.teacherModelZh.length > 0 ? (
      <div className="grid min-w-0 gap-1.5 rounded-lg border border-purple/20 bg-purple-subtle/35 p-3">
       <div className="flex items-center justify-between gap-2">
        <div className="flex items-center gap-1.5 text-purple-text">
         <Sparkles className="size-3.5 shrink-0" aria-hidden="true" />
         <Typography as="span" variant="caption" tone="purple" weight="semibold">
          {t("translation.teacherModelLabel")}
         </Typography>
        </div>
        <MandarinSpeakButton text={stripInlineExamTags(item.teacherModelZh)} />
       </div>
       <ExamHighlightedText text={item.teacherModelZh} hanzi focus={focusSession} />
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

export function TranslationParagraphCard({
 para,
 draft,
 isQuickReview,
 isRevealed,
 showExplanations,
 focusSession = false,
 onDraftChange,
 onCheckOrAdvance,
 onToggleReveal,
}: {
 para: TranslationParagraph;
 draft: string;
 isQuickReview: boolean;
 isRevealed: boolean;
 showExplanations: boolean;
 focusSession?: boolean;
 onDraftChange: (id: string, value: string) => void;
 onCheckOrAdvance: (para: TranslationParagraph) => void;
 onToggleReveal: (id: string) => void;
}) {
 const t = useTranslations("ExamHub");
 const textareaRef = useRef<HTMLTextAreaElement>(null);
 const plainAnswer = stripInlineExamTags(para.answerZh);
 const vocabStatus = useMemo(
  () => evaluateRequiredVocabDraft(draft, para.vocabList),
  [draft, para.vocabList],
 );

 useEffect(() => {
  if (focusSession) {
   textareaRef.current?.focus();
  }
 }, [focusSession, para.id]);

 return (
  <Card variant="default" padding={focusSession ? "lg" : "md"} className="grid min-w-0 gap-3">
   <div className="flex min-w-0 flex-wrap items-center justify-between gap-2">
    <div className="flex min-w-0 flex-wrap items-center gap-2">
     <Typography as="span" variant="caption" tone="muted" weight="semibold">
      {para.lessonLabel} · {t("translation.paragraphLabel", { number: para.numberLabel })}
     </Typography>
     <span lang="zh-CN" className="font-hanzi text-base text-text-muted">
      · {para.lessonTitleZh}
     </span>
    </div>

    <div className="flex items-center gap-1">
     {isRevealed ? <MandarinSpeakButton text={plainAnswer} /> : null}
     {!isQuickReview && !focusSession ? (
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
     {para.vocabList.map((word) => {
      const used = vocabStatus.matched.includes(word);
      return (
       <span
        key={`${para.id}-${word}`}
        lang="zh-CN"
        className={
         used
          ? "rounded-md border border-success/30 bg-success-subtle/45 px-2 py-0.5 font-hanzi text-base font-semibold text-success-text"
          : "rounded-md border border-border-default bg-bg-subtle px-2 py-0.5 font-hanzi text-base font-medium text-text-primary"
        }
       >
        {word}
       </span>
      );
     })}
     {draft.trim().length > 0 ? (
      <Typography as="span" variant="caption" tone="muted">
       (
       {t("session.vocabMatchedCount", {
        matched: vocabStatus.matched.length,
        total: para.vocabList.length,
       })}
       )
      </Typography>
     ) : null}
    </div>
   ) : null}

   <div className="min-w-0 rounded-lg border border-border-default bg-surface-muted/40 p-3">
    <ExamHighlightedText text={para.promptVi} />
   </div>

   {!isQuickReview ? (
    <div className="grid min-w-0 gap-2">
     <Textarea
      ref={textareaRef}
      density="compact"
      aria-label={t("translation.sentenceInputLabel")}
      placeholder={t("translation.paragraphInputPlaceholder")}
      value={draft}
      onChange={(event) => onDraftChange(para.id, event.target.value)}
      onKeyDown={(event) => {
       if ((event.metaKey || event.ctrlKey) && event.key === "Enter") {
        event.preventDefault();
        onCheckOrAdvance(para);
       }
      }}
     />
     {focusSession ? (
      <div className="flex items-center justify-end gap-1.5">
       <Button
        type="button"
        variant={!isRevealed ? "default" : "outline"}
        size="compact"
        onClick={() => onCheckOrAdvance(para)}
       >
        <Check aria-hidden="true" />
        <span>{!isRevealed ? t("session.checkAndReview") : t("session.next")}</span>
       </Button>
      </div>
     ) : null}
    </div>
   ) : null}

   {isRevealed ? (
    <div className="grid min-w-0 gap-2.5">
     <div className="grid min-w-0 gap-1.5 rounded-lg border border-border-default bg-surface-muted/60 p-3">
      <Typography as="div" variant="caption" tone="success" weight="semibold">
       {t("translation.answerLabel")}
      </Typography>
      <ExamHighlightedText text={para.answerZh} hanzi focus={focusSession} />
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
