"use client";

import { useQuery, useQueryClient } from "@tanstack/react-query";

import { useClientSession } from "@/components/providers/QueryProvider";
import { decodeJson, encodeJson } from "@/lib/schema/storage";

import { DEFAULT_PRACTICE_MODE } from "../model/practice-mode";
import {
 shadowingHistorySchema,
 type ShadowingPreparedScript,
 type ShadowingProgress,
} from "../model/youtube-transcript.schemas";

function readHistory(storageKey: string): ShadowingProgress[] {
 try {
  return decodeJson(window.localStorage.getItem(storageKey) ?? "", shadowingHistorySchema) ?? [];
 } catch {
  return [];
 }
}

/**
 * Owns the per-account list of videos the learner has saved progress for, newest first.
 * The hub and the shadowing workspace both read it, so a save shows up in either place.
 */
export function useShadowingProgressHistory() {
 const { userId, isResolved } = useClientSession();
 const queryClient = useQueryClient();
 const storageKey = `hanzihome:shadowing-progress:v1:${userId ?? "guest"}`;
 const queryKey = ["youtube-shadowing", "progress", storageKey];
 const { data, isPending } = useQuery({
  queryKey,
  enabled: isResolved,
  staleTime: Number.POSITIVE_INFINITY,
  queryFn: () => readHistory(storageKey),
 });

 const writeHistory = (history: ShadowingProgress[]) => {
  const encoded = encodeJson(history, shadowingHistorySchema);
  if (!encoded) return false;
  window.localStorage.setItem(storageKey, encoded);
  queryClient.setQueryData(queryKey, history);
  return true;
 };

 const saveProgress = (progress: ShadowingProgress) => {
  if (!isResolved) return false;
  try {
   return writeHistory([
    progress,
    ...readHistory(storageKey).filter((item) => item.videoId !== progress.videoId),
   ]);
  } catch {
   return false;
  }
 };

 /**
  * Keeps a script that was fetched, transcribed or translated in the background, so the
  * work is not repeated. A video already in the list keeps its place and resume position.
  */
 const savePreparedScript = (videoId: string, title: string, script: ShadowingPreparedScript) => {
  if (!isResolved) return false;
  try {
   const history = readHistory(storageKey);
   const existing = history.find((item) => item.videoId === videoId);
   if (existing) {
    return writeHistory(
     history.map((item) =>
      item === existing ? { ...existing, ...script, title: existing.title || title } : item,
     ),
    );
   }
   return writeHistory([
    {
     videoId,
     title,
     positionMs: 0,
     sentenceIndex: 0,
     mode: DEFAULT_PRACTICE_MODE,
     savedAt: new Date().toISOString(),
     ...script,
    },
    ...history,
   ]);
  } catch {
   return false;
  }
 };

 return { history: data, isPending, storageKey, saveProgress, savePreparedScript };
}
