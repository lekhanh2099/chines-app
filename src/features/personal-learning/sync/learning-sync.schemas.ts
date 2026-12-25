import { z } from "zod";

import { JsonObjectSchema } from "@/types/json";

/** Rows with this prefix hold synced learning records; every other row is reader progress. */
export const LEARNING_SYNC_NODE_PREFIX = "sync:";
export const VOCAB_WEAKNESS_NODE_ID = `${LEARNING_SYNC_NODE_PREFIX}vocab-weakness`;
export const LISTENING_PLAYLISTS_NODE_ID = `${LEARNING_SYNC_NODE_PREFIX}listening-playlists`;
export const SHADOWING_PRACTICE_NODE_ID = `${LEARNING_SYNC_NODE_PREFIX}shadowing-practice`;
export const SHADOWING_VIDEO_NODE_PREFIX = `${LEARNING_SYNC_NODE_PREFIX}shadowing-video:`;

export const learningSyncNodeIdSchema = z
 .string()
 .regex(
  /^sync:(?:vocab-weakness|listening-playlists|shadowing-practice|shadowing-video:[\w-]{11})$/,
 );

export const learningSyncListResponseSchema = z.strictObject({
 /** The learner's synced rows, latest change first. */
 documents: z.array(
  z.strictObject({ nodeId: z.string().min(1), revision: z.number().int().nonnegative() }),
 ),
});

export const learningSyncDocumentSchema = z.strictObject({
 revision: z.number().int().nonnegative(),
 state: JsonObjectSchema,
});

export const learningSyncWriteSchema = z.strictObject({
 nodeId: learningSyncNodeIdSchema,
 /** Revision this write replaces; 0 creates the row. */
 expectedRevision: z.number().int().nonnegative(),
 state: JsonObjectSchema,
});

export const learningSyncWriteResponseSchema = z.strictObject({
 revision: z.number().int().positive(),
});

export type LearningSyncDocument = z.output<typeof learningSyncDocumentSchema>;
export type LearningSyncWrite = z.output<typeof learningSyncWriteSchema>;
export type LearningSyncRow = z.output<typeof learningSyncListResponseSchema>["documents"][number];
