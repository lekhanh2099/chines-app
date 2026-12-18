"use client";

import { useCallback, useMemo, useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { useTranslations } from "next-intl";
import { hanzihomeQueryKeys } from "@/features/hanzihome/query-keys";
import type {
 BookmarkedLessonEntry,
 BookmarkedTextbookGroup,
 StudyBundle,
} from "./vocab-hub-adapter";
import {
 buildTextbookLessonGroups,
 findAnyLessonOption,
 resolveAnyLessonDeck,
} from "./vocab-hub-any-lesson";

const loadTextbookStudy = () => import("./vocab-hub-adapter");
const NO_TEXTBOOK_GROUPS: readonly BookmarkedTextbookGroup[] = [];

/**
 * Owns the "Theo giáo trình" source: lesson summaries of the library textbooks for the
 * checklist (only while this source is active), the checked lessons and their deck.
 * Checking a lesson never bookmarks it or touches workspace resume state.
 */
export function useVocabStudyHubAnyLesson({ enabled }: { enabled: boolean }) {
 const t = useTranslations("BusinessChinese.vocabHub.anyLesson");
 const {
  data: textbookGroupsData,
  isLoading: isTextbookGroupsLoading,
  isError: isTextbookGroupsError,
  refetch: refetchTextbookGroups,
 } = useQuery({
  queryKey: hanzihomeQueryKeys.selectableTextbookGroups,
  queryFn: async () => (await loadTextbookStudy()).getSelectableTextbookGroups(),
  enabled,
  staleTime: Number.POSITIVE_INFINITY,
 });
 const [checkedLessonIds, setCheckedLessonIds] = useState<readonly string[]>([]);
 const textbookGroups = textbookGroupsData ?? NO_TEXTBOOK_GROUPS;

 const groups = useMemo(() => buildTextbookLessonGroups(textbookGroups), [textbookGroups]);
 const checkedEntries = useMemo(() => {
  const checked = new Set(checkedLessonIds);
  return textbookGroups
   .flatMap((group) => group.lessons)
   .filter((lesson) => checked.has(lesson.id));
 }, [checkedLessonIds, textbookGroups]);
 const selection = checkedLessonIds.join(",");
 // Every checked lesson must still exist; the first one stands for the whole pick.
 const option =
  checkedEntries.length > 0 && checkedEntries.length === checkedLessonIds.length
   ? findAnyLessonOption(groups, `static:${checkedEntries[0]?.id ?? ""}`)
   : undefined;
 const loadedEntries = enabled && option ? checkedEntries : [];
 const setLessonsChecked = useCallback((lessonIds: readonly string[], checked: boolean) => {
  setCheckedLessonIds((current) =>
   checked
    ? [...current, ...lessonIds.filter((id) => !current.includes(id))]
    : current.filter((id) => !lessonIds.includes(id)),
  );
 }, []);

 // Same key and data as the bookmarked lessons' deck; no placeholder data, so a new
 // pick never shows the previous deck while loading.
 const {
  data: staticBundle,
  isPending: isStaticBundlePending,
  isError: isStaticBundleError,
  refetch: refetchStaticBundle,
 } = useQuery({
  queryKey: hanzihomeQueryKeys.bookmarkedTextbookBundle(loadedEntries.map((lesson) => lesson.id)),
  queryFn: async () => ({
   ...(await (await loadTextbookStudy()).buildStudyBundleFromBookmarkedLessons(loadedEntries)),
   title: describeCheckedLessons(loadedEntries),
  }),
  enabled: loadedEntries.length > 0,
  staleTime: Number.POSITIVE_INFINITY,
 });

 const emptyBundle = useMemo<StudyBundle>(
  () => ({
   title: t("source"),
   vocabItems: [],
   sentenceDictationItems: [],
   grammarItems: [],
   practiceItems: [],
  }),
  [t],
 );

 const isSummaryLoading = isTextbookGroupsLoading;
 const isSummaryError = isTextbookGroupsError;
 const deck = resolveAnyLessonDeck({
  selection,
  option,
  isSummaryLoading,
  isLoading: isStaticBundlePending,
  isError: isStaticBundleError,
  bundle: staticBundle,
  emptyBundle,
  messages: {
   placeholder: t("placeholder"),
   loading: t("loading"),
   error: t("error"),
   missing: t("missing"),
   empty: t("empty"),
  },
 });

 const retry = () => {
  if (isTextbookGroupsError) void refetchTextbookGroups();
  if (option && isStaticBundleError) void refetchStaticBundle();
 };

 return {
  groups,
  textbookGroups,
  checkedLessonIds,
  checkedVocabCount: checkedEntries.reduce((sum, lesson) => sum + lesson.vocabCount, 0),
  setLessonsChecked,
  isSummaryLoading,
  isSummaryError,
  bundle: deck.bundle,
  status: deck.status,
  canRetry: deck.canRetry || isSummaryError,
  retry,
 };
}

/** "Hán thương mại 3 · Bài 1" for one lesson, "Hán thương mại 3 · 3 bài" for several. */
function describeCheckedLessons(lessons: readonly BookmarkedLessonEntry[]) {
 const books = [...new Set(lessons.map((lesson) => lesson.bookLabel))].join(", ");
 const only = lessons.length === 1 ? lessons[0] : undefined;
 return only ? `${only.bookLabel} · ${only.title}` : `${books} · ${lessons.length} bài`;
}
