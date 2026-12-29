"use client";

import { useEffect, type ReactNode } from "react";
import { CheckCircle2, Shuffle, Volume2 } from "lucide-react";
import { Card } from "@/components/ui/layout/card";
import { Button } from "@/components/ui/actions/button";
import { Badge } from "@/components/ui/display/badge";
import { Typography } from "@/components/ui/display/typography";
import {
 HanziText,
 StudyInstructionText,
 TranslationText,
} from "@/features/hanzihome/components/lesson-overview/hanzi-typography";
import { INTERACTION_REGISTRY } from "./exercise-interaction-registry";
import { UniversalExerciseActionBar } from "./UniversalExerciseActionBar";
import { UniversalExerciseSummary } from "./UniversalExerciseSummary";
import type { NewSavedAnswer } from "@/features/hanzihome/practice/saved-answers/useSavedAnswers";
import type { UniversalExerciseItem } from "./universal-exercise.types";
import { useUniversalExerciseSession } from "./useUniversalExerciseSession";

export type UniversalExerciseRunnerProps = {
 readonly items: readonly UniversalExerciseItem[];
 readonly title?: string;
 readonly description?: string;
 readonly onClose?: () => void;
 readonly onComplete?: (score: { total: number; correct: number }) => void;
 readonly extraActions?: ReactNode;
 /** Earlier answers by item id. The questions start with them, not checked yet. */
 readonly previousAnswers?: ReadonlyMap<string, string>;
 /** Called with every newly checked answer. An open question has no score. */
 readonly onAnswer?: (
  item: UniversalExerciseItem,
  answer: string,
  scorePercent: NewSavedAnswer["scorePercent"],
 ) => void;
};

export function UniversalExerciseRunner({
 items: rawItems,
 title = "Luyện tập bài học",
 description = "Hoàn thành từng câu hỏi để củng cố kiến thức ngữ pháp và từ vựng",
 onClose,
 onComplete,
 extraActions,
 previousAnswers,
 onAnswer,
}: UniversalExerciseRunnerProps) {
 const session = useUniversalExerciseSession({ rawItems, onComplete, previousAnswers, onAnswer });
 const {
  totalCount,
  currentIndex,
  currentItem,
  currentAnswer,
  currentEvaluation,
  isCurrentSubmitted,
  isCurrentRequeued,
  isShuffled,
  canShuffle,
  evaluations,
  isCompleted,
  speak,
  handleAnswerChange,
  handleCheckCurrent,
  handleNext,
  handlePrev,
  handleRetryCurrent,
  handleToggleShuffle,
  handleRetryMistakes,
  handleRestartAll,
 } = session;

 // Keyboard shortcuts (Enter check/next, Esc retry, Ctrl/Cmd+Arrows or Arrows prev/next)
 useEffect(() => {
  const handleKeyDown = (e: KeyboardEvent) => {
   if (e.isComposing) return;

   if ((e.ctrlKey || e.metaKey) && !e.altKey) {
    if (e.key === "ArrowLeft" && currentIndex > 0) {
     e.preventDefault();
     handlePrev();
     return;
    }
    if (e.key === "ArrowRight" && currentIndex + 1 < totalCount) {
     e.preventDefault();
     handleNext();
     return;
    }
   }

   // An answer field handles its own Enter/Esc, and the page may hold fields of other exercises.
   if (e.target instanceof HTMLInputElement || e.target instanceof HTMLTextAreaElement) return;

   if (e.key === "Escape" && isCurrentSubmitted && currentEvaluation === false) {
    e.preventDefault();
    handleRetryCurrent();
    return;
   }

   if (e.key === "Enter") {
    e.preventDefault();
    if (!isCurrentSubmitted) {
     if (currentAnswer.trim()) {
      handleCheckCurrent();
     }
    } else {
     handleNext();
    }
    return;
   }

   if (e.key === "ArrowLeft" && currentIndex > 0) {
    e.preventDefault();
    handlePrev();
   } else if (e.key === "ArrowRight" && currentIndex + 1 < totalCount) {
    e.preventDefault();
    handleNext();
   }
  };

  window.addEventListener("keydown", handleKeyDown);
  return () => window.removeEventListener("keydown", handleKeyDown);
 }, [
  currentAnswer,
  currentEvaluation,
  currentIndex,
  handleCheckCurrent,
  handleNext,
  handlePrev,
  handleRetryCurrent,
  isCurrentSubmitted,
  totalCount,
 ]);

 if (totalCount === 0) {
  return (
   <Card variant="subtle" padding="lg" className="text-center">
    <Typography variant="body" tone="secondary">
     Không có câu hỏi luyện tập nào trong bài học này.
    </Typography>
   </Card>
  );
 }

 // Summary Screen
 if (isCompleted) {
  return (
   <UniversalExerciseSummary
    evaluations={evaluations}
    totalCount={evaluations.size}
    description={description}
    onClose={onClose}
    handleRetryMistakes={handleRetryMistakes}
    handleRestartAll={handleRestartAll}
   />
  );
 }

 if (!currentItem) return null;

 const InteractionView = INTERACTION_REGISTRY[currentItem.interaction.type];
 const hasInlineClozeSentence =
  currentItem.interaction.type === "cloze" &&
  Boolean(currentItem.interaction.preText || currentItem.interaction.postText);
 const progressPercent = ((currentIndex + 1) / totalCount) * 100;
 const correctCount = Array.from(evaluations.values()).filter(Boolean).length;

 return (
  <div className="grid gap-4">
   {/* Optional Runner Title Header */}
   {title ? (
    <div className="grid gap-0.5 pb-0.5">
     <Typography as="h3" variant="sectionTitle" weight="bold">
      {title}
     </Typography>
     {description ? (
      <Typography variant="bodySmall" tone="secondary">
       {description}
      </Typography>
     ) : null}
    </div>
   ) : null}

   {/* Header & Progress Bar */}
   <div className="grid gap-2">
    <div className="flex flex-wrap items-center justify-between gap-2">
     <div className="flex min-w-0 items-center gap-2">
      <Badge variant="accent" size="md" casing="natural">
       {`Câu ${currentIndex + 1} / ${totalCount}`}
      </Badge>
      {isCurrentRequeued ? (
       <Badge
        variant="danger"
        size="sm"
        casing="natural"
        title="Câu bạn vừa làm sai, luyện lại ngay"
       >
        làm lại
       </Badge>
      ) : null}
      {currentItem.title ? (
       <StudyInstructionText tone="secondary" weight="bold">
        {currentItem.title}
       </StudyInstructionText>
      ) : null}
     </div>

     <div className="flex items-center gap-2">
      {evaluations.size > 0 ? (
       <div className="flex items-center gap-1 text-xs font-semibold text-muted-foreground">
        <CheckCircle2 className="size-3.5 text-success" />
        <span>{`${correctCount}/${evaluations.size} đúng`}</span>
       </div>
      ) : null}
      {canShuffle ? (
       <Button
        type="button"
        variant={isShuffled ? "active" : "ghost"}
        size="toolbar"
        onClick={handleToggleShuffle}
        title={
         isShuffled ? "Đang xáo trộn (Bấm để theo thứ tự gốc)" : "Xáo trộn câu hỏi (Ngẫu nhiên)"
        }
        aria-label={isShuffled ? "Tắt xáo trộn câu hỏi" : "Bật xáo trộn câu hỏi"}
        aria-pressed={isShuffled}
       >
        <Shuffle className="size-3.5" />
       </Button>
      ) : null}
      {extraActions}
     </div>
    </div>

    {/* Linear progress bar */}
    <div className="h-1.5 w-full overflow-hidden rounded-full bg-border-default/40">
     <div
      className="h-full bg-primary transition-all duration-300 ease-out"
      style={{ inlineSize: `${progressPercent}%` }}
     />
    </div>
   </div>

   {/* Main Interactive Question Card */}
   <Card variant="default" padding="md" className="grid gap-4">
    {/* Prompt Area */}
    {!hasInlineClozeSentence ||
    currentItem.promptTranslation ||
    currentItem.hint ||
    currentItem.audioText ? (
     <div className="grid gap-2">
      <div className="flex items-start justify-between gap-2">
       <div className="grid flex-1 gap-1">
        {!hasInlineClozeSentence ? (
         <HanziText as="h3" size="large" weight="bold" leading="relaxed">
          {currentItem.prompt}
         </HanziText>
        ) : null}
        {currentItem.promptTranslation ? (
         <StudyInstructionText tone="secondary" variant="bodySmall">
          {currentItem.promptTranslation}
         </StudyInstructionText>
        ) : null}
       </div>

       {currentItem.audioText ? (
        <Button
         type="button"
         variant="ghost"
         size="icon-xs"
         onClick={() => {
          if (currentItem.audioText)
           speak(isCurrentSubmitted ? currentItem.audioText : currentItem.prompt);
         }}
         aria-label="Phát âm câu hỏi"
        >
         <Volume2 className="size-4 text-muted-foreground hover:text-primary" />
        </Button>
       ) : null}
      </div>

      {currentItem.hint ? (
       <div className="flex items-center gap-1.5 pt-0.5">
        <Badge variant="default" size="sm" casing="natural">
         {`Gợi ý: ${currentItem.hint}`}
        </Badge>
       </div>
      ) : null}
     </div>
    ) : null}

    {/* Render the interaction component via Registry without any switch or if/else */}
    <div className="pt-1">
     <InteractionView
      key={`${currentItem.id}:${currentIndex}`}
      item={currentItem}
      value={currentAnswer}
      isSubmitted={isCurrentSubmitted}
      isCorrect={currentEvaluation}
      onChange={handleAnswerChange}
      onSubmit={handleCheckCurrent}
      onNext={handleNext}
      onRetry={handleRetryCurrent}
     />
    </div>

    {isCurrentSubmitted &&
    currentItem.category.startsWith("practice_") &&
    currentItem.explanation ? (
     <TranslationText variant="bodySmall" tone="muted" leading="relaxed" wrapping="preWrap">
      {currentItem.explanation}
     </TranslationText>
    ) : null}

    {/* Question Action Toolbar */}
    <UniversalExerciseActionBar session={session} />
   </Card>
  </div>
 );
}
