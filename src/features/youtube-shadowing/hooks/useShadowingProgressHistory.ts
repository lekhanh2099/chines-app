"use client";

import { useQuery, useQueryClient } from "@tanstack/react-query";

import { useClientSession } from "@/components/providers/QueryProvider";

import {
 readShadowingHistory,
 shadowingHistoryQueryKey,
 shadowingHistoryStorageKey,
 writeShadowingHistory,
} from "../local/shadowing-history-storage";
import { DEFAULT_PRACTICE_MODE } from "../model/practice-mode";
import { nextSaveTime } from "../model/save-time";
import {
 shadowingProgressSchema,
 type ShadowingPreparedScript,
 type ShadowingProgress,
} from "../model/youtube-transcript.schemas";

/**
 * Saves to the list below without showing it. The list carries every saved script, so code that
 * runs on all pages must not read it when a page starts.
 */
export function useShadowingProgressWrites() {
 const { userId, isResolved } = useClientSession();
 const queryClient = useQueryClient();
 const storageKey = shadowingHistoryStorageKey(userId ?? "guest");

 const writeHistory = (history: ShadowingProgress[]) => {
  writeShadowingHistory(storageKey, history);
  queryClient.setQueryData(shadowingHistoryQueryKey(storageKey), history);
  return true;
 };

 const saveProgress = (progress: ShadowingProgress) => {
  if (!isResolved) return false;
  const entry = shadowingProgressSchema.safeParse(progress);
  if (!entry.success) return false;
  try {
   const history = readShadowingHistory(storageKey);
   const replaced = history.find((item) => item.videoId === progress.videoId);
   return writeHistory([
    replaced
     ? { ...entry.data, savedAt: nextSaveTime(replaced.savedAt, progress.savedAt) }
     : entry.data,
    ...history.filter((item) => item !== replaced),
   ]);
  } catch {
   return false;
  }
 };

 /**
  * Keeps a script that was fetched, transcribed or translated in the background, so the
  * work is not repeated. A video already in the list keeps its place and resume position, and a
  * script the learner pasted, maybe on another device meanwhile, only yields to another one.
  */
 const savePreparedScript = (videoId: string, title: string, script: ShadowingPreparedScript) => {
  if (!isResolved) return false;
  try {
   const history = readShadowingHistory(storageKey);
   const existing = history.find((item) => item.videoId === videoId);
   if (existing?.source === "manual" && script.source !== "manual") return false;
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

 return { storageKey, saveProgress, savePreparedScript };
}

/**
 * Owns the per-account list of videos the learner has saved progress for, newest first.
 * The hub and the shadowing workspace both read it, so a save shows up in either place.
 */
export function useShadowingProgressHistory() {
 const { isResolved } = useClientSession();
 const { storageKey, ...writes } = useShadowingProgressWrites();
 const { data, isPending } = useQuery({
  queryKey: shadowingHistoryQueryKey(storageKey),
  enabled: isResolved,
  staleTime: Number.POSITIVE_INFINITY,
  queryFn: () => readShadowingHistory(storageKey),
 });

 return { history: data, isPending, storageKey, ...writes };
}
