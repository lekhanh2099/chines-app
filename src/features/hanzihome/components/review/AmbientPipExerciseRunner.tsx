"use client";

import { useEffect, useRef, type ReactNode } from "react";
import { Shuffle, Volume2, X } from "lucide-react";
import { Button } from "@/components/ui/actions/button";
import { Badge } from "@/components/ui/display/badge";
import { Card } from "@/components/ui/layout/card";
import {
 HanziText,
 StudyInstructionText,
 TranslationText,
} from "@/features/hanzihome/components/lesson-overview/hanzi-typography";
import { INTERACTION_REGISTRY } from "@/features/hanzihome/components/practice/exercise-interaction-registry";
import type { UniversalExerciseItem } from "@/features/hanzihome/components/practice/universal-exercise.types";
import { AmbientPipExerciseFooter } from "./AmbientPipExerciseFooter";
import { AmbientPipExerciseSummary } from "./AmbientPipExerciseSummary";
import { useAmbientPipExerciseSession } from "./useAmbientPipExerciseSession";

export type AmbientPipExerciseRunnerProps = {
 readonly items: readonly UniversalExerciseItem[];
 readonly lessonTitle?: string;
 readonly initialPracticeScope?: string;
 readonly onClose?: () => void;
 readonly isFloatingInApp?: boolean;
 readonly isInline?: boolean;
 readonly extraHeaderActions?: ReactNode;
};

function AmbientPipExerciseHeader({
 session,
 currentItem,
 lessonTitle,
 extraHeaderActions,
 onClose,
}: {
 session: ReturnType<typeof useAmbientPipExerciseSession>;
 currentItem: UniversalExerciseItem;
 lessonTitle: string;
 extraHeaderActions?: ReactNode;
 onClose?: () => void;
}) {
 const {
  currentIndex,
  totalCount,
  isCurrentSubmitted,
  isCurrentRequeued,
  isShuffled,
  canShuffle,
  scopeOptions,
  selectedScopeId,
  speak,
  handleToggleShuffle,
  handleSelectScope,
 } = session;
 const progressRatio = totalCount > 0 ? Math.min(1, (currentIndex + 1) / totalCount) : 0;

 return (
  <div className="relative grid gap-1.5 border-b border-border-default/40 bg-surface-muted/30 px-3 py-1.5">
   <div className="absolute inset-x-0 top-0 h-0.5 bg-surface-muted" aria-hidden="true">
    <div
     className="h-full bg-primary transition-[width] duration-300"
     style={{ width: `${progressRatio * 100}%` }}
    />
   </div>
   <div className="flex items-center justify-between gap-2">
    <div className="flex min-w-0 flex-1 items-center gap-1.5 overflow-hidden">
     <Badge variant="accent" size="sm" casing="natural" className="shrink-0">
      {`Câu ${currentIndex + 1}/${totalCount}`}
     </Badge>
     {isCurrentRequeued ? (
      <Badge variant="danger" size="sm" casing="natural" className="shrink-0">
       làm lại
      </Badge>
     ) : null}
     {!extraHeaderActions ? (
      <StudyInstructionText tone="secondary" weight="bold" clamp="one">
       {currentItem.title || lessonTitle}
      </StudyInstructionText>
     ) : null}
    </div>

    <div className="flex shrink-0 items-center gap-1">
     {extraHeaderActions}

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

     <Button
      type="button"
      variant="ghost"
      size="toolbar"
      onClick={() => {
       const shouldSpeakPrompt =
        !isCurrentSubmitted &&
        currentItem.interaction.type === "choice" &&
        !/[\u4e00-\u9fff]/u.test(currentItem.prompt);
       if (shouldSpeakPrompt) {
        speak(currentItem.prompt, { lang: "vi-VN" });
        return;
       }
       speak(
        isCurrentSubmitted && currentItem.audioText ? currentItem.audioText : currentItem.prompt,
       );
      }}
      aria-label="Phát âm câu hỏi"
     >
      <Volume2 className="size-3.5 text-primary" />
     </Button>

     {onClose ? (
      <Button
       type="button"
       variant="ghost"
       size="toolbar"
       onClick={onClose}
       aria-label="Đóng cửa sổ nổi"
      >
       <X className="size-3.5" />
      </Button>
     ) : null}
    </div>
   </div>

   {scopeOptions.length > 1 ? (
    <div className="flex flex-wrap items-center gap-1" role="group" aria-label="Nhóm bài tập">
     {scopeOptions.map((option) => (
      <Button
       key={option.id}
       type="button"
       size="compact"
       variant={selectedScopeId === option.id ? "active" : "ghost"}
       aria-pressed={selectedScopeId === option.id}
       onClick={() => handleSelectScope(option.id)}
      >
       <span>{`${option.label} (${option.count})`}</span>
      </Button>
     ))}
    </div>
   ) : null}
  </div>
 );
}

export function AmbientPipExerciseRunner({
 items: rawItems,
 lessonTitle = "Luyện tập bài tập",
 initialPracticeScope,
 onClose,
 isFloatingInApp = false,
 isInline = false,
 extraHeaderActions,
}: AmbientPipExerciseRunnerProps) {
 const session = useAmbientPipExerciseSession(rawItems, initialPracticeScope);
 const {
  totalCount,
  currentIndex,
  currentItem,
  currentAnswer,
  currentEvaluation,
  isCurrentSubmitted,
  evaluations,
  isCompleted,
  stopSpeech,
  handleAnswerChange,
  handleCheckCurrent,
  handleNext,
  handlePrev,
  handleRetryCurrent,
  handleRestartAll,
  handleRetryMistakes,
 } = session;
 const rootRef = useRef<HTMLDivElement>(null);

 // Keyboard navigation: Ctrl/Cmd+Arrows anywhere, Enter/Esc/Arrows outside inputs
 useEffect(() => {
  const targetWindow = rootRef.current?.ownerDocument.defaultView;
  if (!targetWindow) return;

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

   if (
    e.target instanceof targetWindow.HTMLInputElement ||
    e.target instanceof targetWindow.HTMLTextAreaElement
   ) {
    if (e.key === "Enter" && (e.ctrlKey || e.metaKey)) {
     e.preventDefault();
     if (!isCurrentSubmitted) {
      handleCheckCurrent();
     } else {
      handleNext();
     }
    }
    return;
   }

   if (e.key === "Escape" && isCurrentSubmitted && currentEvaluation === false) {
    e.preventDefault();
    handleRetryCurrent();
    return;
   }

   if (e.key === "Enter") {
    e.preventDefault();
    if (!isCurrentSubmitted) {
     handleCheckCurrent();
    } else {
     handleNext();
    }
   } else if (e.key === "ArrowLeft") {
    e.preventDefault();
    handlePrev();
   } else if (e.key === "ArrowRight") {
    e.preventDefault();
    handleNext();
   }
  };

  targetWindow.addEventListener("keydown", handleKeyDown);
  return () => targetWindow.removeEventListener("keydown", handleKeyDown);
 }, [
  currentEvaluation,
  currentIndex,
  handleCheckCurrent,
  handleNext,
  handlePrev,
  handleRetryCurrent,
  isCurrentSubmitted,
  totalCount,
 ]);

 useEffect(() => {
  return () => {
   stopSpeech();
  };
 }, [stopSpeech]);

 if (totalCount === 0) {
  return (
   <div className="flex h-full w-full items-center justify-center p-4 text-center">
    <StudyInstructionText tone="secondary">
     Không có bài tập nào trong bài học này.
    </StudyInstructionText>
   </div>
  );
 }

 if (isCompleted) {
  return (
   <AmbientPipExerciseSummary
    evaluations={evaluations}
    totalCount={evaluations.size}
    onClose={onClose}
    handleRetryMistakes={handleRetryMistakes}
    handleRestartAll={handleRestartAll}
   />
  );
 }

 if (!currentItem) {
  return null;
 }

 const InteractionComponent = INTERACTION_REGISTRY[currentItem.interaction.type];
 const hasInlineClozeSentence =
  currentItem.interaction.type === "cloze" &&
  Boolean(currentItem.interaction.preText || currentItem.interaction.postText);

 const content = (
  <>
   {/* Top Bar */}
   <AmbientPipExerciseHeader
    session={session}
    currentItem={currentItem}
    lessonTitle={lessonTitle}
    extraHeaderActions={extraHeaderActions}
    onClose={onClose}
   />

   {/* Interactive Body */}
   <div className="flex flex-1 flex-col justify-start gap-2 overflow-y-auto px-3.5 py-2.5">
    {extraHeaderActions && currentItem.title ? (
     <StudyInstructionText variant="caption" tone="muted" weight="semibold" clamp="one">
      {currentItem.title}
     </StudyInstructionText>
    ) : null}

    {/* Prompt & Hint (skip duplicate prompt text when Cloze renders the sentence inline) */}
    {!hasInlineClozeSentence || currentItem.promptTranslation || currentItem.hint ? (
     <div className="grid gap-1.5 text-left">
      {!hasInlineClozeSentence ? (
       <HanziText as="p" size="inherit" weight="bold" leading="relaxed">
        {currentItem.prompt}
       </HanziText>
      ) : null}
      {currentItem.promptTranslation ? (
       <StudyInstructionText variant="caption" tone="secondary">
        {currentItem.promptTranslation}
       </StudyInstructionText>
      ) : null}
      {currentItem.hint ? (
       <div className="flex flex-wrap items-center gap-1">
        <Badge variant="default" size="sm" casing="natural">
         {`Gợi ý: ${currentItem.hint}`}
        </Badge>
       </div>
      ) : null}
     </div>
    ) : null}

    {/* Interaction Component (owns its own inline feedback & wrong-answer diff) */}
    <div className="text-left">
     <InteractionComponent
      key={`${currentItem.id}:${currentIndex}`}
      item={currentItem}
      value={currentAnswer}
      onChange={handleAnswerChange}
      isSubmitted={isCurrentSubmitted}
      isCorrect={currentEvaluation}
      onSubmit={handleCheckCurrent}
      onNext={handleNext}
      onRetry={handleRetryCurrent}
     />
    </div>

    {isCurrentSubmitted &&
    currentItem.category.startsWith("practice_") &&
    currentItem.explanation ? (
     <TranslationText variant="caption" tone="muted" leading="relaxed" wrapping="preWrap">
      {currentItem.explanation}
     </TranslationText>
    ) : null}
   </div>

   {/* Bottom Navigation Toolbar */}
   <AmbientPipExerciseFooter session={session} />
  </>
 );

 if (isFloatingInApp) {
  return (
   <Card
    ref={rootRef}
    variant="elevated"
    padding="none"
    className="fixed bottom-5 right-5 z-50 flex h-84 w-96 max-w-[calc(100vw-2.5rem)] flex-col justify-between overflow-hidden select-none"
   >
    {content}
   </Card>
  );
 }

 if (isInline) {
  return (
   <div
    ref={rootRef}
    className="flex h-96 w-full flex-col justify-between overflow-hidden rounded-xl border border-border-default/60 bg-surface select-none"
   >
    {content}
   </div>
  );
 }

 return (
  <div
   ref={rootRef}
   className="flex h-screen w-screen flex-col justify-between overflow-hidden select-none bg-surface"
  >
   {content}
  </div>
 );
}
