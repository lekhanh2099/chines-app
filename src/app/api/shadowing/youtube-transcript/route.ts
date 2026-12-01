import type { NextRequest } from "next/server";

import {
 MAX_SHADOWING_VIDEO_SECONDS,
 shadowingAiRequestSchema,
 shadowingAiResponseSchema,
 youtubeVideoIdSchema,
} from "@/features/youtube-shadowing/model/youtube-transcript.schemas";
import {
 fetchYoutubeTranscript,
 generateShadowingSupport,
 YoutubeTranscriptError,
} from "@/features/youtube-shadowing/server/youtube-transcript.server";
import {
 apiError,
 privateNoStoreJson,
 requireAuthenticatedRoute,
} from "@/lib/api/authenticated-route";

import { loadUserApiKeyInventory } from "@/services/ai/user-api-keys.service";
import { decodeJson } from "@/lib/schema/storage";

export const maxDuration = 120;
export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function GET(request: NextRequest) {
 const auth = await requireAuthenticatedRoute();
 if (!auth.authenticated) return auth.response;

 const rawVideoId = request.nextUrl.searchParams.get("videoId") ?? "";
 const parsedVideoId = youtubeVideoIdSchema.safeParse(rawVideoId);
 if (!parsedVideoId.success) {
  return apiError("Invalid YouTube video ID", 400, "YOUTUBE_INVALID_VIDEO_ID");
 }

 try {
  const transcript = await fetchYoutubeTranscript(parsedVideoId.data);
  return privateNoStoreJson(transcript);
 } catch (error) {
  if (error instanceof YoutubeTranscriptError) {
   return apiError(error.message, 502, error.code);
  }
  return apiError("Could not fetch YouTube transcript", 502, "YOUTUBE_FETCH_FAILED");
 }
}

export async function POST(request: Request) {
 const auth = await requireAuthenticatedRoute();
 if (!auth.authenticated) return auth.response;

 const payload = shadowingAiRequestSchema.safeParse(await request.json().catch(() => null));
 if (!payload.success) return apiError("Invalid Shadowing request", 400, "INVALID_REQUEST");

 const { supabase, user } = auth.context;
 const isTranslation = payload.data.sourceText.length > 0;
 try {
  if (!isTranslation) {
   const existing = await fetchYoutubeTranscript(payload.data.videoId).catch((error) => {
    if (error instanceof YoutubeTranscriptError) return null;
    throw error;
   });
   if (existing?.outcome === "ready") {
    return privateNoStoreJson({ segments: existing.segments, translations: [], source: "youtube" });
   }
   if (existing?.outcome === "too-long") {
    return apiError("YouTube video exceeds 30 minutes", 400, "YOUTUBE_TOO_LONG");
   }
  }

  const inventory = await loadUserApiKeyInventory(supabase, user.id);
  const credential = inventory.decryptActiveCredentials().find((key) => key.provider === "gemini");
  if (!credential) {
   if (inventory.keys.some((key) => key.isActive && key.provider === "gemini")) {
    return apiError("The saved Gemini key could not be decrypted", 409, "GEMINI_KEY_UNREADABLE");
   }
   return apiError("An active Gemini API key is required", 409, "MISSING_GEMINI_KEY");
  }

  const result = await generateShadowingSupport(payload.data, credential.apiKey, request.signal);
  if (result.providerStatus === 429) return apiError("Gemini quota exceeded", 429, "AI_QUOTA");
  if (result.providerStatus !== 200)
   return apiError("Gemini did not return a result", 502, "AI_FAILED");

  if (isTranslation) {
   const translations = decodeJson(
    result.text,
    shadowingAiResponseSchema.shape.translations.length(payload.data.sourceText.length),
   );
   if (!translations) return apiError("Gemini returned incomplete translations", 502, "AI_FAILED");
   return privateNoStoreJson({ segments: [], translations, source: "gemini" });
  }

  const segments = decodeJson(result.text, shadowingAiResponseSchema.shape.segments.min(1));
  if (
   !segments ||
   segments.some(
    (segment, index) =>
     segment.endMs <= segment.startMs ||
     segment.endMs > MAX_SHADOWING_VIDEO_SECONDS * 1000 ||
     segment.startMs < (segments[index - 1]?.endMs ?? 0),
   )
  ) {
   return apiError("Gemini returned invalid transcript timestamps", 502, "AI_FAILED");
  }
  return privateNoStoreJson({ segments, translations: [], source: "gemini" });
 } catch {
  return apiError("Could not generate Shadowing support", 502, "AI_FAILED");
 }
}
