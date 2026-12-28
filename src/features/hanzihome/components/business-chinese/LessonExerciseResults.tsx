"use client";

import { createContext, useContext, type ReactNode } from "react";

import { useExerciseAnswers } from "@/features/hanzihome/practice/saved-answers/useExerciseAnswers";

const LessonExerciseResultsContext = createContext<ReturnType<typeof useExerciseAnswers>>({
 status: "hidden",
 waitingCount: 0,
 answers: new Map(),
 record: () => {},
});

/** The saved exercise answers of one lesson; empty outside the provider or when signed out. */
export function useLessonExerciseResults() {
 return useContext(LessonExerciseResultsContext);
}

/** Loads the learner's newest answers of a lesson once for all exercises on the page. */
export function LessonExerciseResultsProvider({
 lessonId,
 isEnabled,
 children,
}: {
 lessonId: string;
 /** Whether the exercises are on the screen; the answers are not read before. */
 isEnabled: boolean;
 children: ReactNode;
}) {
 const results = useExerciseAnswers({ contentId: lessonId, isEnabled });
 return (
  <LessonExerciseResultsContext.Provider value={results}>
   {children}
  </LessonExerciseResultsContext.Provider>
 );
}
