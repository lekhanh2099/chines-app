"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import { useFormatter, useTranslations } from "next-intl";

import { useUnsavedDraftGuard } from "@/components/layout/navigation/UnsavedDraftNavigationGuard";
import { Badge } from "@/components/ui/display/badge";
import { Card } from "@/components/ui/layout/card";
import { Textarea } from "@/components/ui/forms/textarea";
import { Typography } from "@/components/ui/display/typography";
import { analyzeContextualPronunciation } from "@/features/hanzihome/pronunciation/contextual-pronunciation";
import { DEFAULT_LESSON_DISPLAY_MODE } from "@/features/hanzihome/components/lesson-overview/types";
import type { LessonDisplayMode } from "@/features/hanzihome/components/lesson-overview/types";

import { savedScorePercent } from "./saved-answers/saved-answers";
import {
 useTranslationAnswers,
 type TranslationAnswer,
 type TranslationAnswers,
} from "./saved-answers/useTranslationAnswers";
import {
 clampTranslationIndex,
 orderedTranslationSegments,
 translationReferenceText,
 translationSourceText,
 type TranslationDirection,
 type TranslationSegment,
} from "./translation-practice";
import { useLessonTranslationShortcuts } from "./useLessonTranslationShortcuts";
import { translationItemKey, useTranslationWork } from "./useTranslationWork";
import { TranslationEvaluationCard } from "./TranslationEvaluationCard";
import {
 TranslationAnswerActions,
 TranslationSegmentNavigator,
 TranslationSourceCard,
} from "./TranslationPracticePanels";
import {
 buildTranslationDiff,
 summarizeTranslationDiff,
 translationScoreBadgeVariant,
 translationScoreLabel,
} from "./translation-comparison";

type LessonTranslationWorkspaceProps = {
 segments: readonly TranslationSegment[];
 displayMode?: LessonDisplayMode;
 /** The learner's earlier translations of these segments, to open them again. */
 savedAnswers?: TranslationAnswers;
};

/** The translation practice of a textbook lesson, which opens with the learner's earlier answers. */
export function SavedLessonTranslationWorkspace(
 props: Omit<LessonTranslationWorkspaceProps, "savedAnswers">,
) {
 const savedAnswers = useTranslationAnswers(props.segments);
 return <LessonTranslationWorkspace {...props} savedAnswers={savedAnswers} />;
}

/** The last saved result, without the reference that would give the answer away. */
function PreviousTranslationResult({ answer }: { answer: TranslationAnswer }) {
 const t = useTranslations("SavedAnswers");
 const format = useFormatter();
 const score = savedScorePercent(answer) ?? 0;
 return (
  <div className="flex flex-wrap items-center gap-x-2.5 gap-y-1.5 border-t border-border-default pt-2.5">
   <Badge variant={translationScoreBadgeVariant(score)} size="lg" casing="natural">
    {translationScoreLabel(score)}
   </Badge>
   <Typography variant="bodySmall" tone="secondary">
    {t("attempt", {
     count: answer.attempt_count,
     date: format.dateTime(new Date(answer.created_at), { day: "numeric", month: "numeric" }),
    })}
   </Typography>
  </div>
 );
}

export function LessonTranslationWorkspace({
 segments: rawSegments,
 displayMode: propDisplayMode = DEFAULT_LESSON_DISPLAY_MODE,
 savedAnswers,
}: LessonTranslationWorkspaceProps) {
 const segments = useMemo(() => orderedTranslationSegments(rawSegments), [rawSegments]);
 const [activeIndex, setActiveIndex] = useState(0);
 const [direction, setDirection] = useState<TranslationDirection>("zh-vi");
 const work = useTranslationWork(savedAnswers);
 useUnsavedDraftGuard(work.hasUnsavedDraft);
 const displayMode = useMemo<LessonDisplayMode>(
  () => ({
   ...DEFAULT_LESSON_DISPLAY_MODE,
   ...propDisplayMode,
  }),
  [propDisplayMode],
 );
 const [showPinyin, setShowPinyin] = useState(displayMode.showPinyin);
 const textareaRef = useRef<HTMLTextAreaElement>(null);
 const segment = segments[activeIndex];

 const effectiveDisplayMode = useMemo<LessonDisplayMode>(
  () => ({
   ...displayMode,
   autoDetectPinyin: displayMode.autoDetectPinyin ?? true,
   showPinyin,
  }),
  [displayMode, showPinyin],
 );

 const sourceAnalysis = useMemo(() => {
  if (!segment || direction !== "zh-vi") return null;
  return analyzeContextualPronunciation({
   text: segment.zh,
   sourcePinyin: segment.pinyin.trim() ? segment.pinyin : null,
  });
 }, [direction, segment]);

 const referenceAnalysis = useMemo(() => {
  if (!segment || direction !== "vi-zh") return null;
  return analyzeContextualPronunciation({
   text: segment.zh,
   sourcePinyin: segment.pinyin.trim() ? segment.pinyin : null,
  });
 }, [direction, segment]);

 const key = segment ? translationItemKey(segment.id, direction) : "";
 const { draft, attempts, isChecked, isRestored, previous, score } = work.read(key);
 const sourceText = segment ? translationSourceText(segment, direction) : "";
 const referenceText = segment ? translationReferenceText(segment, direction) : "";
 const scoreById = new Map<string, number>();
 for (const { id } of segments) {
  const { score: segmentScore } = work.read(translationItemKey(id, direction));
  if (segmentScore !== null) scoreById.set(id, segmentScore);
 }

 const checkAnswer = () => {
  if (segment) work.check(segment, direction);
 };
 const editAgain = () => {
  if (!segment) return;
  work.edit(key);
  setTimeout(() => {
   textareaRef.current?.focus();
  }, 50);
 };
 const move = (index: number) => {
  setActiveIndex(clampTranslationIndex(index, segments.length));
  work.clearSaveError();
 };

 useEffect(() => {
  textareaRef.current?.focus();
 }, [activeIndex, direction]);

 useLessonTranslationShortcuts({
  activeIndex,
  checked: isChecked || isRestored,
  draft,
  score,
  segmentCount: segments.length,
  onCheckAnswer: checkAnswer,
  onEditAgain: editAgain,
  onMove: move,
 });

 const diff = useMemo(() => {
  if (!isChecked || !referenceText) return [];
  return buildTranslationDiff(referenceText, draft, direction);
 }, [isChecked, referenceText, draft, direction]);

 const summary = useMemo(() => {
  if (!isChecked) return null;
  return summarizeTranslationDiff(diff, direction);
 }, [isChecked, diff, direction]);

 if (!segment) {
  return (
   <Card variant="subtle" padding="lg">
    <Typography as="p" variant="bodySmall" tone="muted" weight="semibold">
     Bài này chưa có đoạn dịch song ngữ để luyện tập.
    </Typography>
   </Card>
  );
 }

 return (
  <div className="grid min-w-0 gap-3">
   <TranslationSegmentNavigator
    activeIndex={activeIndex}
    direction={direction}
    segment={segment}
    segments={segments}
    scoreById={scoreById}
    savedAnswers={savedAnswers}
    onDirectionChange={(nextDirection) => {
     setDirection(nextDirection);
     work.clearSaveError();
    }}
    onMove={move}
   />

   <div className="grid min-w-0 gap-3 xl:grid-cols-[minmax(0,0.92fr)_minmax(0,1.08fr)]">
    <TranslationSourceCard
     direction={direction}
     effectiveDisplayMode={effectiveDisplayMode}
     segment={segment}
     showPinyin={showPinyin}
     sourceAnalysis={sourceAnalysis}
     sourceText={sourceText}
     onTogglePinyin={() => setShowPinyin((prev) => !prev)}
    />

    <Card variant="subtle" padding="md" className="grid min-w-0 content-start gap-3">
     <div className="flex flex-wrap items-center justify-between gap-2">
      <Typography as="h3" variant="cardTitle" weight="black">
       Bản dịch của bạn
      </Typography>
      <Typography variant="caption" tone="muted">
       Ctrl/⌘ ↵ kiểm tra · Ctrl/⌘ ←/→ chuyển đoạn
      </Typography>
     </div>
     <Textarea
      ref={textareaRef}
      value={draft}
      onChange={(event) => work.setDraft(key, event.target.value)}
      placeholder={direction === "zh-vi" ? "Nhập bản dịch tiếng Việt…" : "Nhập câu tiếng Trung…"}
      aria-label="Câu trả lời dịch"
      className="min-h-36"
      autoCapitalize="off"
      autoCorrect="off"
      spellCheck={false}
     />
     <TranslationAnswerActions
      activeIndex={activeIndex}
      checked={isChecked || isRestored}
      canCheckAgain={isChecked && draft.trim() !== ""}
      draft={draft}
      score={score}
      segmentCount={segments.length}
      onCheckAnswer={checkAnswer}
      onEditAgain={editAgain}
      onMove={move}
     />
     {work.saveError ? (
      <Typography as="p" variant="caption" tone="danger">
       {work.saveError}
      </Typography>
     ) : null}
     {!isChecked && previous ? <PreviousTranslationResult answer={previous} /> : null}
     {isChecked && score !== null && summary !== null ? (
      <TranslationEvaluationCard
       score={score}
       history={attempts}
       attemptCount={Math.max(attempts.length, savedAnswers?.answers.get(key)?.attempt_count ?? 0)}
       diff={diff}
       summary={summary}
       direction={direction}
       referenceText={referenceText}
       referenceAnalysis={referenceAnalysis}
       effectiveDisplayMode={effectiveDisplayMode}
       showPinyin={showPinyin}
       sourcePinyin={segment.pinyin}
       onEditAgain={editAgain}
       onNextSegment={() => move(activeIndex + 1)}
       hasNext={activeIndex < segments.length - 1}
      />
     ) : null}
    </Card>
   </div>
  </div>
 );
}
