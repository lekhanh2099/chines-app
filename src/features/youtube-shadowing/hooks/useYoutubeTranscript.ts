"use client";

import { useEffect, useRef, useState } from "react";
import { useTranslations } from "next-intl";
import { useMutation, useQuery } from "@tanstack/react-query";

import type { ParsedManualScript } from "../model/manual-script";
import {
 SHADOWING_TRANSLATION_BATCH_SIZE,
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

export function useShadowingSupport({
 videoId,
 transcript,
 manualScript,
 saved,
}: {
 videoId: string;
 transcript?: YoutubeTranscriptResponse;
 manualScript?: ParsedManualScript;
 saved?: ShadowingProgress;
}) {
 const t = useTranslations("YoutubeShadowing");
 const [showTranslation, setShowTranslation] = useState(false);
 const aiController = useRef<AbortController>(undefined);
 useEffect(() => () => aiController.current?.abort(), []);

 const transcription = useMutation({
  mutationFn: (signal: AbortSignal) => fetchShadowingSupport({ videoId, sourceText: [] }, signal),
 });
 const youtubeSegments = transcript?.outcome === "ready" ? transcript.segments : undefined;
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
 const translation = useMutation({
  mutationFn: async ({
   segments,
   signal,
  }: {
   segments: TranscriptSegment[];
   signal: AbortSignal;
  }) => {
   const text: string[] = [];
   for (let index = 0; index < segments.length; index += SHADOWING_TRANSLATION_BATCH_SIZE) {
    const sourceText = segments
     .slice(index, index + SHADOWING_TRANSLATION_BATCH_SIZE)
     .map((segment) => segment.text);
    const result = await fetchShadowingSupport({ videoId, sourceText }, signal);
    text.push(...result.translations);
   }
   return { segments, text };
  },
  onSuccess: () => setShowTranslation(true),
 });
 const translations =
  translation.data?.segments === effectiveSegments
   ? translation.data.text
   : saved?.translations.length === effectiveSegments.length &&
       saved.segments.every((segment, index) => segment.text === effectiveSegments[index]?.text)
     ? saved.translations
     : [];

 const errorMessage = (error: typeof translation.error) => {
  switch (error?.name) {
   case "MISSING_GEMINI_KEY":
    return t("ai.missingKey");
   case "GEMINI_KEY_UNREADABLE":
    return t("ai.unreadableKey");
   case "AI_QUOTA":
    return t("ai.quota");
   case "YOUTUBE_TOO_LONG":
    return t("ai.tooLong");
   default:
    return error ? t("ai.failed") : "";
  }
 };

 return {
  effectiveSegments,
  isTimed,
  source,
  translations,
  translationVisible: showTranslation && translations.length > 0,
  translationPending: translation.isPending,
  translationError: errorMessage(translation.error),
  transcriptionPending: transcription.isPending,
  transcriptionError: errorMessage(transcription.error),
  generate() {
   aiController.current = new AbortController();
   transcription.mutate(aiController.current.signal);
  },
  toggleTranslation() {
   if (translations.length > 0) {
    setShowTranslation((visible) => !visible);
    return;
   }
   aiController.current = new AbortController();
   translation.mutate({ segments: effectiveSegments, signal: aiController.current.signal });
  },
 };
}
