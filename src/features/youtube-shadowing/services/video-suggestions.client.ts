import {
 shadowingVideoSuggestionsResponseSchema,
 type ShadowingVideoSuggestionsResponse,
 type ShadowingVideoTopic,
} from "../model/video-suggestions.schemas";
import { apiErrorPayloadSchema } from "../model/youtube-transcript.schemas";

export async function fetchShadowingVideoSuggestions(
 topic: ShadowingVideoTopic,
 signal: AbortSignal,
): Promise<ShadowingVideoSuggestionsResponse> {
 const response = await fetch(
  `/api/shadowing/video-suggestions?topic=${encodeURIComponent(topic)}`,
  { method: "GET", cache: "no-store", signal },
 );

 if (!response.ok) {
  const error = new Error("Could not load video suggestions");
  const parsed = apiErrorPayloadSchema.safeParse(await response.json().catch(() => null));
  error.name = parsed.success
   ? (parsed.data.code ?? "VIDEO_FEEDS_UNAVAILABLE")
   : "VIDEO_FEEDS_UNAVAILABLE";
  throw error;
 }

 return shadowingVideoSuggestionsResponseSchema.parse(await response.json());
}
