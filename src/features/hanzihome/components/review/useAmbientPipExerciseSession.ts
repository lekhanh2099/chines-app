"use client";

import { useCallback, useMemo, useState } from "react";
import { useFastMandarinSpeech } from "@/features/hanzihome/hooks/useFastMandarinSpeech";
import { evaluateUniversalAnswer } from "@/features/hanzihome/components/practice/universal-exercise-adapter";
import type { UniversalExerciseItem } from "@/features/hanzihome/components/practice/universal-exercise.types";
import type { AmbientPipExerciseRunnerProps } from "./AmbientPipExerciseRunner";

/** Owns the PiP exercise session: active deck, current question, answers and evaluations. */
export function useAmbientPipExerciseSession(rawItems: AmbientPipExerciseRunnerProps["items"]) {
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
  }
 }, [currentIndex, isCompleted, isCurrentSubmitted, stopSpeech, totalCount]);

 const handlePrev = useCallback(() => {
  stopSpeech();
  if (currentIndex > 0) {
   setCurrentIndex((prev) => prev - 1);
  }
 }, [currentIndex, stopSpeech]);

 const handleRetryCurrent = useCallback(() => {
  if (!currentItem) return;
  stopSpeech();
  setAnswers((prev) => {
   const next = new Map(prev);
   next.delete(currentItem.id);
   return next;
  });
  setSubmissions((prev) => {
   const next = new Map(prev);
   next.delete(currentItem.id);
   return next;
  });
 }, [currentItem, stopSpeech]);

 const handleRestartAll = useCallback(() => {
  stopSpeech();
  setRetryingMistakes(null);
  setAnswers(new Map());
  setSubmissions(new Map());
  setCurrentIndex(0);
  setIsCompleted(false);
 }, [stopSpeech]);

 const handleRetryMistakes = useCallback(() => {
  stopSpeech();
  const mistakes = activeItems.filter((item) => evaluations.get(item.id) === false);
  if (mistakes.length === 0) return;
  setRetryingMistakes(mistakes);
  setAnswers(new Map());
  setSubmissions(new Map());
  setCurrentIndex(0);
  setIsCompleted(false);
 }, [activeItems, evaluations, stopSpeech]);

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
  stopSpeech,
  handleAnswerChange,
  handleCheckCurrent,
  handleNext,
  handlePrev,
  handleRetryCurrent,
  handleRestartAll,
  handleRetryMistakes,
 };
}
