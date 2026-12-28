import "server-only";

import { createServiceRoleSupabaseClient } from "@/lib/supabase/service-role.server";

import {
 latestPracticeAttemptSchema,
 practiceAttemptRowSchema,
 practiceItemKey,
 type LatestPracticeAttempt,
 type PracticeAttemptPayload,
 type PracticeAttemptRow,
 type PracticeAttemptSurface,
} from "@/features/hanzihome/practice/practice-attempt.schemas";

/** Rows of one read; the database API returns at most this many. */
const LATEST_PAGE_ROWS = 1000;
/** Bounds the reads for one screen. Whatever lies beyond is the oldest work of a much practised lesson. */
const LATEST_PAGES = 10;

/**
 * A value that a column cannot hold (SQLSTATE class 22), a broken constraint (23), or a text with
 * half a character, which the database API calls invalid JSON.
 */
const REFUSED_CODES = /^(?:2[23]|PGRST102$)/u;

/** The database cannot hold this attempt, so sending it again would not help. */
export class PracticeAttemptRefusedError extends Error {}

export async function savePracticeAttempt(
 input: PracticeAttemptPayload,
 userId: string,
): Promise<PracticeAttemptRow> {
 const authority = createServiceRoleSupabaseClient();
 const { data, error } = await authority
  .from("hanzihome_practice_attempts")
  .insert({
   ...(input.attemptId ? { id: input.attemptId } : {}),
   ...(input.queuedMs ? { created_at: new Date(Date.now() - input.queuedMs).toISOString() } : {}),
   user_id: userId,
   surface: input.surface,
   content_id: input.contentId,
   direction: input.direction,
   answer: input.answer,
   score: input.scorePercent === null ? null : input.scorePercent / 100,
   response_ms: input.responseMs,
  })
  .select("*")
  .single();

 if (error) {
  if (error.code === "23505" && input.attemptId) {
   const { data: existing, error: existingError } = await authority
    .from("hanzihome_practice_attempts")
    .select("*")
    .eq("user_id", userId)
    .eq("id", input.attemptId)
    .maybeSingle();
   if (existingError) throw new Error(existingError.message);
   if (existing !== null) return practiceAttemptRowSchema.parse(existing);
  }
  if (REFUSED_CODES.test(error.code)) throw new PracticeAttemptRefusedError(error.message);
  throw new Error(error.message);
 }

 return practiceAttemptRowSchema.parse(data);
}

export async function listPracticeAttempts(
 input: {
  surface: PracticeAttemptSurface;
  contentId: string;
 },
 userId: string,
): Promise<PracticeAttemptRow[]> {
 const { data, error } = await createServiceRoleSupabaseClient()
  .from("hanzihome_practice_attempts")
  .select("*")
  .eq("user_id", userId)
  .eq("surface", input.surface)
  .eq("content_id", input.contentId)
  .order("created_at", { ascending: false });
 if (error) throw new Error(error.message);
 return practiceAttemptRowSchema.array().parse(data);
}

/** The newest attempt of every item of the named contents, without the ones before it. */
export async function listLatestPracticeAttempts(
 input: { surface: PracticeAttemptSurface; contentIds: readonly string[] },
 userId: string,
): Promise<LatestPracticeAttempt[]> {
 const authority = createServiceRoleSupabaseClient();
 const latest = new Map<string, LatestPracticeAttempt>();
 for (let page = 0; page < LATEST_PAGES; page += 1) {
  const from = page * LATEST_PAGE_ROWS;
  const { data, error } = await authority
   .from("hanzihome_practice_attempts")
   .select("id, content_id, direction, answer, score, created_at")
   .eq("user_id", userId)
   .eq("surface", input.surface)
   .in("content_id", input.contentIds)
   .order("created_at", { ascending: false })
   .order("id", { ascending: true })
   .range(from, from + LATEST_PAGE_ROWS - 1);
  if (error) throw new Error(error.message);
  for (const row of data) {
   const key = practiceItemKey(row);
   const newest = latest.get(key);
   if (newest) newest.attempt_count += 1;
   else latest.set(key, latestPracticeAttemptSchema.parse({ ...row, attempt_count: 1 }));
  }
  if (data.length < LATEST_PAGE_ROWS) break;
 }
 return [...latest.values()];
}

export async function listRecentPracticeAttempts(
 userId: string,
 input: { surface: PracticeAttemptSurface; limit: number },
): Promise<PracticeAttemptRow[]> {
 const limit = Math.max(1, Math.min(input.limit, 100));
 const { data, error } = await createServiceRoleSupabaseClient()
  .from("hanzihome_practice_attempts")
  .select("*")
  .eq("user_id", userId)
  .eq("surface", input.surface)
  .order("created_at", { ascending: false })
  .limit(limit);

 if (error) throw new Error(error.message);
 return practiceAttemptRowSchema.array().parse(data);
}

export async function countPracticeAttempts(
 userId: string,
 input: {
  surface: PracticeAttemptSurface;
  since: string;
  until: string;
 },
): Promise<number> {
 const { count, error } = await createServiceRoleSupabaseClient()
  .from("hanzihome_practice_attempts")
  .select("id", { count: "exact", head: true })
  .eq("user_id", userId)
  .eq("surface", input.surface)
  .gte("created_at", input.since)
  .lte("created_at", input.until);

 if (error) throw new Error(error.message);
 return count ?? 0;
}
