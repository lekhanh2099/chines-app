"use client";

import { useEffect, useRef, useState } from "react";
import { ContextualHanzi } from "@/features/hanzihome/components/reading/ContextualReaderText";
import { ActionCard } from "@/components/ui/actions/action-card";
import { Typography } from "@/components/ui/display/typography";
import {
 HanziText,
 StudyInstructionText,
} from "@/features/hanzihome/components/lesson-overview/hanzi-typography";
import type { HanziHomeVocabItem } from "@/features/hanzihome/types";
import { getVocabDisplayMeaning } from "@/features/hanzihome/utils/vocab-item";
import { cn } from "@/lib/utils";
import type { usePipAutoAdvance } from "./usePipAutoAdvance";

const SWIPE_THRESHOLD_PX = 48;
const MAX_DRAG_OFFSET_PX = 96;
const SWIPE_EXIT_MS = 120;

/** Clickable and swipeable flip surface: Hanzi + context sentence on the front, pinyin / meaning on the back. */
export function AmbientPipFlashcardSurface({
 currentItem,
 isFlipped,
 transitionDirection = 0,
 onToggleFlip,
 onPrev,
 onNext,
 speakTracked,
}: {
 currentItem: HanziHomeVocabItem;
 isFlipped: boolean;
 transitionDirection?: number;
 onToggleFlip: () => void;
 onPrev?: () => void;
 onNext?: () => void;
 speakTracked: ReturnType<typeof usePipAutoAdvance>["speakTracked"];
}) {
 const example = currentItem.examples[0];
 const exampleSource = example?.source_ref;
 const pointerStartRef = useRef<{
  pointerId: number;
  x: number;
  y: number;
  horizontal: boolean;
 } | null>(null);
 const suppressClickRef = useRef(false);
 const swipeTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
 const [dragOffset, setDragOffset] = useState(0);
 const [isDragging, setIsDragging] = useState(false);
 const [exitDirection, setExitDirection] = useState(0);

 useEffect(() => {
  return () => {
   if (swipeTimerRef.current !== null) {
    clearTimeout(swipeTimerRef.current);
   }
  };
 }, []);

 const clearSwipeTimer = () => {
  if (swipeTimerRef.current !== null) {
   clearTimeout(swipeTimerRef.current);
   swipeTimerRef.current = null;
  }
 };

 const handlePointerDown = (event: React.PointerEvent<HTMLDivElement>) => {
  if (!event.isPrimary) return;
  if (event.pointerType === "mouse" && event.button !== 0) return;
  clearSwipeTimer();
  setExitDirection(0);
  pointerStartRef.current = {
   pointerId: event.pointerId,
   x: event.clientX,
   y: event.clientY,
   horizontal: false,
  };
  suppressClickRef.current = false;
  setDragOffset(0);
  setIsDragging(false);
 };

 const handlePointerMove = (event: React.PointerEvent<HTMLDivElement>) => {
  const start = pointerStartRef.current;
  if (!start || event.pointerId !== start.pointerId) return;
  const dx = event.clientX - start.x;
  const dy = event.clientY - start.y;
  if (!start.horizontal && Math.abs(dx) > 10 && Math.abs(dx) > Math.abs(dy) * 1.2) {
   start.horizontal = true;
   setIsDragging(true);
   event.currentTarget.setPointerCapture?.(event.pointerId);
  }
  if (start.horizontal) {
   setDragOffset(Math.max(-MAX_DRAG_OFFSET_PX, Math.min(MAX_DRAG_OFFSET_PX, dx)));
  }
 };

 const handlePointerUp = (event: React.PointerEvent<HTMLDivElement>) => {
  const start = pointerStartRef.current;
  if (!start || event.pointerId !== start.pointerId) return;
  pointerStartRef.current = null;
  setIsDragging(false);
  if (!start.horizontal) {
   setDragOffset(0);
   return;
  }
  const dx = event.clientX - start.x;
  if (Math.abs(dx) >= SWIPE_THRESHOLD_PX) {
   suppressClickRef.current = true;
   const direction = dx < 0 ? 1 : -1;
   const reducedMotion =
    typeof window !== "undefined" && window.matchMedia("(prefers-reduced-motion: reduce)").matches;
   if (reducedMotion) {
    setDragOffset(0);
    if (direction > 0) onNext?.();
    else onPrev?.();
    return;
   }
   setExitDirection(direction);
   setDragOffset(direction > 0 ? -120 : 120);
   clearSwipeTimer();
   swipeTimerRef.current = setTimeout(() => {
    swipeTimerRef.current = null;
    setExitDirection(0);
    setDragOffset(0);
    if (direction > 0) onNext?.();
    else onPrev?.();
   }, SWIPE_EXIT_MS);
  } else {
   setDragOffset(0);
  }
 };

 const handlePointerCancel = (event: React.PointerEvent<HTMLDivElement>) => {
  const start = pointerStartRef.current;
  if (!start || event.pointerId !== start.pointerId) return;
  pointerStartRef.current = null;
  setIsDragging(false);
  setDragOffset(0);
 };

 const handleClickCapture = (event: React.MouseEvent<HTMLDivElement>) => {
  if (suppressClickRef.current) {
   suppressClickRef.current = false;
   event.preventDefault();
   event.stopPropagation();
  }
 };

 const dragRotation = dragOffset * 0.035;
 const dragOpacity = exitDirection !== 0 ? 0 : Math.max(0.55, 1 - Math.abs(dragOffset) / 220);
 const entryAnimationClass =
  exitDirection === 0 && !isDragging && transitionDirection !== 0
   ? transitionDirection > 0
    ? "motion-safe:animate-in motion-safe:fade-in-0 motion-safe:slide-in-from-right-6 motion-safe:duration-200"
    : "motion-safe:animate-in motion-safe:fade-in-0 motion-safe:slide-in-from-left-6 motion-safe:duration-200"
   : undefined;

 return (
  <div
   className="relative flex flex-1 touch-pan-y flex-col justify-center overflow-hidden px-4 py-2 text-center"
   onPointerDown={handlePointerDown}
   onPointerMove={handlePointerMove}
   onPointerUp={handlePointerUp}
   onPointerCancel={handlePointerCancel}
   onClickCapture={handleClickCapture}
  >
   <ActionCard
    surface="flush"
    onClick={onToggleFlip}
    className="absolute inset-0 h-full w-full"
    aria-label="Lật thẻ xem phiên âm hoặc nghĩa"
   />

   <div
    key={currentItem.runtimeId}
    className={cn(
     "pointer-events-none relative z-10 grid gap-2",
     !isDragging &&
      "motion-safe:transition-[transform,opacity] motion-safe:duration-150 motion-safe:ease-out",
     entryAnimationClass,
    )}
    style={
     dragOffset !== 0 || exitDirection !== 0
      ? {
         transform: `translateX(${dragOffset}px) rotate(${dragRotation}deg)`,
         opacity: dragOpacity,
        }
      : undefined
    }
   >
    {!isFlipped ? (
     /* Front: Hanzi Hero + Context Sentence */
     <div className="grid gap-2">
      <div className="flex items-center justify-center gap-2">
       <HanziText as="h3" size="card" weight="black" tracking="normal">
        <ContextualHanzi
         text={currentItem.hanzi}
         pinyin={currentItem.pinyin}
         onSpeak={() => speakTracked(currentItem.hanzi, { rate: 1.15 })}
        />
       </HanziText>
      </div>

      {example ? (
       <div className="mx-auto flex max-w-xs items-start gap-1.5 rounded-xl border border-border-default/50 bg-bg-subtle p-2 text-left tactile:border-transparent tactile:bg-surface-muted/75 tactile:shadow-tactile-inset">
        <div className="flex-1">
         <HanziText as="p" size="inherit" weight="semibold" leading="relaxed">
          <ContextualHanzi
           text={example.zh}
           pinyin={example.pinyin}
           keyword={currentItem.hanzi}
           onSpeak={() => speakTracked(example.zh)}
          />
         </HanziText>
        </div>
       </div>
      ) : null}

      <StudyInstructionText variant="caption" tone="muted">
       <span className="sm:hidden">Chạm để lật · Vuốt trái/phải để đổi thẻ</span>
       <span className="hidden sm:inline">Nhấn hoặc Space để lật · ← → đổi thẻ · R nghe lại</span>
      </StudyInstructionText>
     </div>
    ) : (
     /* Back: Pinyin, Hanviet, Meaning, Sentence Translation */
     <div className="grid gap-1.5">
      <div className="flex flex-wrap items-center justify-center gap-1.5">
       <StudyInstructionText tone="accent" weight="bold">
        {currentItem.pinyin}
       </StudyInstructionText>
       {currentItem.meaning.hanviet ? (
        <>
         <StudyInstructionText tone="muted">·</StudyInstructionText>
         <StudyInstructionText tone="default" weight="bold">
          {currentItem.meaning.hanviet}
         </StudyInstructionText>
        </>
       ) : null}
      </div>

      <StudyInstructionText tone="secondary" weight="semibold">
       {getVocabDisplayMeaning(currentItem)}
      </StudyInstructionText>

      {example ? (
       <div className="mx-auto flex max-w-xs items-start gap-1.5 rounded-xl border border-border-default/50 bg-bg-subtle p-2 text-left tactile:border-transparent tactile:bg-surface-muted/75 tactile:shadow-tactile-inset">
        <div className="grid flex-1 gap-1">
         {exampleSource === "Ngữ pháp" || exampleSource === "Bài tập" ? (
          <Typography variant="bodySmall" tone="muted">
           {exampleSource}
          </Typography>
         ) : null}
         <HanziText as="p" size="inherit" weight="semibold" leading="relaxed">
          <ContextualHanzi
           text={example.zh}
           pinyin={example.pinyin}
           keyword={currentItem.hanzi}
           onSpeak={() => speakTracked(example.zh)}
          />
         </HanziText>
         {example.vi ? (
          <StudyInstructionText tone="secondary" variant="caption">
           {example.vi}
          </StudyInstructionText>
         ) : null}
        </div>
       </div>
      ) : null}

      <StudyInstructionText variant="caption" tone="muted">
       <span className="sm:hidden">Chạm để lật lại · Vuốt trái/phải để đổi thẻ</span>
       <span className="hidden sm:inline">
        Nhấn hoặc Space để lật lại · ← → đổi thẻ · R nghe lại
       </span>
      </StudyInstructionText>
     </div>
    )}
   </div>
  </div>
 );
}
