"use client";

import { useCallback, useMemo, useState } from "react";
import { keepPreviousData, useQuery } from "@tanstack/react-query";
import { useTranslations } from "next-intl";
import { useLearningState, useWordEdits } from "@/features/hanzihome/hooks/useLearningState";
import { hanzihomeQueryKeys } from "@/features/hanzihome/query-keys";
import {
 EMPTY_IT_WEB_CORPUS,
 fetchItWebVocabCorpus,
} from "@/features/hanzihome/static-json/it-web-vocab";
import { currentLearnerItem } from "@/features/hanzihome/vocabulary-index/learner-words";
import { useLearnerWords } from "@/features/hanzihome/vocabulary-index/useLearnerWords";
import { useVocabStudyHubAnyLesson } from "./useVocabStudyHubAnyLesson";
import type { BookmarkedTextbookGroup, StudyBundle } from "./vocab-hub-adapter";
import {
 buildCustomVaultBundle,
 buildItQuickBundle,
 describeBookmarkedScope,
 selectBookmarkedLessons,
 type HubSourceMode,
} from "./vocab-hub-model";

// The textbook corpus (~4 MB) is only needed for bookmarked lessons, so it is
// loaded on demand instead of being bundled into every route that shows the hub.
const loadTextbookStudy = () => import("./vocab-hub-adapter");
const NO_BOOKMARKED_GROUPS: readonly BookmarkedTextbookGroup[] = [];
const EMPTY_BOOKMARKED_BUNDLE: StudyBundle = {
 title: "Bài đã đánh dấu",
 vocabItems: [],
 sentenceDictationItems: [],
 grammarItems: [],
 practiceItems: [],
};

/** Owns the hub's deck: source selection, bookmarked/IT/any-lesson scope and the active bundle. */
export function useVocabStudyHubDeck({
 defaultSource,
 shouldLoadBundle = true,
}: {
 defaultSource: HubSourceMode;
 shouldLoadBundle?: boolean;
}) {
 const t = useTranslations("BusinessChinese.vocabHub.workspace");
 const learning = useLearningState();
 const edits = useWordEdits();
 const bookmarkedLessonIds = useMemo(
  () => learning.state.bookmarks.lessons ?? [],
  [learning.state.bookmarks.lessons],
 );

 const bookmarkedGroupsQuery = useQuery({
  queryKey: hanzihomeQueryKeys.bookmarkedTextbookGroups(bookmarkedLessonIds),
  queryFn: async () => (await loadTextbookStudy()).getBookmarkedTextbookGroups(bookmarkedLessonIds),
  enabled: bookmarkedLessonIds.length > 0,
  staleTime: Number.POSITIVE_INFINITY,
  // Keep the previous deck while a new selection loads instead of flashing empty.
  placeholderData: keepPreviousData,
 });
 const bookmarkedGroups =
  bookmarkedLessonIds.length > 0
   ? (bookmarkedGroupsQuery.data ?? NO_BOOKMARKED_GROUPS)
   : NO_BOOKMARKED_GROUPS;
 const allBookmarkedLessons = useMemo(
  () => bookmarkedGroups.flatMap((g) => g.lessons),
  [bookmarkedGroups],
 );
 const totalBookmarkedLessons = allBookmarkedLessons.length;

 // Derive active source mode dynamically when the user hasn't explicitly picked one yet,
 // so hydrated bookmarked lessons automatically activate "bookmarked-lessons".
 const [userSelectedSource, setUserSelectedSource] = useState<HubSourceMode | null>(null);
 const sourceMode: HubSourceMode = useMemo(() => {
  if (userSelectedSource) return userSelectedSource;
  if (defaultSource === "bookmarked-lessons") {
   return totalBookmarkedLessons > 0 ? "bookmarked-lessons" : "it-quick";
  }
  return defaultSource;
 }, [defaultSource, totalBookmarkedLessons, userSelectedSource]);

 // IT Quick State (single selector value: "preset:<key>" or "group:<id>")
 const itCorpusQuery = useQuery({
  queryKey: hanzihomeQueryKeys.itVocabulary,
  queryFn: ({ signal }) => fetchItWebVocabCorpus(signal),
  staleTime: Number.POSITIVE_INFINITY,
  // Asks even without a network, where the service worker may have the list.
  networkMode: "always",
  refetchOnReconnect: true,
 });
 const itCorpus = itCorpusQuery.data ?? EMPTY_IT_WEB_CORPUS;
 const [itSelection, setItSelection] = useState<string>("preset:core20");

 // Bookmarked lessons are checked by default; the learner unchecks the ones to skip, so a
 // lesson bookmarked later joins the selection without another step.
 const [excludedLessonIds, setExcludedLessonIds] = useState<readonly string[]>([]);

 const selectedBookmarkedLessons = useMemo(
  () => allBookmarkedLessons.filter((lesson) => !excludedLessonIds.includes(lesson.id)),
  [allBookmarkedLessons, excludedLessonIds],
 );
 // Scope value for the compact selector ("all" | "book:<bookKey>" | "lesson:<lessonId>" | "custom").
 const bookmarkedSelection = useMemo(
  () => describeBookmarkedScope(selectedBookmarkedLessons, bookmarkedGroups, allBookmarkedLessons),
  [allBookmarkedLessons, bookmarkedGroups, selectedBookmarkedLessons],
 );
 const setBookmarkedSelection = useCallback(
  (scope: string) => {
   const chosenIds = new Set(
    selectBookmarkedLessons(scope, bookmarkedGroups, allBookmarkedLessons).map(
     (lesson) => lesson.id,
    ),
   );
   setExcludedLessonIds(
    allBookmarkedLessons.filter((lesson) => !chosenIds.has(lesson.id)).map((lesson) => lesson.id),
   );
  },
  [allBookmarkedLessons, bookmarkedGroups],
 );
 const setBookmarkedLessonsChecked = useCallback(
  (lessonIds: readonly string[], checked: boolean) => {
   setExcludedLessonIds((excluded) =>
    checked
     ? excluded.filter((id) => !lessonIds.includes(id))
     : [...excluded, ...lessonIds.filter((id) => !excluded.includes(id))],
   );
  },
  [],
 );

 const bookmarkedBundleQuery = useQuery({
  queryKey: hanzihomeQueryKeys.bookmarkedTextbookBundle(
   selectedBookmarkedLessons.map((lesson) => lesson.id),
   edits,
  ),
  queryFn: async () =>
   (await loadTextbookStudy()).buildStudyBundleFromBookmarkedLessons(
    selectedBookmarkedLessons,
    edits,
   ),
  enabled:
   shouldLoadBundle && sourceMode === "bookmarked-lessons" && selectedBookmarkedLessons.length > 0,
  staleTime: Number.POSITIVE_INFINITY,
  // Keep the previous deck while a new selection loads instead of flashing empty.
  placeholderData: keepPreviousData,
 });
 const bookmarkedBundle =
  selectedBookmarkedLessons.length > 0 ? bookmarkedBundleQuery.data : EMPTY_BOOKMARKED_BUNDLE;
 const selectedBookmarkedVocabCount = useMemo(
  () => selectedBookmarkedLessons.reduce((sum, lesson) => sum + lesson.vocabCount, 0),
  [selectedBookmarkedLessons],
 );
 const selectedBookmarkedTitle = useMemo(() => {
  if (selectedBookmarkedLessons.length === 0) return EMPTY_BOOKMARKED_BUNDLE.title;
  if (selectedBookmarkedLessons.length === 1) {
   const only = selectedBookmarkedLessons[0];
   return only ? `${only.bookLabel} · ${only.title}` : EMPTY_BOOKMARKED_BUNDLE.title;
  }
  return `Ôn tập ${selectedBookmarkedLessons.length} bài đã đánh dấu`;
 }, [selectedBookmarkedLessons]);
 const allBookmarkedVocabCount =
  bookmarkedSelection === "all" && bookmarkedBundle && !bookmarkedBundleQuery.isPlaceholderData
   ? bookmarkedBundle.vocabItems.length
   : allBookmarkedLessons.reduce((sum, lesson) => sum + lesson.vocabCount, 0);

 const anyLesson = useVocabStudyHubAnyLesson({ enabled: sourceMode === "lessons", edits });
 const anyLessonBundle = anyLesson.bundle;

 const { items: ownItems, entries: ownEntries } = useLearnerWords(sourceMode === "custom-vault");

 const activeBundle = useMemo<StudyBundle>(() => {
  if (sourceMode === "lessons") {
   return anyLessonBundle;
  }

  if (sourceMode === "it-quick") {
   return buildItQuickBundle(itSelection, itCorpus, edits);
  }

  if (sourceMode === "bookmarked-lessons") {
   return bookmarkedBundle ?? EMPTY_BOOKMARKED_BUNDLE;
  }

  return buildCustomVaultBundle(
   ownItems.map((item) => currentLearnerItem(item, ownEntries, edits)),
  );
 }, [
  anyLessonBundle,
  bookmarkedBundle,
  edits,
  itCorpus,
  itSelection,
  ownEntries,
  ownItems,
  sourceMode,
 ]);

 // Why the picked source has no words to show yet; empty once it does.
 const itStatus = itCorpusQuery.data ? "" : t(itCorpusQuery.isError ? "itError" : "itLoading");
 const sourceState =
  sourceMode === "lessons"
   ? anyLesson
   : {
      status: sourceMode === "it-quick" ? itStatus : "",
      canRetry: sourceMode === "it-quick" && itCorpusQuery.isError,
      retry: () => void itCorpusQuery.refetch(),
     };

 return {
  status: sourceState.status,
  canRetry: sourceState.canRetry,
  retry: sourceState.retry,
  ownWordCount: ownItems.length,
  bookmarkedGroups,
  totalBookmarkedLessons,
  allBookmarkedVocabCount,
  selectedBookmarkedLessons,
  selectedBookmarkedVocabCount,
  selectedBookmarkedTitle,
  isBookmarkedBundleLoaded: bookmarkedBundle !== undefined,
  isBookmarkedBundlePending: bookmarkedBundleQuery.isPending,
  sourceMode,
  setUserSelectedSource,
  itCorpus,
  itSelection,
  setItSelection,
  bookmarkedSelection,
  setBookmarkedSelection,
  setBookmarkedLessonsChecked,
  anyLesson,
  activeBundle,
 };
}
