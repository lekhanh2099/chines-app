"use client";

import { useState } from "react";
import { useTranslations } from "next-intl";
import { useQuery, useQueryClient } from "@tanstack/react-query";

import type { ParsedManualScript } from "../model/manual-script";
import { isCoarseScript } from "../model/transcript-segments";
import {
 SHADOWING_TRANSLATION_BATCH_SIZE,
 type ShadowingPreparedScript,
 type ShadowingProgress,
 type TranscriptSegment,
 type YoutubeTranscriptResponse,
} from "../model/youtube-transcript.schemas";
import {
 fetchShadowingSupport,
 fetchYoutubeTranscriptClient,
} from "../services/youtube-transcript.client";

export function youtubeTranscriptQueryKey(videoId: string) {
 return ["youtube-shadowing", "transcript", videoId];
}

export function useYoutubeTranscript(videoId: string) {
 return useQuery({
  queryKey: youtubeTranscriptQueryKey(videoId),
  queryFn: ({ signal }) => fetchYoutubeTranscriptClient(videoId, signal),
  enabled: videoId.length > 0,
  staleTime: Number.POSITIVE_INFINITY,
  retry: false,
 });
}

const emptySegments: TranscriptSegment[] = [];
const emptyTranslations: string[] = [];
// Prepared scripts stay in memory this long after the workspace closes, so coming back is instant.
const PREPARED_SCRIPT_GC_MS = 30 * 60 * 1000;

export const SHADOWING_AI_TRANSCRIPT_QUERY_KIND = "ai-transcript";
export const SHADOWING_TRANSLATION_QUERY_KIND = "translation";

export function shadowingAiTranscriptQueryKey(videoId: string) {
 return ["youtube-shadowing", SHADOWING_AI_TRANSCRIPT_QUERY_KIND, videoId];
}

/** Identifies one script, so a translation is never shown against other sentences. */
export function scriptSignature(segments: readonly TranscriptSegment[]) {
 const characters = segments.reduce((total, segment) => total + segment.text.length, 0);
 return `${segments.length}:${segments[0]?.startMs ?? 0}:${segments.at(-1)?.endMs ?? 0}:${characters}`;
}

export function shadowingTranslationQueryKey(videoId: string, signature: string) {
 return ["youtube-shadowing", SHADOWING_TRANSLATION_QUERY_KIND, videoId, signature];
}

function shadowingTranslationProgressQueryKey(videoId: string, signature: string) {
 return ["youtube-shadowing", "translation-progress", videoId, signature];
}

/** Turns the error code of a failed Gemini request into a sentence; empty when there is none. */
export function useShadowingAiErrorMessage() {
 const t = useTranslations("YoutubeShadowing.ai");
 return (errorName: string) => {
  switch (errorName) {
   case "":
    return "";
   case "MISSING_GEMINI_KEY":
    return t("missingKey");
   case "GEMINI_KEY_UNREADABLE":
    return t("unreadableKey");
   case "GEMINI_KEY_INVALID":
    return t("invalidKey");
   case "AI_QUOTA":
    return t("quota");
   case "AI_OVERLOADED":
    return t("overloaded");
   default:
    return t("failed");
  }
 };
}

/**
 * Gets every video to "sentences plus translation" without the learner asking:
 * YouTube captions first, a Gemini transcript when there are none, then the translation
 * in batches. Requests are not tied to the screen, so they finish after the learner leaves.
 */
export function useShadowingSupport({
 videoId,
 transcript,
 transcriptFailed,
 manualScript,
 saved,
}: {
 videoId: string;
 transcript?: YoutubeTranscriptResponse;
 /** YouTube refused or could not be reached, as opposed to answering "no captions". */
 transcriptFailed: boolean;
 manualScript?: ParsedManualScript;
 saved?: ShadowingProgress;
}) {
 const describeError = useShadowingAiErrorMessage();
 const queryClient = useQueryClient();
 const [translationHidden, setTranslationHidden] = useState(false);

 const youtubeSegments = transcript?.outcome === "ready" ? transcript.segments : undefined;
 // Gemini scripts saved before cues were cut to sentence length are transcribed once more;
 // the old one stays on screen until the new one arrives.
 const savedNeedsNewTranscript = saved?.source === "gemini" && isCoarseScript(saved.segments);
 const hasOtherScript =
  manualScript !== undefined ||
  youtubeSegments !== undefined ||
  ((saved?.segments.length ?? 0) > 0 && !savedNeedsNewTranscript);
 const youtubeHasNoScript = transcriptFailed || transcript?.outcome === "no-captions";
 const transcription = useQuery({
  queryKey: shadowingAiTranscriptQueryKey(videoId),
  queryFn: () => fetchShadowingSupport({ videoId, sourceText: [] }),
  enabled: youtubeHasNoScript && !hasOtherScript,
  staleTime: Number.POSITIVE_INFINITY,
  gcTime: PREPARED_SCRIPT_GC_MS,
  retry: false,
 });

 const source: ShadowingProgress["source"] =
  manualScript || saved?.source === "manual"
   ? "manual"
   : youtubeSegments
     ? "youtube"
     : (transcription.data?.source ?? saved?.source ?? "youtube");
 const effectiveSegments =
  manualScript?.segments ??
  (saved?.source === "manual"
   ? saved.segments
   : (youtubeSegments ?? transcription.data?.segments ?? saved?.segments)) ??
  emptySegments;
 const isTimed = manualScript?.isTimed ?? (source === "manual" ? (saved?.isTimed ?? false) : true);

 const savedTranslations =
  saved !== undefined &&
  saved.translations.length === effectiveSegments.length &&
  saved.segments.every((segment, index) => segment.text === effectiveSegments[index]?.text)
   ? saved.translations
   : undefined;
 const signature = scriptSignature(effectiveSegments);
 const progressKey = shadowingTranslationProgressQueryKey(videoId, signature);
 const translation = useQuery({
  queryKey: shadowingTranslationQueryKey(videoId, signature),
  queryFn: async (): Promise<ShadowingPreparedScript> => {
   const text: string[] = [];
   for (
    let index = 0;
    index < effectiveSegments.length;
    index += SHADOWING_TRANSLATION_BATCH_SIZE
   ) {
    const sourceText = effectiveSegments
     .slice(index, index + SHADOWING_TRANSLATION_BATCH_SIZE)
     .map((segment) => segment.text);
    const result = await fetchShadowingSupport({ videoId, sourceText });
    text.push(...result.translations);
    queryClient.setQueryData(progressKey, [...text]);
   }
   return { source, isTimed, segments: effectiveSegments, translations: text };
  },
  enabled: effectiveSegments.length > 0 && savedTranslations === undefined,
  staleTime: Number.POSITIVE_INFINITY,
  gcTime: PREPARED_SCRIPT_GC_MS,
  retry: false,
 });
 // Batches finished so far; filled by the translation request above while it runs.
 const translationProgress = useQuery({
  queryKey: progressKey,
  queryFn: () => emptyTranslations,
  enabled: false,
  gcTime: PREPARED_SCRIPT_GC_MS,
 });
 const translations =
  savedTranslations ??
  translation.data?.translations ??
  translationProgress.data ??
  emptyTranslations;

 return {
  effectiveSegments,
  isTimed,
  source,
  translations,
  /** True once every sentence has its translation. */
  translationComplete:
   effectiveSegments.length > 0 && translations.length === effectiveSegments.length,
  translationVisible: !translationHidden && translations.length > 0,
  translationPending: translation.isFetching,
  translationError: describeError(translation.error?.name ?? ""),
  transcriptionPending: transcription.isFetching,
  transcriptionError: describeError(transcription.error?.name ?? ""),
  generate() {
   void transcription.refetch();
  },
  toggleTranslation() {
   if (translations.length > 0) {
    setTranslationHidden((hidden) => !hidden);
    return;
   }
   setTranslationHidden(false);
   if (!translation.isFetching) void translation.refetch();
  },
 };
}
