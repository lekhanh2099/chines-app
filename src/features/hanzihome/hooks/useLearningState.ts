"use client";

import { useSelector } from "@tanstack/react-store";
import { useEffect, useMemo } from "react";
import { queryOptions, useQuery, useQueryClient } from "@tanstack/react-query";

import { useClientSession } from "@/components/providers/QueryProvider";
import type { CustomVocabItem, UserLearningState } from "@/features/hanzihome/types";
import { loadLearningStateLocalFirst } from "@/features/hanzihome/local/learning-state-local-first";
import {
 emptyLearningState,
 normalizeLearningState,
} from "@/features/hanzihome/utils/learning-state";
import { hanzihomeQueryKeys } from "@/features/hanzihome/query-keys";
import type { LearnedReadingSettings } from "@/features/hanzihome/pronunciation/learned-readings";
import type { WordEdits } from "@/features/hanzihome/vocabulary-index/learner-words";
import { useOnlineStatus } from "@/hooks/useOnlineStatus";

import {
 defaultSyncUiState,
 learningStateSyncStore,
 syncLearningState,
 updateOwnerSyncUiState,
} from "./learning-state-sync-store";
import {
 applyBookmarkToggle,
 applyCustomVocabAdd,
 applyCustomVocabRemove,
 applyCustomVocabRestore,
 applyCustomVocabToggle,
 applyCustomVocabUpdate,
 applyPlacePinyinEdit,
 applyReadingEdit,
 applyReadingRemove,
 applySettingsUpdate,
 applyWordEdit,
 type NewCustomVocabItem,
 type WordDraft,
} from "./learning-state-update-model";
import { useLearningStateWrites } from "./useLearningStateWrites";

export { getLearningStateSyncState, type DurabilityStatus } from "./learning-state-sync-store";

function learningStateQueryOptions({
 userId,
 isResolved,
}: Pick<ReturnType<typeof useClientSession>, "userId" | "isResolved">) {
 return queryOptions({
  queryKey: hanzihomeQueryKeys.learningState(userId),
  enabled: isResolved,
  networkMode: "always",
  queryFn: () =>
   userId
    ? loadLearningStateLocalFirst(userId)
    : Promise.resolve(normalizeLearningState(emptyLearningState)),
 });
}

export function LearningStateSyncAgent() {
 const session = useClientSession();
 const { userId } = session;
 const queryClient = useQueryClient();
 const isOnline = useOnlineStatus();
 const query = useQuery(learningStateQueryOptions(session));

 useEffect(() => {
  if (!userId) return;
  updateOwnerSyncUiState(userId, (state) => ({ ...state, isOnline }));
  if (isOnline && query.isSuccess) void syncLearningState(queryClient, userId);
 }, [isOnline, query.isSuccess, queryClient, userId]);

 useEffect(() => {
  if (!userId || !query.isSuccess) return;
  const handleFocus = () => {
   void syncLearningState(queryClient, userId);
  };

  window.addEventListener("focus", handleFocus);

  return () => {
   window.removeEventListener("focus", handleFocus);
  };
 }, [query.isSuccess, queryClient, userId]);

 return null;
}

export function useLearningSettings(): UserLearningState["settings"] {
 const query = useQuery({
  ...learningStateQueryOptions(useClientSession()),
  select: (state) => state.settings,
 });
 return query.data ?? emptyLearningState.settings;
}

const selectWordEdits = ({
 settings: { wordEdits, meaningEdits, placePinyinEdits },
}: UserLearningState): WordEdits => ({
 wordEdits,
 meaningEdits,
 placePinyinEdits,
});
const noWordEdits: WordEdits = {};

/** What the learner changed of the store words. The object stays the same until an edit does. */
export function useWordEdits(): WordEdits {
 const query = useQuery({
  ...learningStateQueryOptions(useClientSession()),
  select: selectWordEdits,
 });
 return query.data ?? noWordEdits;
}

const selectReadingEdits = ({
 settings: { readingEdits, placePinyinEdits },
}: UserLearningState): LearnedReadingSettings => ({ readingEdits, placePinyinEdits });
const noReadingEdits: LearnedReadingSettings = {};

/** The readings the learner corrected. The object stays the same until one of them changes. */
export function useReadingEdits(): LearnedReadingSettings {
 const query = useQuery({
  ...learningStateQueryOptions(useClientSession()),
  select: selectReadingEdits,
 });
 return query.data ?? noReadingEdits;
}

export function useLearningState() {
 const session = useClientSession();
 const { userId, isResolved } = session;
 const queryClient = useQueryClient();
 const syncUiState = useSelector(
  learningStateSyncStore,
  (value) => (userId ? value.byOwner.get(userId) : undefined) ?? defaultSyncUiState,
 );
 const queryKey = hanzihomeQueryKeys.learningState(userId);
 const query = useQuery(learningStateQueryOptions(session));
 const state = useMemo(
  () => normalizeLearningState(query.data ?? emptyLearningState),
  [query.data],
 );
 const { retrySync, updateState } = useLearningStateWrites({
  userId,
  queryClient,
  queryKey,
  queryData: query.data,
 });

 return useMemo(
  () => ({
   state,
   isLoading: !isResolved || query.isLoading,
   isSaving: syncUiState.status === "syncing",
   isError: query.isError || syncUiState.status === "error",
   isOnline: syncUiState.isOnline,
   syncStatus: syncUiState.status,
   durability: syncUiState.durability,
   pendingSyncCount: syncUiState.pendingCount,
   lastSyncError: syncUiState.lastError,
   retrySync,

   updateSettings: (settings: Partial<UserLearningState["settings"]>) =>
    updateState((current) => applySettingsUpdate(current, settings)),

   toggleBookmark: (scope: keyof UserLearningState["bookmarks"], id: string) =>
    updateState((current) => applyBookmarkToggle(current, scope, id)),

   addCustomVocab: (items: readonly NewCustomVocabItem[]) =>
    updateState((current) => applyCustomVocabAdd(current, items)),

   updateCustomVocab: (id: string, patch: Partial<NewCustomVocabItem>) =>
    updateState((current) => applyCustomVocabUpdate(current, id, patch)),

   removeCustomVocab: (id: string) => updateState((current) => applyCustomVocabRemove(current, id)),

   restoreCustomVocab: (item: CustomVocabItem) =>
    updateState((current) => applyCustomVocabRestore(current, item)),

   toggleCustomVocab: (item: NewCustomVocabItem) =>
    updateState((current) => applyCustomVocabToggle(current, item)),

   editWord: (entry: Parameters<typeof applyWordEdit>[1], draft: WordDraft) =>
    updateState((current) => applyWordEdit(current, entry, draft)),

   saveReading: (key: string, edit: Parameters<typeof applyReadingEdit>[2]) =>
    updateState((current) => applyReadingEdit(current, key, edit)),

   savePlacePinyin: (placeId: string, edit: Parameters<typeof applyPlacePinyinEdit>[2]) =>
    updateState((current) => applyPlacePinyinEdit(current, placeId, edit)),

   removeReading: (id: string) => updateState((current) => applyReadingRemove(current, id)),
  }),
  [isResolved, query.isError, query.isLoading, retrySync, state, syncUiState, updateState],
 );
}
