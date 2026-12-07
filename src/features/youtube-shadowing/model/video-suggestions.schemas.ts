import { z } from "zod";

import { youtubeVideoIdSchema } from "./youtube-transcript.schemas";

export const shadowingVideoTopicSchema = z.enum(["broadcast", "technology", "news", "lifestyle"]);

export const youtubeChannelIdSchema = z.string().regex(/^UC[\w-]{22}$/);

export const MAX_SHADOWING_VIDEO_SUGGESTIONS = 9;
export const MAX_SHADOWING_VIDEO_SUGGESTIONS_PER_CHANNEL = 3;

export const shadowingVideoSuggestionSchema = z.strictObject({
 videoId: youtubeVideoIdSchema,
 title: z.string().trim().min(1),
 channelId: youtubeChannelIdSchema,
 channelTitle: z.string().trim().min(1),
 publishedAt: z.iso.datetime(),
});

export const shadowingVideoSuggestionsResponseSchema = z.strictObject({
 topic: shadowingVideoTopicSchema,
 videos: z.array(shadowingVideoSuggestionSchema).max(MAX_SHADOWING_VIDEO_SUGGESTIONS),
 unavailableChannelCount: z.number().int().nonnegative(),
});

export type ShadowingVideoTopic = z.infer<typeof shadowingVideoTopicSchema>;
export type ShadowingVideoSuggestion = z.infer<typeof shadowingVideoSuggestionSchema>;
export type ShadowingVideoSuggestionsResponse = z.infer<
 typeof shadowingVideoSuggestionsResponseSchema
>;
