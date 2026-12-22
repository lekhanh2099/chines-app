"use client";

import {
 startTransition,
 useCallback,
 useEffect,
 useMemo,
 useOptimistic,
 useRef,
 useState,
} from "react";
import { useLocale, useTranslations } from "next-intl";
import { type SegmentedControlItem } from "@/components/ui/forms/segmented-control";
import type { LessonDisplayMode } from "@/features/hanzihome/components/lesson-overview/types";
import { useLearningState } from "@/features/hanzihome/hooks/useLearningState";
import { extractTextbookDictationSections } from "@/features/hanzihome/practice/textbook-dictation-texts";
import {
 buildTextbookHref,
 buildTextbookPath,
} from "@/features/hanzihome/reader-adapters/business-chinese.adapter";
import {
 isListeningSkillBookKey,
 type TextbookBookSummary,
 type TextbookLesson,
} from "@/features/hanzihome/static-json/textbook-catalog";
import {
 defaultTextbookDisplaySettings,
 markBookStudied,
 mostRecentStudiedBookKey,
} from "@/features/hanzihome/utils/learning-state";
import type { LessonReviewMode } from "@/features/hanzihome/components/review/LessonReviewHub";
import { parseReaderSourceTarget } from "@/features/reading/model/reading-source-target";
import { useAddressQuery } from "@/hooks/useAddressQuery";
import { getPathname, usePathname, useRouter as useLocalizedRouter } from "@/i18n/navigation";
import {
 businessChineseContentSections,
 businessChineseTabAvailable,
} from "./business-chinese-study-utils";

/** Resolves the study state of the open lesson, and owns the tab in the address. */
export function useBusinessChineseLessonView({
 books: initialBooks,
 lesson: initialLesson,
 tab: builtTab,
}: {
 books: TextbookBookSummary[];
 lesson: TextbookLesson;
 tab: string;
}) {
 const t = useTranslations("BusinessChinese");
 const locale = useLocale();
 const query = useAddressQuery(builtTab ? `tab=${builtTab}` : "");
 const searchParams = new URLSearchParams(query);
 const urlTab = searchParams.get("tab") ?? "";
 const sourceTarget = parseReaderSourceTarget(searchParams);
 const router = useLocalizedRouter();
 const learning = useLearningState();
 const learningState = learning.state;
 const { toggleBookmark } = learning;

 // The server route passes the selected lesson to render.
 const lesson = initialLesson;
 const books = initialBooks;

 // The address of the book itself opens the lesson that was studied last.
 const isBookAddress = usePathname() === buildTextbookPath(lesson.bookKey);

 const book = books.find((item) => item.key === lesson.bookKey);
 const bookKey = `static:${book?.id ?? lesson.bookKey}`;
 const resume = learningState.settings.bookResume?.[bookKey];
 const resumeLesson = book?.lessons.find((item) => item.id === resume?.lessonId);
 const shouldRestoreLesson =
  isBookAddress && !learning.isLoading && Boolean(resumeLesson && resumeLesson.id !== lesson.id);
 const globalPinyin = learningState.settings.lessonTextDisplayMode?.showPinyin;
 const bookDisplay = learningState.settings.bookDisplayModes?.[bookKey];
 const displayMode: LessonDisplayMode = useMemo(
  () => ({
   ...defaultTextbookDisplaySettings,
   ...(bookDisplay ?? {}),
   ...(bookDisplay?.showPinyin === undefined && globalPinyin !== undefined
    ? { showPinyin: globalPinyin }
    : {}),
  }),
  [bookDisplay, globalPinyin],
 );
 const isLessonBookmarked = (learningState.bookmarks.lessons ?? []).includes(lesson.id);
 const lastBookmarkClickRef = useRef(0);
 const handleToggleCurrentLessonBookmark = useCallback(() => {
  const now = Date.now();
  if (now - lastBookmarkClickRef.current < 400) return;
  lastBookmarkClickRef.current = now;
  toggleBookmark("lessons", lesson.id);
 }, [lesson.id, toggleBookmark]);

 const contentSections = useMemo(
  () => businessChineseContentSections(lesson.sections),
  [lesson.sections],
 );

 const dictationSourceCount = useMemo(
  () => extractTextbookDictationSections(lesson).length,
  [lesson],
 );

 const tabs = useMemo<SegmentedControlItem<string>[]>(
  () =>
   [
    { key: "all", label: t("tabs.all") },
    { key: "overview", label: t("tabs.overview") },
    { key: "core", label: t("tabs.core") },
    { key: "text", label: t("tabs.text") },
    { key: "notes", label: t("tabs.notes") },
    { key: "vocab", label: t("tabs.vocab") },
    { key: "review", label: t("tabs.review") },
    { key: "grammar", label: t("tabs.grammar") },
    { key: "practice", label: t("tabs.practice") },
   ].filter((tab) =>
    businessChineseTabAvailable(
     tab.key,
     contentSections,
     dictationSourceCount,
     lesson.vocab.length,
     lesson.bookKey,
    ),
   ),
  [contentSections, dictationSourceCount, lesson.bookKey, lesson.vocab.length, t],
 );

 const [rawActiveTabParam, showTab] = useOptimistic(urlTab);
 const initialReviewMode: LessonReviewMode =
  rawActiveTabParam === "translation" && !isListeningSkillBookKey(lesson.bookKey)
   ? "translation"
   : rawActiveTabParam === "dictation" || isListeningSkillBookKey(lesson.bookKey)
     ? "dictation"
     : "flashcard";
 const activeTabParam =
  rawActiveTabParam === "translation" || rawActiveTabParam === "dictation"
   ? "review"
   : rawActiveTabParam;
 const requestedView =
  activeTabParam ||
  (sourceTarget?.documentId === `${lesson.id}:text`
   ? "text"
   : isBookAddress && resume?.lessonId === lesson.id
     ? resume.module === "translation" || resume.module === "dictation"
      ? "review"
      : resume.module
     : "all");
 const activeView = tabs.find((item) => item.key === requestedView)?.key ?? "all";
 const setActiveView = useCallback(
  (value: string) => {
   const params = new URLSearchParams(query);
   params.set("tab", value);
   const pathname = getPathname({ href: buildTextbookHref(lesson.bookKey, lesson.number), locale });
   startTransition(() => {
    showTab(value);
    // The open lesson already holds every tab, so only the address changes. A router push would
    // load the whole lesson from the server again.
    window.history.pushState(null, "", `${pathname}?${params}`);
   });
  },
  [lesson.bookKey, lesson.number, locale, query, showTab],
 );

 return {
  urlTab,
  router,
  learning,
  lesson,
  books,
  bookKey,
  resume,
  resumeLesson,
  shouldRestoreLesson,
  displayMode,
  isLessonBookmarked,
  handleToggleCurrentLessonBookmark,
  tabs,
  activeView,
  initialReviewMode,
  setActiveView,
 };
}

type BusinessChineseLessonView = ReturnType<typeof useBusinessChineseLessonView>;

/** Tracks whether the viewport is wide enough (80rem) for the in-layout toolbar. */
export function useBusinessChineseWideToolbar() {
 const [hasWideToolbar, setHasWideToolbar] = useState(false);
 useEffect(() => {
  const query = window.matchMedia("(min-width: 80rem)");
  const updateToolbar = () => setHasWideToolbar(query.matches);
  updateToolbar();
  query.addEventListener("change", updateToolbar);
  return () => query.removeEventListener("change", updateToolbar);
 }, []);
 return hasWideToolbar;
}

/** Restores the saved lesson for a book, otherwise persists the current lesson/tab and book. */
export function useBusinessChineseLessonResume({
 learning,
 shouldRestoreLesson,
 resumeLesson,
 resume,
 router,
 lesson,
 activeView,
 bookKey,
 urlTab,
}: BusinessChineseLessonView) {
 useEffect(() => {
  if (learning.isLoading) return;
  if (shouldRestoreLesson && resumeLesson) {
   router.replace(buildTextbookHref(lesson.bookKey, resumeLesson.number, urlTab || resume?.module));
   return;
  }
  // After hydration/restore, persist this book's lesson/tab and record it as the
  // most recently studied book. Revisiting a book's saved lesson/tab still makes it
  // the most recent; once both hold, the effect writes nothing.
  if (
   resume?.lessonId !== lesson.id ||
   resume.module !== activeView ||
   mostRecentStudiedBookKey(learning.state.settings) !== bookKey
  ) {
   learning.updateSettings({
    bookResume: { [bookKey]: { lessonId: lesson.id, module: activeView } },
    ...markBookStudied(learning.state.settings, bookKey),
   });
  }
 }, [
  learning,
  shouldRestoreLesson,
  resumeLesson,
  resume,
  router,
  lesson,
  activeView,
  bookKey,
  urlTab,
 ]);
}
