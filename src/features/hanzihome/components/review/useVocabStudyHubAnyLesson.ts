"use client";

import { useCallback, useMemo, useState } from "react";
import { hashKey, useQuery } from "@tanstack/react-query";
import { useTranslations } from "next-intl";
import { hanzihomeQueryKeys } from "@/features/hanzihome/query-keys";
import type { WordEdits } from "@/features/hanzihome/vocabulary-index/learner-words";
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
export function useVocabStudyHubAnyLesson({
 enabled,
 edits,
}: {
 enabled: boolean;
 edits: WordEdits;
}) {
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
 const bundleKey = hanzihomeQueryKeys.bookmarkedTextbookBundle(
  loadedEntries.map((lesson) => lesson.id),
  edits,
 );
 const setLessonsChecked = useCallback((lessonIds: readonly string[], checked: boolean) => {
  setCheckedLessonIds((current) =>
   checked
    ? [...current, ...lessonIds.filter((id) => !current.includes(id))]
    : current.filter((id) => !lessonIds.includes(id)),
  );
 }, []);

 // Same key and data as the bookmarked lessons' deck. An edited word keeps the deck on show while
 // it is built again; a new pick never shows the previous deck while loading.
 const {
  data: loadedBundle,
  isPending: isStaticBundlePending,
  isError: isStaticBundleError,
  refetch: refetchStaticBundle,
 } = useQuery({
  queryKey: bundleKey,
  queryFn: async () =>
   (await loadTextbookStudy()).buildStudyBundleFromBookmarkedLessons(loadedEntries, edits),
  enabled: loadedEntries.length > 0,
  staleTime: Number.POSITIVE_INFINITY,
  // The edits are the last part of the key.
  placeholderData: (previous, previousQuery) =>
   previousQuery && hashKey(previousQuery.queryKey.slice(0, -1)) === hashKey(bundleKey.slice(0, -1))
    ? previous
    : undefined,
 });
 const title = describeCheckedLessons(loadedEntries);
 const staticBundle = useMemo(
  () => loadedBundle && { ...loadedBundle, title },
  [loadedBundle, title],
 );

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
