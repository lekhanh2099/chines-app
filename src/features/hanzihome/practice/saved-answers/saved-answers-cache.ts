"use client";

import type { QueryClient } from "@tanstack/react-query";

import { hanzihomeQueryKeys } from "@/features/hanzihome/query-keys";
import {
 queuePracticeAttempt,
 sendPracticeAttempt,
 sendQueuedPracticeAttempts,
 type QueuedPracticeAttempt,
} from "./practice-attempt-outbox";
import { addStoredAttempts, type LatestAttempts } from "./saved-answers";

type SentAttempts = Awaited<ReturnType<typeof sendQueuedPracticeAttempts>>;

/** Shows attempts that left the queue as stored, in one step: no screen counts them twice or misses them. */
export function applySentAttempts(
 queryClient: QueryClient,
 ownerUserId: string,
 { saved, refusedIds }: SentAttempts,
) {
 const leftQueue = new Set([...saved.map(({ id }) => id), ...refusedIds]);
 if (leftQueue.size === 0) return;
 const latestKey = hanzihomeQueryKeys.latestPracticeAttemptsForUser(ownerUserId);
 const queuedKey = hanzihomeQueryKeys.queuedPracticeAttempts(ownerUserId);
 const isReadingLatest = queryClient.isFetching({ queryKey: latestKey }) > 0;
 // Screens hear of both changes only after this function, so nothing may be awaited in between.
 queryClient.setQueriesData<LatestAttempts>(
  { queryKey: latestKey },
  (latest) => latest && addStoredAttempts(latest, saved),
 );
 queryClient.setQueryData<QueuedPracticeAttempt[]>(queuedKey, (queued) =>
  queued?.filter(({ id }) => !leftQueue.has(id)),
 );
 // The device's store has the last word: another answer may have been read together with these.
 void queryClient.invalidateQueries({ queryKey: queuedKey });
 // A read that began before the rows existed would bring the earlier state back.
 if (isReadingLatest) void queryClient.invalidateQueries({ queryKey: latestKey });
}

/** Keeps the attempt on the device, shows it, then hands everything that waits to the server. */
export async function savePracticeAnswer(
 queryClient: QueryClient,
 attempt: QueuedPracticeAttempt,
): Promise<void> {
 const { id, ownerUserId } = attempt;
 try {
  await queuePracticeAttempt(attempt);
 } catch {
  // This browser cannot keep it (private window, full storage), so the server gets it right away.
  const stored = await sendPracticeAttempt(attempt);
  applySentAttempts(queryClient, ownerUserId, { saved: [stored], refusedIds: [] });
  return;
 }
 await queryClient.invalidateQueries({
  queryKey: hanzihomeQueryKeys.queuedPracticeAttempts(ownerUserId),
 });
 const sent = await sendQueuedPracticeAttempts(ownerUserId);
 applySentAttempts(queryClient, ownerUserId, sent);
 if (sent.refusedIds.includes(id)) throw new Error("The server refused the practice attempt.");
}
