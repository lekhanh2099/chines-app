"use client";

import { useCallback, useMemo, useState } from "react";
import { useFastMandarinSpeech } from "@/features/hanzihome/hooks/useFastMandarinSpeech";
import type { UniversalExerciseRunnerProps } from "./UniversalExerciseRunner";
import { evaluateUniversalAnswer } from "./universal-exercise-adapter";
import type { UniversalExerciseItem } from "./universal-exercise.types";

/** Owns the exercise runner session: active deck, current question, answers and evaluations. */
export function useUniversalExerciseSession({
 rawItems,
 onComplete,
}: {
 rawItems: UniversalExerciseRunnerProps["items"];
 onComplete: UniversalExerciseRunnerProps["onComplete"];
}) {
 const [retryingMistakes, setRetryingMistakes] = useState<readonly UniversalExerciseItem[] | null>(
  null,
 );
 const [prevRawItems, setPrevRawItems] = useState(rawItems);
 const [currentIndex, setCurrentIndex] = useState(0);
 const [answers, setAnswers] = useState<ReadonlyMap<string, string>>(new Map());
 const [submissions, setSubmissions] = useState<ReadonlyMap<string, boolean>>(new Map());
 const [isCompleted, setIsCompleted] = useState(false);

 if (rawItems !== prevRawItems) {
  setPrevRawItems(rawItems);
  setRetryingMistakes(null);
  setCurrentIndex(0);
  setAnswers(new Map());
  setSubmissions(new Map());
  setIsCompleted(false);
 }

 const activeItems = retryingMistakes ?? rawItems;

 const { speak, stop: stopSpeech } = useFastMandarinSpeech();

 // Open answers are submitted for comparison, never counted as correct or incorrect.
 const evaluations = useMemo(() => {
  const scores = new Map(submissions);
  for (const item of activeItems) {
   if (item.interaction.type === "open") scores.delete(item.id);
  }
  return scores;
 }, [activeItems, submissions]);
 const totalCount = activeItems.length;
 const currentItem = activeItems[currentIndex];
 const currentAnswer = currentItem ? (answers.get(currentItem.id) ?? "") : "";
 const currentEvaluation = currentItem ? evaluations.get(currentItem.id) : undefined;
 const isCurrentSubmitted = Boolean(currentItem && submissions.has(currentItem.id));

 const handleAnswerChange = useCallback(
  (value: string) => {
   if (!currentItem) return;
   setAnswers((prev) => new Map(prev).set(currentItem.id, value));
  },
  [currentItem],
 );

 const handleCheckCurrent = useCallback(() => {
  if (!currentItem || !currentAnswer.trim() || isCurrentSubmitted) return;
  const isCorrect = evaluateUniversalAnswer(currentItem, currentAnswer);
  setSubmissions((prev) => new Map(prev).set(currentItem.id, isCorrect));

  // If correct, play audio for linguistic context
  if (isCorrect && currentItem.audioText) {
   speak(currentItem.audioText);
  }
 }, [currentAnswer, currentItem, isCurrentSubmitted, speak]);

 const handleNext = useCallback(() => {
  if (!isCurrentSubmitted || isCompleted) return;
  stopSpeech();
  if (currentIndex + 1 < totalCount) {
   setCurrentIndex((prev) => prev + 1);
  } else {
   setIsCompleted(true);
   const correctCount = Array.from(evaluations.values()).filter(Boolean).length;
   onComplete?.({ total: evaluations.size, correct: correctCount });
  }
 }, [
  currentIndex,
  evaluations,
  isCompleted,
  isCurrentSubmitted,
  onComplete,
  stopSpeech,
  totalCount,
 ]);

 const handlePrev = useCallback(() => {
  stopSpeech();
  if (currentIndex > 0) {
   setCurrentIndex((prev) => prev - 1);
  }
 }, [currentIndex, stopSpeech]);

 const handleRetryCurrent = useCallback(() => {
  if (!currentItem) return;
  stopSpeech();
  setSubmissions((prev) => {
   const next = new Map(prev);
   next.delete(currentItem.id);
   return next;
  });
 }, [currentItem, stopSpeech]);

 const handleRetryMistakes = useCallback(() => {
  stopSpeech();
  const mistakeItems = activeItems.filter((item) => evaluations.get(item.id) === false);
  if (mistakeItems.length > 0) {
   setRetryingMistakes(mistakeItems);
   setCurrentIndex(0);
   setAnswers(new Map());
   setSubmissions(new Map());
   setIsCompleted(false);
  }
 }, [activeItems, evaluations, stopSpeech]);

 const handleRestartAll = useCallback(() => {
  stopSpeech();
  setRetryingMistakes(null);
  setCurrentIndex(0);
  setAnswers(new Map());
  setSubmissions(new Map());
  setIsCompleted(false);
 }, [stopSpeech]);

 return {
  totalCount,
  currentIndex,
  currentItem,
  currentAnswer,
  currentEvaluation,
  isCurrentSubmitted,
  evaluations,
  isCompleted,
  speak,
  handleAnswerChange,
  handleCheckCurrent,
  handleNext,
  handlePrev,
  handleRetryCurrent,
  handleRetryMistakes,
  handleRestartAll,
 };
}
