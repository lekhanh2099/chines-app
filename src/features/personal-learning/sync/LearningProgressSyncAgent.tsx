"use client";

import { useQueryClient } from "@tanstack/react-query";
import { useEffect } from "react";

import { useClientSession } from "@/components/providers/QueryProvider";

/** Leaves the network and the processor to the page first. */
const START_DELAY_MS = 3_000;

/**
 * Loads and runs the sync of practice records for the signed-in learner. Its code is a separate
 * download, so pages do not wait for it.
 */
export function LearningProgressSyncAgent() {
 const { userId } = useClientSession();
 const queryClient = useQueryClient();

 useEffect(() => {
  if (!userId) return;
  const lifetime = new AbortController();
  const { signal } = lifetime;
  const start = async () => {
   try {
    const { startLearningProgressSync } = await import("./start-learning-progress-sync");
    if (!signal.aborted) startLearningProgressSync({ userId, queryClient, signal });
   } catch {
    // Without a network the code may be missing; practice is stored on the device as always.
    window.addEventListener("online", () => void start(), { once: true, signal });
   }
  };
  const timer = window.setTimeout(() => void start(), START_DELAY_MS);
  return () => {
   window.clearTimeout(timer);
   lifetime.abort();
  };
 }, [queryClient, userId]);

 return null;
}
