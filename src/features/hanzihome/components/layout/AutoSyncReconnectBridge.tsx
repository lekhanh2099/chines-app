"use client";

import { useEffect } from "react";
import { useQueryClient } from "@tanstack/react-query";

import { useClientSession } from "@/components/providers/QueryProvider";
import { syncPendingPdfAnnotations } from "@/features/reading/pdf/pdf-annotation-outbox";
import { syncPendingReaderAnnotations } from "@/features/reading/services/reading-annotation-api";
import { hanzihomeQueryKeys } from "@/features/hanzihome/query-keys";

export function AutoSyncReconnectBridge(): null {
 const queryClient = useQueryClient();
 const { userId, isResolved } = useClientSession();

 useEffect(() => {
  if (typeof window === "undefined" || !isResolved || !userId) return;

  let active = true;

  let timeoutId: ReturnType<typeof setTimeout> | null = null;

  const handleOnline = () => {
   if (timeoutId) {
    clearTimeout(timeoutId);
   }

   timeoutId = setTimeout(async () => {
    try {
     if (active && navigator.onLine) {
      const annotationResult = await syncPendingReaderAnnotations(userId);
      if (!active) return;
      if (annotationResult.syncedCount > 0) {
       void queryClient.invalidateQueries({
        queryKey: hanzihomeQueryKeys.readerAnnotations(userId),
       });
      }

      const savedPdfPages = await syncPendingPdfAnnotations(userId);
      if (!active) return;
      if (savedPdfPages > 0) {
       void queryClient.invalidateQueries({
        queryKey: hanzihomeQueryKeys.readerPdfAnnotations(userId),
       });
      }
     }
    } catch {
     // Non-fatal background sync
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
