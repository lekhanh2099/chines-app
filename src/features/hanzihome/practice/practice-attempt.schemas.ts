import { z } from "zod";
import { JsonObjectSchema } from "@/types/json";
export const practiceAttemptSurfaceSchema = z.enum([
 "reader",
 "dictation",
 "translation",
 "listening",
 "personal-learning",
 "shadowing",
 "review",
 "exercise",
]);

export const practiceAttemptRowSchema = z.strictObject({
 id: z.uuid(),
 user_id: z.uuid(),
 surface: practiceAttemptSurfaceSchema,
 content_id: z.string().min(1),
 direction: z.string().min(1).nullable(),
 answer: JsonObjectSchema,
 score: z.number().min(0).max(1).nullable(),
 response_ms: z.number().int().nonnegative().nullable(),
 created_at: z.iso.datetime({ offset: true }),
});

/** One attempt as the browser sends it; the route takes the learner from the session. */
export const practiceAttemptPayloadSchema = z.strictObject({
 attemptId: z.uuid().optional(),
 surface: practiceAttemptSurfaceSchema,
 contentId: z.string().min(1),
 direction: z.string().min(1).nullable(),
 answer: JsonObjectSchema,
 scorePercent: z.number().int().min(0).max(100).nullable(),
 responseMs: z.number().int().nonnegative().nullable(),
 /** How long the attempt waited on the device before this request, so its row keeps the time of the answer. */
 queuedMs: z.number().int().nonnegative().optional(),
});

/** The newest attempt of one item, with the number of attempts made so far. */
export const latestPracticeAttemptSchema = practiceAttemptRowSchema
 .omit({ user_id: true, surface: true, response_ms: true })
 .extend({ attempt_count: z.number().int().positive() });

/** Most content ids one request for the newest attempts may name; the longest lesson has 104. */
export const LATEST_ATTEMPTS_MAX_CONTENT_IDS = 200;

export type PracticeAttemptSurface = z.output<typeof practiceAttemptSurfaceSchema>;
export type PracticeAttemptPayload = z.output<typeof practiceAttemptPayloadSchema>;
export type LatestPracticeAttempt = z.output<typeof latestPracticeAttemptSchema>;
export type PracticeAttemptRow = z.output<typeof practiceAttemptRowSchema>;

/** Attempts of one item share a content id and a direction. */
export function practiceItemKey(
 attempt: Pick<PracticeAttemptRow, "content_id" | "direction">,
): string {
 return JSON.stringify([attempt.content_id, attempt.direction]);
}
