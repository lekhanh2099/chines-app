"use client";

import { useCallback } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";

import {
 buildLessonSectionsResource,
 attachLessonVocabularyResource,
 type LessonSectionsResource,
} from "@/features/hanzihome/repositories/hanzihome-content-resources";
import { HanziHomeApiError } from "@/features/hanzihome/repositories/hanzihome-content-api-client";
import type { useRouter } from "@/i18n/navigation";
import type { HanziHomeLesson } from "@/features/hanzihome/types";
import {
 lessonDetailQueryOptions,
 lessonVocabularyQueryOptions,
 prefetchHanziHomeLessonResources,
} from "@/features/hanzihome/utils/lesson-prefetch";

export function usePrefetchHanziHomeLesson(
 prefetchRoute: ReturnType<typeof useRouter>["prefetch"],
) {
 const queryClient = useQueryClient();
 return useCallback(
  (lessonId: HanziHomeLesson["id"], href: string) => {
   if (!lessonId) return;
   prefetchRoute(href);
   prefetchHanziHomeLessonResources(queryClient, lessonId);
  },
  [prefetchRoute, queryClient],
 );
}

function retryLessonResource(failureCount: number, error: Error) {
 const status = error instanceof HanziHomeApiError ? error.status : undefined;
 if (status === 401 || status === 403 || status === 404 || status === 412) {
  return false;
 }
 return failureCount < 2;
}

export function useHanziHomeLessonDetailResource(lessonId: string) {
 return useQuery({ ...lessonDetailQueryOptions(lessonId), retry: retryLessonResource });
}

export function useHanziHomeLessonSections(lessonId: string): LessonSectionsResource | null {
 const detailQuery = useHanziHomeLessonDetailResource(lessonId);
 const vocabularyQuery = useHanziHomeLessonVocabulary(lessonId);

 return detailQuery.data && vocabularyQuery.data
  ? buildLessonSectionsResource(
     attachLessonVocabularyResource(detailQuery.data, vocabularyQuery.data),
    )
  : null;
}

export function useHanziHomeLessonVocabulary(lessonId: string) {
 return useQuery({ ...lessonVocabularyQueryOptions(lessonId), retry: retryLessonResource });
}
