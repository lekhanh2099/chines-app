"use client";

import { useQuery, useQueryClient } from "@tanstack/react-query";

import { useClientSession } from "@/components/providers/QueryProvider";
import { decodeJson, encodeJson } from "@/lib/schema/storage";

import {
 shadowingHistorySchema,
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

 const saveProgress = (progress: ShadowingProgress) => {
  if (!isResolved) return false;
  try {
   const history = [
    progress,
    ...readHistory(storageKey).filter((item) => item.videoId !== progress.videoId),
   ];
   const encoded = encodeJson(history, shadowingHistorySchema);
   if (!encoded) return false;
   window.localStorage.setItem(storageKey, encoded);
   queryClient.setQueryData(queryKey, history);
   return true;
  } catch {
   return false;
  }
 };

 return { history: data, isPending, storageKey, saveProgress };
}
