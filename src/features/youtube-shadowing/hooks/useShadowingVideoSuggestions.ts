"use client";

import { useQuery } from "@tanstack/react-query";

import { useClientSession } from "@/components/providers/QueryProvider";

import type { ShadowingVideoTopic } from "../model/video-suggestions.schemas";
import { fetchShadowingVideoSuggestions } from "../services/video-suggestions.client";

// Matches how long the server keeps one copy of a channel feed.
const SUGGESTIONS_STALE_MS = 30 * 60 * 1000;

export function useShadowingVideoSuggestions(topic: ShadowingVideoTopic) {
 const { userId, isResolved } = useClientSession();
 return useQuery({
  queryKey: ["youtube-shadowing", "video-suggestions", topic],
  queryFn: ({ signal }) => fetchShadowingVideoSuggestions(topic, signal),
  enabled: isResolved && Boolean(userId),
  staleTime: SUGGESTIONS_STALE_MS,
  retry: false,
 });
}
