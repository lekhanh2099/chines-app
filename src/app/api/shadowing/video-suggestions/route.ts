import type { NextRequest } from "next/server";

import { shadowingVideoTopicSchema } from "@/features/youtube-shadowing/model/video-suggestions.schemas";
import { loadShadowingVideoSuggestions } from "@/features/youtube-shadowing/server/video-suggestions.server";
import {
 apiError,
 privateNoStoreJson,
 requireAuthenticatedRoute,
} from "@/lib/api/authenticated-route";

export const runtime = "nodejs";
// No `dynamic = "force-dynamic"` here: it would turn off the shared feed cache that
// loadShadowingVideoSuggestions sets per fetch. Reading the session already makes the
// handler run per request, and the response itself is sent private and no-store.

export async function GET(request: NextRequest) {
 const auth = await requireAuthenticatedRoute();
 if (!auth.authenticated) return auth.response;

 const parsedTopic = shadowingVideoTopicSchema.safeParse(
  request.nextUrl.searchParams.get("topic") ?? "",
 );
 if (!parsedTopic.success) return apiError("Invalid video topic", 400, "VIDEO_TOPIC_INVALID");

 try {
  return privateNoStoreJson(await loadShadowingVideoSuggestions(parsedTopic.data));
 } catch {
  return apiError("Could not load video suggestions", 502, "VIDEO_FEEDS_UNAVAILABLE");
 }
}
