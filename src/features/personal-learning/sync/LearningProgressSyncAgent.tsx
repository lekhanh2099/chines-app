"use client";

import { useQueryClient } from "@tanstack/react-query";
import { useEffect } from "react";

import { useClientSession } from "@/components/providers/QueryProvider";
import { startLate } from "@/lib/start-late";

/** Runs the sync of practice records for the signed-in learner. */
export function LearningProgressSyncAgent() {
 const { userId } = useClientSession();
 const queryClient = useQueryClient();

 useEffect(() => {
  if (!userId) return;
  return startLate(async (signal) => {
   const { startLearningProgressSync } = await import("./start-learning-progress-sync");
   if (!signal.aborted) startLearningProgressSync({ userId, queryClient, signal });
  });
 }, [queryClient, userId]);

 return null;
}
