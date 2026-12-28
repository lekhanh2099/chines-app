import type { z } from "zod";

import {
 practiceItemKey,
 type LatestPracticeAttempt,
 type PracticeAttemptRow,
 type PracticeAttemptSurface,
} from "@/features/hanzihome/practice/practice-attempt.schemas";
import type { QueuedPracticeAttempt } from "./practice-attempt-outbox";

/** The contents whose earlier work one screen shows. */
export type SavedAnswersScope = {
 surface: PracticeAttemptSurface;
 contentIds: readonly string[];
};

/** The newest attempts of a scope as the server knows them. */
export type LatestAttempts = SavedAnswersScope & { attempts: readonly LatestPracticeAttempt[] };

/** The newest answer of one item, in the shape its screen saved. */
export type SavedAnswer<T> = Pick<
 LatestPracticeAttempt,
 "score" | "created_at" | "attempt_count"
> & { answer: T };

export type SavedAnswersTally = { done: number; correct: number; incorrect: number };

/** The score of a saved answer from 0 to 100, as the screens show it. */
export function savedScorePercent({ score }: Pick<LatestPracticeAttempt, "score">) {
 return score === null ? null : Math.round(score * 100);
}

/** The scope after the server stored `rows`. An attempt older than the one shown only raises the count. */
export function addStoredAttempts(
 latest: LatestAttempts,
 rows: readonly PracticeAttemptRow[],
): LatestAttempts {
 const byItem = new Map(latest.attempts.map((attempt) => [practiceItemKey(attempt), attempt]));
 let isChanged = false;
 for (const { id, surface, content_id, direction, answer, score, created_at } of rows) {
  if (surface !== latest.surface || !latest.contentIds.includes(content_id)) continue;
  const stored = { id, content_id, direction, answer, score, created_at };
  const key = practiceItemKey(stored);
  const newest = byItem.get(key);
  if (newest?.id === id) continue;
  const attempt_count = (newest?.attempt_count ?? 0) + 1;
  const isOlder = newest && Date.parse(newest.created_at) > Date.parse(created_at);
  byItem.set(key, isOlder ? { ...newest, attempt_count } : { ...stored, attempt_count });
  isChanged = true;
 }
 return isChanged ? { ...latest, attempts: [...byItem.values()] } : latest;
}

/** The attempts of a scope with the ones that still wait on this device, which count as the newest. */
export function withQueuedAttempts(
 latest: LatestAttempts,
 queued: readonly QueuedPracticeAttempt[],
): readonly LatestPracticeAttempt[] {
 if (queued.length === 0) return latest.attempts;
 const byItem = new Map(latest.attempts.map((attempt) => [practiceItemKey(attempt), attempt]));
 for (const { id, createdAt, payload } of queued) {
  const attempt = {
   id,
   content_id: payload.contentId,
   direction: payload.direction,
   answer: payload.answer,
   score: payload.scorePercent === null ? null : payload.scorePercent / 100,
   created_at: createdAt,
  };
  const key = practiceItemKey(attempt);
  const newest = byItem.get(key);
  if (newest?.id === id) continue;
  byItem.set(key, { ...attempt, attempt_count: (newest?.attempt_count ?? 0) + 1 });
 }
 return [...byItem.values()];
}

/** The item of an attempt whose content holds many of them, such as the exercises of a lesson. */
export function itemOfContent({ direction }: Pick<LatestPracticeAttempt, "direction">) {
 return direction ?? "";
}

export function isInScope(scope: SavedAnswersScope, attempt: QueuedPracticeAttempt): boolean {
 return (
  attempt.payload.surface === scope.surface && scope.contentIds.includes(attempt.payload.contentId)
 );
}

/** The answers a screen can show again, by the id of their item. Work saved in another shape is left out. */
export function readSavedAnswers<T>(
 attempts: readonly LatestPracticeAttempt[],
 schema: z.ZodType<T>,
 itemIdOf: (attempt: LatestPracticeAttempt) => string,
): ReadonlyMap<string, SavedAnswer<T>> {
 const answers = new Map<string, SavedAnswer<T>>();
 for (const attempt of attempts) {
  const parsed = schema.safeParse(attempt.answer);
  if (!parsed.success) continue;
  const { score, created_at, attempt_count } = attempt;
  answers.set(itemIdOf(attempt), { answer: parsed.data, score, created_at, attempt_count });
 }
 return answers;
}

/** Counts the items of a screen that have an answer; one without a score is neither right nor wrong. */
export function tallySavedAnswers(
 itemIds: readonly string[],
 answers: ReadonlyMap<string, Pick<LatestPracticeAttempt, "score">>,
): SavedAnswersTally {
 const tally = { done: 0, correct: 0, incorrect: 0 };
 for (const itemId of itemIds) {
  const saved = answers.get(itemId);
  if (!saved) continue;
  tally.done += 1;
  if (saved.score === 1) tally.correct += 1;
  else if (saved.score !== null) tally.incorrect += 1;
 }
 return tally;
}
