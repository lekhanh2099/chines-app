"use client";

import { useQuery, useQueryClient } from "@tanstack/react-query";

import { useClientSession } from "@/components/providers/QueryProvider";

import {
 practiceLedgerQueryKey,
 practiceLedgerStorageKey,
 readPracticeLedger,
 writePracticeLedger,
} from "../local/practice-ledger-storage";
import type { EchoRating } from "../model/echo-practice";
import {
 applyPracticeRating,
 emptyPracticeLedger,
 findPracticeSession,
} from "../model/practice-ledger";

/** Calendar day in the learner's own time zone, as `YYYY-MM-DD`. */
export function localDateKey(date: Date) {
 const month = String(date.getMonth() + 1).padStart(2, "0");
 const day = String(date.getDate()).padStart(2, "0");
 return `${date.getFullYear()}-${month}-${day}`;
}

/** Owns the per-account self-ratings and practice days; the hub and the workspace both read it. */
export function usePracticeLedger() {
 const { userId, isResolved } = useClientSession();
 const queryClient = useQueryClient();
 const storageKey = practiceLedgerStorageKey(userId ?? "guest");
 const queryKey = practiceLedgerQueryKey(storageKey);
 const { data } = useQuery({
  queryKey,
  enabled: isResolved,
  staleTime: Number.POSITIVE_INFINITY,
  queryFn: () => readPracticeLedger(storageKey),
 });

 const rateSentence = (input: {
  videoId: string;
  sentenceCount: number;
  sentenceIndex: number;
  rating: EchoRating;
 }) => {
  if (!isResolved) return false;
  try {
   const now = new Date();
   const next = applyPracticeRating(readPracticeLedger(storageKey), {
    ...input,
    dateKey: localDateKey(now),
    ratedAt: now.toISOString(),
   });
   if (!writePracticeLedger(storageKey, next)) return false;
   queryClient.setQueryData(queryKey, next);
   return true;
  } catch {
   return false;
  }
 };

 return { ledger: data ?? emptyPracticeLedger, rateSentence };
}

/** Ratings of one video's current script; a script of another length starts with none. */
export function usePracticeSession(videoId: string, sentenceCount: number) {
 const { ledger, rateSentence } = usePracticeLedger();
 const session = findPracticeSession(ledger, videoId);
 const ratings = session?.sentenceCount === sentenceCount ? session.ratings : {};
 return {
  ratings,
  ratedCount: Object.keys(ratings).length,
  rate: (sentenceIndex: number, rating: EchoRating) =>
   rateSentence({ videoId, sentenceCount, sentenceIndex, rating }),
 };
}
