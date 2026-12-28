"use client";

import { keepPreviousData, useQuery } from "@tanstack/react-query";

import { useClientSession } from "@/components/providers/QueryProvider";
import { hanzihomeQueryKeys } from "@/features/hanzihome/query-keys";
import { versionedContentUrl } from "@/lib/content-version";

import {
 reusedVocabularyResponseSchema,
 VOCABULARY_LOOKUP_SIZE,
 VOCABULARY_WORD_MAX_LENGTH,
 vocabularyEntriesResponseSchema,
 vocabularyWordSchema,
 type VocabularyEntry,
} from "./vocabulary-index";

// The store ships with the deployment, so an answer never goes stale. The queries ask even without
// a network, where the service worker may have the answer.

/** Whether `hanzi` occurs in more than one lesson, textbook or note of the store. */
export function useIsReusedVocabularyWord(hanzi: string) {
 const { userId } = useClientSession();
 const reused = useQuery({
  queryKey: hanzihomeQueryKeys.reusedVocabulary,
  queryFn: async ({ signal }) => {
   const response = await fetch(versionedContentUrl("/api/hanzihome/vocabulary/reused"), {
    signal,
   });
   if (!response.ok) throw new Error(`Reused vocabulary failed with status ${response.status}`);
   return new Set(reusedVocabularyResponseSchema.parse(await response.json()).words);
  },
  // The pages of a word need a session, so a guest gets no link to them.
  enabled: Boolean(userId),
  staleTime: Infinity,
  networkMode: "always",
 });
 return reused.data?.has(hanzi.trim()) ?? false;
}

/** Every reading of `hanzi`, its meaning in each lesson and its characters, loaded on demand. */
export function useVocabularyWord(hanzi: string, enabled: boolean) {
 const word = hanzi.trim();
 return useQuery({
  queryKey: hanzihomeQueryKeys.vocabularyWord(word),
  queryFn: async ({ signal }) => {
   const response = await fetch(
    versionedContentUrl(`/api/hanzihome/vocabulary/words/${encodeURIComponent(word)}`),
    { signal },
   );
   if (!response.ok) throw new Error(`Vocabulary word failed with status ${response.status}`);
   return vocabularyWordSchema.parse(await response.json());
  },
  enabled: enabled && word.length > 0,
  staleTime: Infinity,
  networkMode: "always",
 });
}

const noEntries: VocabularyEntry[] = [];

/** The store words with the given ids, and every reading of the given written forms. */
export function useVocabularyEntries({
 ids,
 forms,
}: {
 ids: readonly string[];
 forms: readonly string[];
}) {
 const words = [
  ...[...new Set(ids)].map((id) => ["id", id]),
  ...[...new Set(forms.map((form) => form.trim()))]
   .filter((form) => form.length > 0 && form.length <= VOCABULARY_WORD_MAX_LENGTH)
   .map((form) => ["hanzi", form]),
 ];
 // The same words always make the same requests, so the service worker has the answers later.
 const requests = Array.from(
  { length: Math.ceil(words.length / VOCABULARY_LOOKUP_SIZE) },
  (_, at) =>
   new URLSearchParams(
    words.slice(at * VOCABULARY_LOOKUP_SIZE, (at + 1) * VOCABULARY_LOOKUP_SIZE),
   ).toString(),
 );
 const query = useQuery({
  queryKey: hanzihomeQueryKeys.vocabularyEntries(requests),
  queryFn: async ({ signal }) => {
   const answers = await Promise.all(
    requests.map(async (request) => {
     const response = await fetch(
      versionedContentUrl(`/api/hanzihome/vocabulary/entries?${request}`),
      { signal },
     );
     if (!response.ok) throw new Error(`Vocabulary words failed with status ${response.status}`);
     return vocabularyEntriesResponseSchema.parse(await response.json()).entries;
    }),
   );
   return answers.flat();
  },
  enabled: requests.length > 0,
  staleTime: Infinity,
  networkMode: "always",
  refetchOnReconnect: true,
  // A word more or less keeps the others on show while the new list loads.
  placeholderData: keepPreviousData,
 });
 return {
  entries: query.data ?? noEntries,
  isLoading: query.isLoading,
  isError: query.isError,
  refetch: query.refetch,
 };
}
