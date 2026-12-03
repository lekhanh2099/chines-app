import { queryOptions, type QueryClient } from "@tanstack/react-query";

import { hanzihomeQueryKeys } from "@/features/hanzihome/query-keys";
import {
 fetchHanziHomeLessonDetail,
 fetchHanziHomeLessonVocabulary,
} from "@/features/hanzihome/repositories/hanzihome-content-api-client";

export const lessonResourceStaleTime = 5 * 60 * 1000;

/** Shared by every consumer of a lesson's detail so the query key has one loader. */
export function lessonDetailQueryOptions(lessonId: string) {
 return queryOptions({
  queryKey: hanzihomeQueryKeys.lessonDetail(lessonId),
  queryFn: ({ signal }) => fetchHanziHomeLessonDetail(lessonId, { signal }),
  staleTime: lessonResourceStaleTime,
  enabled: Boolean(lessonId),
 });
}

/** Shared by every consumer of the canonical lesson vocabulary resource. */
export function lessonVocabularyQueryOptions(lessonId: string) {
 return queryOptions({
  queryKey: hanzihomeQueryKeys.lessonResource(lessonId, "vocabulary"),
  queryFn: ({ signal }) => fetchHanziHomeLessonVocabulary(lessonId, { signal }),
  staleTime: lessonResourceStaleTime,
  enabled: Boolean(lessonId),
 });
}

/** Prefetches only the lesson resources rendered above the fold. */
export function prefetchHanziHomeLessonResources(
 queryClient: QueryClient,
 lessonId: string | null | undefined,
): void {
 if (!lessonId) return;

 void queryClient.prefetchQuery(lessonDetailQueryOptions(lessonId));
 void queryClient.prefetchQuery(lessonVocabularyQueryOptions(lessonId));
}
