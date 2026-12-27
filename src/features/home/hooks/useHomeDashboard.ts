"use client";

import { useQuery } from "@tanstack/react-query";
import { useMemo } from "react";

import { useClientSession } from "@/components/providers/QueryProvider";
import { useHanziHomeCatalogQuery } from "@/features/hanzihome/hooks/useHanziHomeCatalogData";
import { useLearningState } from "@/features/hanzihome/hooks/useLearningState";
import { hanzihomeQueryKeys } from "@/features/hanzihome/query-keys";
import { useRecentNotes } from "@/features/notes/hooks/useRecentNotes";
import { fetchHomeLearningOverview } from "@/features/home/home-learning-overview-api";
import type { TextbookBookSummary } from "@/features/hanzihome/static-json/textbook-catalog";
import { buildHomeCourseGroups, buildHomeResumeBooks } from "@/features/home/home-dashboard.utils";
import type { HomeDashboardModel } from "@/features/home/types";

export function useHomeDashboard(textbooks: TextbookBookSummary[]): HomeDashboardModel {
 const { userId } = useClientSession();
 const catalogQuery = useHanziHomeCatalogQuery({ includeLessons: true });
 const catalog = catalogQuery.data;
 const learning = useLearningState();
 const recentNotes = useRecentNotes(3);
 const refetchRecentNotes = recentNotes.refetch;
 // learningPulse has no rendered consumer on Home; keep the overview query disabled on
 // mount so it does not fire a redundant request on every visit.
 const learningOverviewQuery = useQuery({
  queryKey: hanzihomeQueryKeys.homeLearningOverview(userId),
  enabled: false,
  queryFn: fetchHomeLearningOverview,
  staleTime: 30_000,
 });
 const refetchLearningOverview = learningOverviewQuery.refetch;

 return useMemo(() => {
  const learningOverview = learningOverviewQuery.data;
  const bookmarkedCount = Object.values(learning.state.bookmarks).reduce(
   (total, items) => total + (items?.length ?? 0),
   0,
  );
  const courses = buildHomeCourseGroups(catalog, textbooks, learning.state.settings);

  return {
   courses,
   resumeBooks: buildHomeResumeBooks(courses, learning.state.settings.bookLastStudiedAt),
   studiedAt: learning.state.settings.bookLastStudiedAt,
   catalogUnavailable: catalogQuery.isError,
   learningPulse: {
    bookmarkedCount,
    readerCompletedCount: learningOverview?.readerCompletedCount ?? 0,
    readerDocumentCount: learningOverview?.readerDocumentCount ?? 0,
    overviewAvailable: learningOverview !== undefined,
    overviewLoading: learningOverviewQuery.isFetching,
    overviewUnavailable: learningOverviewQuery.isError,
   },
   retryLearningOverview: () => {
    void refetchLearningOverview();
   },
   recentNotes: recentNotes.data ?? [],
   recentNotesLoading: recentNotes.isLoading,
   recentNotesUnavailable: recentNotes.isError,
   retryRecentNotes: () => {
    void refetchRecentNotes();
   },
   // Only data rendered above the fold gates the page loading state. learningPulse
   // has no rendered consumer, so its query must not hold the dashboard behind AppLoading.
   isLoading: catalogQuery.isPending || learning.isLoading,
  };
 }, [
  textbooks,
  catalog,
  catalogQuery.isError,
  catalogQuery.isPending,
  learning.isLoading,
  learning.state,
  recentNotes.data,
  recentNotes.isError,
  recentNotes.isLoading,
  refetchRecentNotes,
  learningOverviewQuery.data,
  learningOverviewQuery.isError,
  learningOverviewQuery.isFetching,
  refetchLearningOverview,
 ]);
}
