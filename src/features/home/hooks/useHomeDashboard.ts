"use client";

import { useQuery } from "@tanstack/react-query";
import { startOfToday } from "date-fns";
import { useMemo } from "react";
import { useTranslations } from "next-intl";

import { useClientSession } from "@/components/providers/QueryProvider";
import { useHanziHomeCatalogQuery } from "@/features/hanzihome/hooks/useHanziHomeCatalogData";
import { useLearningState } from "@/features/hanzihome/hooks/useLearningState";
import {
 fetchPracticeAttemptCount,
 fetchRecentPracticeAttempts,
} from "@/features/hanzihome/practice/practice-attempt-api";
import { hanzihomeQueryKeys } from "@/features/hanzihome/query-keys";
import { useRecentNotes } from "@/features/notes/hooks/useRecentNotes";
import { fetchHomeLearningOverview } from "@/features/home/home-learning-overview-api";
import type { TextbookBookSummary } from "@/features/hanzihome/static-json/textbook-catalog";
import { buildHomeCourseGroups, buildHomeResumeBooks } from "@/features/home/home-dashboard.utils";
import { buildHomeRecentActivity } from "@/features/home/home-dashboard.utils";
import type { HomeDashboardModel } from "@/features/home/types";

export function useHomeDashboard(textbooks: TextbookBookSummary[]): HomeDashboardModel {
 const t = useTranslations("Home");
 const { userId, isResolved } = useClientSession();
 const catalogQuery = useHanziHomeCatalogQuery({ includeLessons: true });
 const catalog = catalogQuery.data;
 const learning = useLearningState();
 const recentNotes = useRecentNotes(3);
 const refetchRecentNotes = recentNotes.refetch;
 const todayStart = startOfToday().toISOString();
 // learningPulse (overview + reviewed-today count) has no rendered consumer on Home;
 // keep both queries disabled on mount so they do not fire redundant requests on every visit.
 const learningOverviewQuery = useQuery({
  queryKey: hanzihomeQueryKeys.homeLearningOverview(userId),
  enabled: false,
  queryFn: fetchHomeLearningOverview,
  staleTime: 30_000,
 });
 const reviewAttemptsQuery = useQuery({
  queryKey: hanzihomeQueryKeys.practiceAttemptsRecent(userId, "review"),
  enabled: isResolved && userId !== null,
  queryFn: () =>
   userId ? fetchRecentPracticeAttempts({ surface: "review", limit: 50 }) : Promise.resolve([]),
  staleTime: 30_000,
 });
 const reviewTodayCountQuery = useQuery({
  queryKey: hanzihomeQueryKeys.practiceAttemptsCount(userId, "review", todayStart),
  enabled: false,
  queryFn: () =>
   userId
    ? fetchPracticeAttemptCount({
       surface: "review",
       since: todayStart,
       until: new Date().toISOString(),
      })
    : Promise.resolve(0),
  staleTime: 30_000,
 });
 const refetchLearningOverview = learningOverviewQuery.refetch;
 const refetchRecentActivity = reviewAttemptsQuery.refetch;
 const refetchReviewedToday = reviewTodayCountQuery.refetch;

 return useMemo(() => {
  const progressItems = [
   ...Object.values(learning.state.progress.vocab ?? {}),
   ...Object.values(learning.state.progress.grammar ?? {}),
  ];
  const reviewCount = progressItems.filter(
   (item) => item.status === "learning" || item.status === "hard",
  ).length;
  const knownCount = progressItems.filter((item) => item.status === "known").length;
  const attempts = reviewAttemptsQuery.data ?? [];
  const reviewedTodayCount = reviewTodayCountQuery.data ?? 0;
  const learningOverview = learningOverviewQuery.data;
  const bookmarkedCount = Object.values(learning.state.bookmarks).reduce(
   (total, items) => total + (items?.length ?? 0),
   0,
  );
  const recentActivity = buildHomeRecentActivity(attempts, {
   fallback: {
    vocab: t("activity.fallbackLabels.vocab"),
    grammar: t("activity.fallbackLabels.grammar"),
    radical: t("activity.fallbackLabels.radical"),
   },
   kind: {
    vocab: t("activity.kinds.vocab"),
    grammar: t("activity.kinds.grammar"),
    radical: t("activity.kinds.radical"),
   },
  });

  const courses = buildHomeCourseGroups(catalog, textbooks, learning.state.settings);

  return {
   courses,
   resumeBooks: buildHomeResumeBooks(courses, learning.state.settings.bookLastStudiedAt),
   catalogUnavailable: catalogQuery.isError,
   learningPulse: {
    trackedCount: progressItems.length,
    reviewCount,
    knownCount,
    reviewedTodayCount,
    bookmarkedCount,
    readerCompletedCount: learningOverview?.readerCompletedCount ?? 0,
    readerDocumentCount: learningOverview?.readerDocumentCount ?? 0,
    overviewAvailable: learningOverview !== undefined,
    overviewLoading: learningOverviewQuery.isFetching,
    overviewUnavailable: learningOverviewQuery.isError,
    reviewedTodayAvailable: reviewTodayCountQuery.data !== undefined,
    reviewedTodayLoading: reviewTodayCountQuery.isFetching,
    reviewedTodayUnavailable: reviewTodayCountQuery.isError,
   },
   recentActivity,
   recentActivityLoading: reviewAttemptsQuery.isFetching,
   recentActivityUnavailable: reviewAttemptsQuery.isError,
   retryRecentActivity: () => {
    void refetchRecentActivity();
   },
   retryLearningOverview: () => {
    void refetchLearningOverview();
   },
   retryReviewedToday: () => {
    void refetchReviewedToday();
   },
   recentNotes: recentNotes.data ?? [],
   recentNotesLoading: recentNotes.isLoading,
   recentNotesUnavailable: recentNotes.isError,
   retryRecentNotes: () => {
    void refetchRecentNotes();
   },
   // Only data rendered above the fold gates the page loading state. learningPulse
   // (overview + reviewed-today count) has no rendered consumer, so its
   // queries must not hold the whole dashboard behind AppLoading.
   isLoading:
    catalogQuery.isPending ||
    learning.isLoading ||
    (userId !== null && reviewAttemptsQuery.isPending && !reviewAttemptsQuery.isFetched),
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
  reviewAttemptsQuery.data,
  reviewAttemptsQuery.isError,
  reviewAttemptsQuery.isFetching,
  reviewAttemptsQuery.isFetched,
  reviewAttemptsQuery.isPending,
  reviewTodayCountQuery.data,
  reviewTodayCountQuery.isError,
  reviewTodayCountQuery.isFetching,
  refetchLearningOverview,
  refetchRecentActivity,
  refetchReviewedToday,
  userId,
  t,
 ]);
}
