"use client";

import { useQuery } from "@tanstack/react-query";
import { useSelector } from "@tanstack/react-store";
import { useMemo, useSyncExternalStore } from "react";

import { useClientSession } from "@/components/providers/QueryProvider";
import {
 getDailyReadingServerSnapshot,
 getDailyReadingSnapshot,
 subscribeDailyReading,
} from "@/features/daily-reading/local/daily-reading-storage.client";
import {
 recentSourceSchema,
 recentSourceStoragePrefix,
} from "@/features/dictation/studio-dictation-source-utils";
import { useHanziHomeCanEdit } from "@/features/hanzihome/hooks/useHanziHomeCanEdit";
import { useLearningState } from "@/features/hanzihome/hooks/useLearningState";
import type { TextbookBookSummary } from "@/features/hanzihome/static-json/textbook-catalog";
import { readListeningSession } from "@/features/passive-listening/local/listening-session-storage";
import { useShadowingProgressHistory } from "@/features/youtube-shadowing/hooks/useShadowingProgressHistory";
import { decodeJson } from "@/lib/schema/storage";
import { getBrowserStorage } from "@/lib/storage/versioned-storage";

import { buildSkillPlaces } from "../model/skill-places";
import { skillVisitsStore } from "../runtime/skill-visits-store";
import { getVisibleSkillsHubSections } from "../skills-hub-sections";

function readDictationSource(userId: string) {
 try {
  const raw = getBrowserStorage()?.getItem(`${recentSourceStoragePrefix}:${userId}`);
  return raw ? (decodeJson(raw, recentSourceSchema) ?? undefined) : undefined;
 } catch {
  return undefined;
 }
}

/** Where the learner stopped in each skill, from what every skill already stores itself. */
export function useSkillPlaces(listeningBook?: TextbookBookSummary) {
 const { userId, isResolved } = useClientSession();
 const visits = useSelector(skillVisitsStore, (state) => state.visits);
 const learning = useLearningState();
 const canManageContent = useHanziHomeCanEdit();
 const { history, isPending: isHistoryPending } = useShadowingProgressHistory();
 const { items: readings } = useSyncExternalStore(
  subscribeDailyReading,
  getDailyReadingSnapshot,
  getDailyReadingServerSnapshot,
 );
 // The skills write these while they are open, so every visit of this page reads them again.
 const stored = useQuery({
  queryKey: ["skills-hub", "stored-progress", userId],
  enabled: isResolved,
  networkMode: "always",
  staleTime: 0,
  queryFn: () =>
   userId
    ? { listening: readListeningSession(userId), dictation: readDictationSource(userId) }
    : {},
 });
 const { settings } = learning.state;

 const places = useMemo(() => {
  const visibleIds = getVisibleSkillsHubSections(canManageContent).map(({ id }) => id);
  return buildSkillPlaces({
   visits,
   shadowing: history?.[0],
   listening: stored.data?.listening,
   dictation: stored.data?.dictation,
   listeningBook,
   settings,
   readings,
  }).filter(({ sectionId }) => visibleIds.includes(sectionId));
 }, [canManageContent, history, listeningBook, readings, settings, stored.data, visits]);

 return { places, isPending: isHistoryPending || stored.isPending || learning.isLoading };
}
