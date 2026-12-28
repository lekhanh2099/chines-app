"use client";

/**
 * Attempts wait here until the server has them, so an answer given without a network is not lost.
 * Every attempt keeps one id from the first try to the last: the server stores it once, however
 * often a lost response makes the browser send it again.
 */
import { z } from "zod";

import {
 deleteFromStore,
 getAllFromStoreMatching,
 HANZIHOME_LOCAL_STORES,
 putInStore,
} from "@/features/hanzihome/local/hanzihome-local-db";
import {
 PracticeAttemptApiError,
 savePracticeAttempt,
} from "@/features/hanzihome/practice/practice-attempt-api";
import {
 practiceAttemptPayloadSchema,
 type PracticeAttemptRow,
} from "@/features/hanzihome/practice/practice-attempt.schemas";
import { runExclusively } from "@/lib/exclusive-lock";

/** A server that says nothing for this long counts as out of reach. */
const ANSWER_WAIT_MS = 20_000;
/** An attempt sent within this time was answered now, as far as its row is concerned. */
const WAITED_MS = 5_000;
/** The server refuses the attempt itself; sending it again cannot help. */
const REFUSED_STATUSES = new Set([400, 413]);

const queuedAttemptSchema = z.strictObject({
 id: z.uuid(),
 type: z.literal("practice_attempt.save"),
 ownerUserId: z.string().min(1),
 createdAt: z.iso.datetime({ offset: true }),
 payload: practiceAttemptPayloadSchema.omit({ attemptId: true, queuedMs: true }),
});

export type QueuedPracticeAttempt = z.output<typeof queuedAttemptSchema>;
export type NewPracticeAttempt = QueuedPracticeAttempt["payload"];

export function newQueuedPracticeAttempt(
 ownerUserId: string,
 payload: NewPracticeAttempt,
 answeredAt = new Date(),
): QueuedPracticeAttempt {
 return {
  id: crypto.randomUUID(),
  type: "practice_attempt.save",
  ownerUserId,
  createdAt: answeredAt.toISOString(),
  payload,
 };
}

export function queuePracticeAttempt(attempt: QueuedPracticeAttempt) {
 return putInStore(HANZIHOME_LOCAL_STORES.pendingMutations, attempt);
}

/** The attempts of one learner that the server does not have yet, in the order they were made. */
export async function readQueuedPracticeAttempts(
 ownerUserId: string,
): Promise<QueuedPracticeAttempt[]> {
 const attempts = await getAllFromStoreMatching(
  HANZIHOME_LOCAL_STORES.pendingMutations,
  queuedAttemptSchema,
 );
 return attempts
  .filter((attempt) => attempt.ownerUserId === ownerUserId)
  .sort((left, right) => left.createdAt.localeCompare(right.createdAt));
}

export function sendPracticeAttempt(attempt: QueuedPracticeAttempt): Promise<PracticeAttemptRow> {
 const queuedMs = Date.now() - Date.parse(attempt.createdAt);
 return savePracticeAttempt(
  {
   ...attempt.payload,
   attemptId: attempt.id,
   ...(queuedMs > WAITED_MS ? { queuedMs } : {}),
  },
  { expectedOwnerId: attempt.ownerUserId, signal: AbortSignal.timeout(ANSWER_WAIT_MS) },
 );
}

/**
 * Sends the waiting attempts and stops at the first one that the server cannot take now; the rest
 * wait for the next call. Reports the stored rows and the ids of the attempts that the server refused.
 */
export function sendQueuedPracticeAttempts(ownerUserId: string) {
 return runExclusively(`practice-attempts:${ownerUserId}`, async () => {
  const saved: PracticeAttemptRow[] = [];
  const refusedIds: string[] = [];
  if (!navigator.onLine) return { saved, refusedIds };
  for (const attempt of await readQueuedPracticeAttempts(ownerUserId)) {
   try {
    saved.push(await sendPracticeAttempt(attempt));
   } catch (error) {
    if (!(error instanceof PracticeAttemptApiError) || !REFUSED_STATUSES.has(error.status)) break;
    refusedIds.push(attempt.id);
   }
   await deleteFromStore(HANZIHOME_LOCAL_STORES.pendingMutations, attempt.id);
  }
  return { saved, refusedIds };
 });
}
