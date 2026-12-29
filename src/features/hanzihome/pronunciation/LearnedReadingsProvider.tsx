"use client";

import { createContext, useContext, useMemo, type ReactNode } from "react";

import { useReadingEdits } from "@/features/hanzihome/hooks/useLearningState";
import { createLearnedReadings, noLearnedReadings } from "./learned-readings";

const LearnedReadingsContext = createContext(noLearnedReadings);

/** Reads the learner's corrections once for the hundreds of texts a lesson can show. */
export function LearnedReadingsProvider({ children }: { children: ReactNode }) {
 const edits = useReadingEdits();
 const learnedReadings = useMemo(() => createLearnedReadings(edits), [edits]);
 return (
  <LearnedReadingsContext.Provider value={learnedReadings}>
   {children}
  </LearnedReadingsContext.Provider>
 );
}

/** The readings that the learner corrected, for any text of the app. */
export function useLearnedReadings() {
 return useContext(LearnedReadingsContext);
}
