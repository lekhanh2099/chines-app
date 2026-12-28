import { z } from "zod";

import {
 latestPracticeAttemptSchema,
 practiceAttemptPayloadSchema,
 practiceAttemptRowSchema,
 type PracticeAttemptPayload,
 type PracticeAttemptSurface,
} from "@/features/hanzihome/practice/practice-attempt.schemas";

const practiceAttemptResponseSchema = z.strictObject({ attempt: practiceAttemptRowSchema });
const practiceAttemptsResponseSchema = z.strictObject({
 attempts: z.array(practiceAttemptRowSchema),
});
const latestPracticeAttemptsResponseSchema = z.strictObject({
 attempts: z.array(latestPracticeAttemptSchema),
});
const practiceAttemptCountResponseSchema = z.strictObject({
 count: z.number().int().nonnegative(),
});

export type { PracticeAttemptPayload };

export class PracticeAttemptApiError extends Error {
 constructor(
  message: string,
  readonly status: number,
  readonly code?: string,
 ) {
  super(message);
  this.name = "PracticeAttemptApiError";
 }
}

export async function savePracticeAttempt(
 input: PracticeAttemptPayload,
 options?: { expectedOwnerId?: string; signal?: AbortSignal },
) {
 const payload = practiceAttemptPayloadSchema.parse(input);
 const headers: Record<string, string> = { "Content-Type": "application/json" };
 if (options?.expectedOwnerId) {
  headers["X-HanziHome-Owner-Id"] = options.expectedOwnerId;
 }

 const response = await fetch("/api/hanzihome/practice/attempts", {
  method: "POST",
  headers,
  body: JSON.stringify(payload),
  signal: options?.signal,
 });
 const value = await response.json().catch(() => null);
 if (!response.ok) {
  const message =
   value && typeof value === "object" && "error" in value && typeof value.error === "string"
    ? value.error
    : "Không lưu được lịch sử luyện tập.";
  const code =
   value && typeof value === "object" && "code" in value && typeof value.code === "string"
    ? value.code
    : undefined;
  throw new PracticeAttemptApiError(message, response.status, code);
 }
 return practiceAttemptResponseSchema.parse(value).attempt;
}

/** The learner's newest attempt of every item of the named contents. */
export async function fetchLatestPracticeAttempts(
 input: { surface: PracticeAttemptSurface; contentIds: readonly string[] },
 expectedOwnerId: string,
) {
 const params = new URLSearchParams([
  ["mode", "latest"],
  ["surface", input.surface],
  ...input.contentIds.map((contentId) => ["contentId", contentId]),
 ]);
 const response = await fetch(`/api/hanzihome/practice/attempts?${params.toString()}`, {
  cache: "no-store",
  headers: { "X-HanziHome-Owner-Id": expectedOwnerId },
 });
 const value = await response.json().catch(() => null);
 if (!response.ok) throw new Error("Không tải được bài làm cũ.");
 return latestPracticeAttemptsResponseSchema.parse(value).attempts;
}

export async function fetchRecentPracticeAttempts(input: {
 surface: PracticeAttemptSurface;
 limit?: number;
}) {
 const limit = Math.max(1, Math.min(input.limit ?? 50, 100));
 const response = await fetch(
  `/api/hanzihome/practice/attempts?surface=${encodeURIComponent(input.surface)}&limit=${limit}`,
  { cache: "no-store" },
 );
 const value = await response.json().catch(() => null);
 if (!response.ok) throw new Error("Không tải được lịch sử luyện tập gần đây.");
 return practiceAttemptsResponseSchema.parse(value).attempts;
}

export async function fetchPracticeAttemptCount(input: {
 surface: PracticeAttemptSurface;
 since: string;
 until: string;
}) {
 const params = new URLSearchParams({
  mode: "count",
  surface: input.surface,
  since: input.since,
  until: input.until,
 });
 const response = await fetch(`/api/hanzihome/practice/attempts?${params.toString()}`, {
  cache: "no-store",
 });
 const value = await response.json().catch(() => null);
 if (!response.ok) throw new Error("Không đếm được lịch sử luyện tập.");
 return practiceAttemptCountResponseSchema.parse(value).count;
}
