import { z } from "zod";

import { practiceModeSchema } from "./practice-mode";

export const youtubeVideoIdSchema = z.string().regex(/^[\w-]{11}$/);

// External YouTube innertube boundary: keep only the fields we read; unknown fields are stripped.
export const innertubePlayerResponseSchema = z.object({
 playabilityStatus: z.object({ status: z.string() }).optional(),
 videoDetails: z
  .object({
   title: z.string(),
   lengthSeconds: z.coerce.number(),
  })
  .optional(),
 captions: z
  .object({
   playerCaptionsTracklistRenderer: z
    .object({
     captionTracks: z
      .array(
       z.object({
        baseUrl: z.url(),
        languageCode: z.string(),
        kind: z.string().optional(),
       }),
      )
      .default([]),
    })
    .optional(),
  })
  .optional(),
});

export const timedTextJson3Schema = z.object({
 events: z
  .array(
   z.object({
    tStartMs: z.number().default(0),
    dDurationMs: z.number().default(0),
    segs: z
     .array(z.object({ utf8: z.string().default(""), tOffsetMs: z.number().optional() }))
     .default([]),
   }),
  )
  .default([]),
});

export const transcriptOutcomeSchema = z.enum(["ready", "no-captions"]);

export const youtubeTranscriptErrorCodeSchema = z.enum(["YOUTUBE_BLOCKED", "YOUTUBE_FETCH_FAILED"]);

export const transcriptSegmentSchema = z.strictObject({
 startMs: z.number().int().nonnegative(),
 endMs: z.number().int().nonnegative(),
 text: z.string().min(1),
 wordTimings: z
  .array(
   z.strictObject({
    startMs: z.number().int().nonnegative(),
    endMs: z.number().int().positive(),
    startIndex: z.number().int().nonnegative(),
    endIndex: z.number().int().positive(),
   }),
  )
  .optional(),
});

// Gemini transcribes at most this much of a video that has no captions; captions have no limit.
export const MAX_SHADOWING_VIDEO_SECONDS = 1800;
export const SHADOWING_TRANSLATION_BATCH_SIZE = 50;

export const shadowingAiRequestSchema = z.strictObject({
 videoId: youtubeVideoIdSchema,
 sourceText: z.array(z.string().trim().min(1).max(4000)).max(SHADOWING_TRANSLATION_BATCH_SIZE),
});

export const shadowingAiResponseSchema = z.strictObject({
 source: z.enum(["youtube", "gemini"]),
 segments: z.array(transcriptSegmentSchema).max(2000),
 translations: z.array(z.string().trim().min(1)).max(SHADOWING_TRANSLATION_BATCH_SIZE),
});

export const shadowingProgressSchema = z.strictObject({
 videoId: youtubeVideoIdSchema,
 title: z.string(),
 positionMs: z.number().int().nonnegative(),
 sentenceIndex: z.number().int().nonnegative(),
 mode: practiceModeSchema,
 savedAt: z.iso.datetime(),
 source: z.enum(["youtube", "manual", "gemini"]),
 isTimed: z.boolean(),
 segments: z.array(transcriptSegmentSchema).max(2000),
 translations: z.array(z.string().trim().min(1)).max(2000),
});
export const shadowingHistorySchema = z.array(shadowingProgressSchema);
export type ShadowingProgress = z.output<typeof shadowingProgressSchema>;
/** Sentences of one video with whatever translation exists so far, ready to practise. */
export const shadowingPreparedScriptSchema = shadowingProgressSchema.pick({
 source: true,
 isTimed: true,
 segments: true,
 translations: true,
});
export type ShadowingPreparedScript = z.output<typeof shadowingPreparedScriptSchema>;
export type ShadowingAiRequest = z.output<typeof shadowingAiRequestSchema>;

export const youtubeTranscriptResponseSchema = z.strictObject({
 outcome: transcriptOutcomeSchema,
 videoId: youtubeVideoIdSchema,
 title: z.string(),
 lengthSeconds: z.number().int().nonnegative(),
 language: z.string(),
 availableLanguages: z.array(z.string()),
 segments: z.array(transcriptSegmentSchema),
});

export const apiErrorPayloadSchema = z.object({
 error: z.string().optional(),
 code: z.string().optional(),
});

export type TranscriptOutcome = z.infer<typeof transcriptOutcomeSchema>;
export type YoutubeTranscriptErrorCode = z.infer<typeof youtubeTranscriptErrorCodeSchema>;
export type TranscriptSegment = z.infer<typeof transcriptSegmentSchema>;
export type YoutubeTranscriptResponse = z.infer<typeof youtubeTranscriptResponseSchema>;
export type TimedTextJson3 = z.infer<typeof timedTextJson3Schema>;
export type InnertubePlayerResponse = z.infer<typeof innertubePlayerResponseSchema>;
