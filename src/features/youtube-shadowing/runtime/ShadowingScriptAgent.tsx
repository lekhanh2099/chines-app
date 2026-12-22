"use client";

import { useEffect, useEffectEvent } from "react";
import { useQueryClient, type QueryCacheNotifyEvent } from "@tanstack/react-query";
import { useTranslations } from "next-intl";
import { z } from "zod";

import {
 appNotificationStatusSchema,
 appNotificationsStore,
} from "@/stores/shell/app-notifications-store";

import { useShadowingProgressWrites } from "../hooks/useShadowingProgressHistory";
import {
 SHADOWING_AI_TRANSCRIPT_QUERY_KIND,
 SHADOWING_TRANSLATION_QUERY_KIND,
 useShadowingAiErrorMessage,
 youtubeTranscriptQueryKey,
} from "../hooks/useYoutubeTranscript";
import { readShadowingHistory } from "../local/shadowing-history-storage";
import {
 shadowingAiResponseSchema,
 shadowingPreparedScriptSchema,
 youtubeTranscriptResponseSchema,
 youtubeVideoIdSchema,
} from "../model/youtube-transcript.schemas";

const status = appNotificationStatusSchema.enum;

// Query keys are plain arrays; only the two background jobs of this feature are of interest.
const scriptJobQueryKeySchema = z
 .tuple([
  z.literal("youtube-shadowing"),
  z.enum([SHADOWING_AI_TRANSCRIPT_QUERY_KIND, SHADOWING_TRANSLATION_QUERY_KIND]),
  youtubeVideoIdSchema,
 ])
 .rest(z.string());

function isWatching(videoId: string) {
 return (
  window.location.pathname.endsWith("/shadowing") &&
  new URLSearchParams(window.location.search).get("v") === videoId
 );
}

/**
 * Runs for the whole signed-in app: keeps scripts that finish while the learner is on another
 * screen, and reports transcription and translation in the notification bell.
 */
export function ShadowingScriptAgent() {
 const t = useTranslations("YoutubeShadowing.notifications");
 const describeError = useShadowingAiErrorMessage();
 const queryClient = useQueryClient();
 const { storageKey, savePreparedScript } = useShadowingProgressWrites();

 const handleScriptJob = useEffectEvent(
  (event: QueryCacheNotifyEvent, [, kind, videoId]: z.infer<typeof scriptJobQueryKeySchema>) => {
   const { post, dismiss } = appNotificationsStore.actions;
   if (event.type !== "updated") return;
   const isTranscription = kind === SHADOWING_AI_TRANSCRIPT_QUERY_KIND;

   const transcript = youtubeTranscriptResponseSchema.safeParse(
    queryClient.getQueryData(youtubeTranscriptQueryKey(videoId)),
   );
   const title =
    (transcript.success ? transcript.data.title : "") ||
    (readShadowingHistory(storageKey).find((item) => item.videoId === videoId)?.title ?? "");
   const detail = (text: string) => [title, text].filter(Boolean).join(" · ");
   const notification = {
    id: `shadowing-script:${videoId}`,
    action: { label: t("open"), href: `/shadowing?v=${videoId}` },
   };

   if (event.action.type === "fetch") {
    post({
     ...notification,
     status: status.running,
     title: isTranscription ? t("transcribingTitle") : t("translatingTitle"),
     detail: detail(t("runningDetail")),
     seen: true,
    });
    return;
   }

   if (event.action.type === "error") {
    // The workspace shows the failure itself; the bell only reports it elsewhere.
    if (isWatching(videoId)) {
     dismiss(notification.id);
     return;
    }
    const error = event.query.state.error;
    post({
     id: notification.id,
     action: { label: t("openVideo"), href: notification.action.href },
     status: status.error,
     title: isTranscription ? t("transcriptionFailedTitle") : t("translationFailedTitle"),
     detail: detail(describeError(error instanceof Error ? error.name : "")),
     seen: false,
    });
    return;
   }

   if (event.action.type !== "success") return;
   if (isTranscription) {
    const result = shadowingAiResponseSchema.safeParse(event.query.state.data);
    if (!result.success) return;
    const { segments, source } = result.data;
    savePreparedScript(videoId, title, { source, isTimed: true, segments, translations: [] });
    post({
     ...notification,
     status: status.success,
     title: t("scriptReadyTitle"),
     detail: detail(t("untranslatedDetail", { count: segments.length })),
     seen: isWatching(videoId),
    });
    return;
   }

   const script = shadowingPreparedScriptSchema.safeParse(event.query.state.data);
   if (!script.success) return;
   savePreparedScript(videoId, title, script.data);
   post({
    ...notification,
    status: status.success,
    title: t("scriptReadyTitle"),
    detail: detail(t("translatedDetail", { count: script.data.segments.length })),
    seen: isWatching(videoId),
   });
  },
 );

 useEffect(
  () =>
   queryClient.getQueryCache().subscribe((event) => {
    // The cache also reports observers being created while React renders. Only state
    // changes of the two script jobs, which come from network callbacks, reach the handler.
    if (event.type !== "updated") return;
    const job = scriptJobQueryKeySchema.safeParse(event.query.queryKey);
    if (job.success) handleScriptJob(event, job.data);
   }),
  [queryClient],
 );

 return null;
}
