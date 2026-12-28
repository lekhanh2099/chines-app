"use client";

import { useEffect } from "react";
import { useQueryClient } from "@tanstack/react-query";

import { useClientSession } from "@/components/providers/QueryProvider";
import { syncPendingPdfAnnotations } from "@/features/reading/pdf/pdf-annotation-outbox";
import { syncPendingReaderAnnotations } from "@/features/reading/services/reading-annotation-api";
import { sendQueuedPracticeAttempts } from "@/features/hanzihome/practice/saved-answers/practice-attempt-outbox";
import { applySentAttempts } from "@/features/hanzihome/practice/saved-answers/saved-answers-cache";
import { hanzihomeQueryKeys } from "@/features/hanzihome/query-keys";

/** Hands what waits on this device to the server: after the start and whenever the network is back. */
export function AutoSyncReconnectBridge(): null {
 const queryClient = useQueryClient();
 const { userId, isResolved } = useClientSession();

 useEffect(() => {
  if (typeof window === "undefined" || !isResolved || !userId) return;

  let active = true;

  let timeoutId: ReturnType<typeof setTimeout> | null = null;

  const syncReaderAnnotations = async () => {
   const annotationResult = await syncPendingReaderAnnotations(userId);
   if (!active || annotationResult.syncedCount === 0) return;
   void queryClient.invalidateQueries({ queryKey: hanzihomeQueryKeys.readerAnnotations(userId) });
  };
  const syncPdfAnnotations = async () => {
   const savedPdfPages = await syncPendingPdfAnnotations(userId);
   if (!active || savedPdfPages === 0) return;
   void queryClient.invalidateQueries({
    queryKey: hanzihomeQueryKeys.readerPdfAnnotations(userId),
   });
  };
  const syncPracticeAttempts = async () => {
   const sent = await sendQueuedPracticeAttempts(userId);
   if (active) applySentAttempts(queryClient, userId, sent);
  };

  const handleOnline = () => {
   if (timeoutId) {
    clearTimeout(timeoutId);
   }

   timeoutId = setTimeout(async () => {
    for (const sync of [syncReaderAnnotations, syncPdfAnnotations, syncPracticeAttempts]) {
     if (!active || !navigator.onLine) return;
     // Each outbox keeps what it could not send, so one failure does not hold up the others.
     await sync().catch(() => {});
    }
   }, 1500);
  };

  window.addEventListener("online", handleOnline);
  handleOnline();

  return () => {
   active = false;
   if (timeoutId) {
    clearTimeout(timeoutId);
   }
   window.removeEventListener("online", handleOnline);
  };
 }, [isResolved, queryClient, userId]);

 return null;
}
