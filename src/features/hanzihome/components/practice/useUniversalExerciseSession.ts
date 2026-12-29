"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { useFastMandarinSpeech } from "@/features/hanzihome/hooks/useFastMandarinSpeech";
import type { UniversalExerciseRunnerProps } from "./UniversalExerciseRunner";
import { evaluateUniversalAnswer } from "./universal-exercise-adapter";
import type { UniversalExerciseItem } from "./universal-exercise.types";

/** A wrong question returns this many slots later in the same session, matching word dictation. */
const EXERCISE_REQUEUE_GAP = 4;
const MIN_ITEMS_FOR_REQUEUE = 3;

type ExerciseQueue = {
 readonly baseLength: number;
 readonly order: readonly number[];
 /** Base deck indexes already re-queued once this session. */
 readonly requeued: readonly number[];
};

const UNUSED_QUEUE: ExerciseQueue = {
 baseLength: -1,
 order: [],
 requeued: [],
};

function shuffleExerciseIndices(length: number, random: () => number = Math.random): number[] {
 const indices = Array.from({ length }, (_, index) => index);
 for (let i = indices.length - 1; i > 0; i -= 1) {
  const j = Math.floor(random() * (i + 1));
  const temp = indices[i];
  indices[i] = indices[j] ?? j;
  indices[j] = temp ?? i;
 }
 return indices;
}

function shiftSlotMap<T>(map: ReadonlyMap<number, T>, position: number): Map<number, T> {
 return new Map(
  Array.from(map, ([index, value]): [number, T] => [index >= position ? index + 1 : index, value]),
 );
}

/** Owns the exercise runner session: active deck, shuffle, wrong-answer requeue, answers and evaluations. */
export function useUniversalExerciseSession({
 rawItems,
 onComplete,
 previousAnswers,
 onAnswer,
}: {
 rawItems: UniversalExerciseRunnerProps["items"];
} & Pick<UniversalExerciseRunnerProps, "onComplete" | "previousAnswers" | "onAnswer">) {
 const [retryingMistakes, setRetryingMistakes] = useState<readonly UniversalExerciseItem[] | null>(
  null,
 );
 const [shuffledIndices, setShuffledIndices] = useState<readonly number[] | null>(null);
 const [queue, setQueue] = useState<ExerciseQueue>(UNUSED_QUEUE);
 const [prevRawItems, setPrevRawItems] = useState(rawItems);
 const [currentIndex, setCurrentIndex] = useState(0);
 const [answers, setAnswers] = useState<ReadonlyMap<number, string>>(new Map());
 const [submissions, setSubmissions] = useState<ReadonlyMap<number, boolean>>(new Map());
 const [isCompleted, setIsCompleted] = useState(false);
 // Doing the deck or its mistakes again starts blank.
 const [startsBlank, setStartsBlank] = useState(false);

 const autoNextTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

 if (rawItems !== prevRawItems) {
  setPrevRawItems(rawItems);
  setRetryingMistakes(null);
  setShuffledIndices(null);
  setQueue(UNUSED_QUEUE);
  setCurrentIndex(0);
  setAnswers(new Map());
  setSubmissions(new Map());
  setIsCompleted(false);
  setStartsBlank(false);
 }

 const baseItems = retryingMistakes ?? rawItems;
 const isShuffled = shuffledIndices !== null && shuffledIndices.length === baseItems.length;
 const orderedItems = useMemo<readonly UniversalExerciseItem[]>(
  () =>
   isShuffled && shuffledIndices
    ? shuffledIndices.map((idx) => baseItems[idx] ?? baseItems[0])
    : baseItems,
  [baseItems, isShuffled, shuffledIndices],
 );

 const isQueueCurrent = queue.baseLength === orderedItems.length;
 const queueOrder = useMemo<readonly number[]>(
  () =>
   isQueueCurrent ? queue.order : Array.from({ length: orderedItems.length }, (_, index) => index),
  [isQueueCurrent, orderedItems.length, queue.order],
 );
 const requeuedIndexes = useMemo<readonly number[]>(
  () => (isQueueCurrent ? queue.requeued : []),
  [isQueueCurrent, queue.requeued],
 );
 const activeItems = useMemo<readonly UniversalExerciseItem[]>(
  () => queueOrder.map((idx) => orderedItems[idx] ?? orderedItems[0]),
  [orderedItems, queueOrder],
 );

 const { speak, stop: stopSpeech } = useFastMandarinSpeech();

 const cancelAutoNext = useCallback(() => {
  if (autoNextTimerRef.current !== null) {
   clearTimeout(autoNextTimerRef.current);
   autoNextTimerRef.current = null;
  }
 }, []);

 useEffect(() => {
  return () => {
   cancelAutoNext();
  };
 }, [cancelAutoNext]);

 // First checked result per distinct item id (open answers are never counted as right/wrong).
 const evaluations = useMemo(() => {
  const scores = new Map<string, boolean>();
  activeItems.forEach((item, slotIndex) => {
   if (item.interaction.type === "open") return;
   const submitted = submissions.get(slotIndex);
   if (submitted !== undefined && !scores.has(item.id)) {
    scores.set(item.id, submitted);
   }
  });
  return scores;
 }, [activeItems, submissions]);

 const totalCount = activeItems.length;
 const currentItem = activeItems[currentIndex];
 const currentDeckIndex = queueOrder[currentIndex];
 const isCurrentRequeued =
  currentDeckIndex !== undefined && queueOrder.indexOf(currentDeckIndex) < currentIndex;
 const typedAnswer = answers.get(currentIndex);
 const previousAnswer =
  currentItem && !startsBlank && !isCurrentRequeued
   ? previousAnswers?.get(currentItem.id)
   : undefined;
 const currentAnswer = typedAnswer ?? (previousAnswer || "");
 const currentSubmission = submissions.get(currentIndex);
 const currentEvaluation =
  currentItem && currentItem.interaction.type !== "open" ? currentSubmission : undefined;
 const isCurrentSubmitted = currentSubmission !== undefined;

 const handleAnswerChange = useCallback(
  (value: string) => {
   if (!currentItem) return;
   cancelAutoNext();
   setSubmissions((prev) => {
    if (!prev.has(currentIndex)) return prev;
    const next = new Map(prev);
    next.delete(currentIndex);
    return next;
   });
   setAnswers((prev) => new Map(prev).set(currentIndex, value));
  },
  [cancelAutoNext, currentIndex, currentItem],
 );

 const advanceToNext = useCallback(
  (nextEvaluations: ReadonlyMap<string, boolean>) => {
   cancelAutoNext();
   stopSpeech();
   if (currentIndex + 1 < totalCount) {
    setCurrentIndex((prev) => prev + 1);
   } else {
    setIsCompleted(true);
    const correctCount = Array.from(nextEvaluations.values()).filter(Boolean).length;
    onComplete?.({ total: nextEvaluations.size, correct: correctCount });
   }
  },
  [cancelAutoNext, currentIndex, onComplete, stopSpeech, totalCount],
 );

 const handleNext = useCallback(() => {
  if (isCompleted) return;
  if (currentIndex + 1 >= totalCount && !isCurrentSubmitted && evaluations.size === 0) return;
  advanceToNext(evaluations);
 }, [advanceToNext, currentIndex, evaluations, isCompleted, isCurrentSubmitted, totalCount]);

 const handleCheckCurrent = useCallback(() => {
  if (!currentItem || !currentAnswer.trim() || isCurrentSubmitted) return;
  cancelAutoNext();
  const isOpen = currentItem.interaction.type === "open";
  const isCorrect = evaluateUniversalAnswer(currentItem, currentAnswer);

  const shouldRequeue =
   !isOpen &&
   !isCorrect &&
   orderedItems.length >= MIN_ITEMS_FOR_REQUEUE &&
   currentDeckIndex !== undefined &&
   !requeuedIndexes.includes(currentDeckIndex);
  const requeuePosition = shouldRequeue
   ? Math.min(queueOrder.length, currentIndex + EXERCISE_REQUEUE_GAP)
   : -1;

  if (shouldRequeue && currentDeckIndex !== undefined && requeuePosition >= 0) {
   setQueue({
    baseLength: orderedItems.length,
    order: [
     ...queueOrder.slice(0, requeuePosition),
     currentDeckIndex,
     ...queueOrder.slice(requeuePosition),
    ],
    requeued: [...requeuedIndexes, currentDeckIndex],
   });
   setAnswers((prev) => shiftSlotMap(prev, requeuePosition));
  }

  setSubmissions((prev) => {
   const next = new Map(prev).set(currentIndex, isCorrect);
   return requeuePosition >= 0 ? shiftSlotMap(next, requeuePosition) : next;
  });

  // An earlier answer that was not touched is saved already.
  if (typedAnswer !== undefined) {
   onAnswer?.(currentItem, currentAnswer, isOpen ? null : isCorrect ? 100 : 0);
  }

  const nextEvaluations = new Map(evaluations);
  if (!isOpen && !nextEvaluations.has(currentItem.id)) {
   nextEvaluations.set(currentItem.id, isCorrect);
  }

  if (isCorrect) {
   const scheduleAutoAdvance = (delayMs: number) => {
    if (totalCount <= 1) return;
    cancelAutoNext();
    autoNextTimerRef.current = setTimeout(() => {
     autoNextTimerRef.current = null;
     advanceToNext(nextEvaluations);
    }, delayMs);
   };
   if (currentItem.audioText) {
    speak(currentItem.audioText, {
     onFinish: () => scheduleAutoAdvance(500),
    });
   } else {
    scheduleAutoAdvance(900);
   }
  }
 }, [
  advanceToNext,
  cancelAutoNext,
  currentAnswer,
  currentDeckIndex,
  currentIndex,
  currentItem,
  evaluations,
  isCurrentSubmitted,
  onAnswer,
  orderedItems.length,
  queueOrder,
  requeuedIndexes,
  speak,
  totalCount,
  typedAnswer,
 ]);

 const handlePrev = useCallback(() => {
  cancelAutoNext();
  stopSpeech();
  if (currentIndex > 0) {
   setCurrentIndex((prev) => prev - 1);
  }
 }, [cancelAutoNext, currentIndex, stopSpeech]);

 const handleRetryCurrent = useCallback(() => {
  if (!currentItem) return;
  cancelAutoNext();
  stopSpeech();
  setSubmissions((prev) => {
   if (!prev.has(currentIndex)) return prev;
   const next = new Map(prev);
   next.delete(currentIndex);
   return next;
  });
 }, [cancelAutoNext, currentIndex, currentItem, stopSpeech]);

 const handleToggleShuffle = useCallback(() => {
  if (baseItems.length <= 1) return;
  cancelAutoNext();
  stopSpeech();
  setShuffledIndices((prev) =>
   prev !== null && prev.length === baseItems.length
    ? null
    : shuffleExerciseIndices(baseItems.length),
  );
  setQueue(UNUSED_QUEUE);
  setCurrentIndex(0);
  setAnswers(new Map());
  setSubmissions(new Map());
  setIsCompleted(false);
 }, [baseItems.length, cancelAutoNext, stopSpeech]);

 const handleRetryMistakes = useCallback(() => {
  cancelAutoNext();
  stopSpeech();
  const seenIds = new Set<string>();
  const mistakeItems = orderedItems.filter((item) => {
   if (seenIds.has(item.id)) return false;
   seenIds.add(item.id);
   return evaluations.get(item.id) === false;
  });
  if (mistakeItems.length > 0) {
   setRetryingMistakes(mistakeItems);
   setShuffledIndices(null);
   setQueue(UNUSED_QUEUE);
   setCurrentIndex(0);
   setAnswers(new Map());
   setSubmissions(new Map());
   setIsCompleted(false);
   setStartsBlank(true);
  }
 }, [cancelAutoNext, evaluations, orderedItems, stopSpeech]);

 const handleRestartAll = useCallback(() => {
  cancelAutoNext();
  stopSpeech();
  setRetryingMistakes(null);
  setShuffledIndices(null);
  setQueue(UNUSED_QUEUE);
  setCurrentIndex(0);
  setAnswers(new Map());
  setSubmissions(new Map());
  setIsCompleted(false);
  setStartsBlank(true);
 }, [cancelAutoNext, stopSpeech]);

 return {
  totalCount,
  currentIndex,
  currentItem,
  currentAnswer,
  currentEvaluation,
  isCurrentSubmitted,
  isCurrentRequeued,
  isShuffled,
  canShuffle: baseItems.length > 1,
  evaluations,
  isCompleted,
  speak,
  stopSpeech,
  handleAnswerChange,
  handleCheckCurrent,
  handleNext,
  handlePrev,
  handleRetryCurrent,
  handleToggleShuffle,
  handleRestartAll,
  handleRetryMistakes,
 };
}
