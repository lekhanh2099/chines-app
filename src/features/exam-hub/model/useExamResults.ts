"use client";

import { useSelector } from "@tanstack/react-store";

import { previousAnswersStore } from "@/features/hanzihome/practice/saved-answers/previous-answers-store";
import {
 useExerciseAnswers,
 type ExerciseAnswer,
} from "@/features/hanzihome/practice/saved-answers/useExerciseAnswers";

/** Every item of the exam hub is an exercise of this one content. */
const EXAM_CONTENT_ID = "exam-hub:nhip-cau-tc1";
const NO_ANSWERS: ReadonlyMap<string, ExerciseAnswer> = new Map();

/**
 * The learner's saved exam answers by item id. `shownAnswers` are the ones that the cards fill in
 * again: none while the switch hides them, or in a session, which always starts blank.
 */
export function useExamResults({ isSession }: { isSession: boolean }) {
 const { answers, record, status, waitingCount } = useExerciseAnswers({
  contentId: EXAM_CONTENT_ID,
 });
 const isShown = useSelector(previousAnswersStore, (state) => state.isShown);
 return {
  status,
  waitingCount,
  answers,
  shownAnswers: isShown && !isSession ? answers : NO_ANSWERS,
  /** Saves a checked answer; the exam hub knows only right ones and ones to look at again. */
  record: (itemId: string, text: string, isCorrect: boolean) =>
   record(itemId, text, isCorrect ? 100 : 0),
 };
}

export type ExamResults = ReturnType<typeof useExamResults>;
