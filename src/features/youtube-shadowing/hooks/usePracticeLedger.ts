"use client";

import { useQuery, useQueryClient } from "@tanstack/react-query";

import { useClientSession } from "@/components/providers/QueryProvider";
import { decodeJson, encodeJson } from "@/lib/schema/storage";

import type { EchoRating } from "../model/echo-practice";
import {
 applyPracticeRating,
 emptyPracticeLedger,
 findPracticeSession,
 practiceLedgerSchema,
 type PracticeLedger,
} from "../model/practice-ledger";

function readLedger(storageKey: string): PracticeLedger {
 try {
  return (
   decodeJson(window.localStorage.getItem(storageKey) ?? "", practiceLedgerSchema) ??
   emptyPracticeLedger
  );
 } catch {
  return emptyPracticeLedger;
 }
}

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
 const storageKey = `hanzihome:shadowing-practice:v1:${userId ?? "guest"}`;
 const queryKey = ["youtube-shadowing", "practice-ledger", storageKey];
 const { data } = useQuery({
  queryKey,
  enabled: isResolved,
  staleTime: Number.POSITIVE_INFINITY,
  queryFn: () => readLedger(storageKey),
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
   const next = applyPracticeRating(readLedger(storageKey), {
    ...input,
    dateKey: localDateKey(now),
    ratedAt: now.toISOString(),
   });
   const encoded = encodeJson(next, practiceLedgerSchema);
   if (!encoded) return false;
   window.localStorage.setItem(storageKey, encoded);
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
