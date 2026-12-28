"use client";

import { useEffect, useMemo } from "react";
import { AppLoading } from "@/components/ui/feedback/app-loading";
import { useWordEdits } from "@/features/hanzihome/hooks/useLearningState";
import { buildBusinessChineseReaderDocument } from "@/features/hanzihome/reader-adapters/business-chinese.adapter";
import { ReaderPronunciationSessionProvider } from "@/features/hanzihome/reader-adapters/reader-pronunciation-session";
import {
 isListeningSkillBookKey,
 type TextbookBookSummary,
 type TextbookLesson,
} from "@/features/hanzihome/static-json/textbook-catalog";
import { editTextbookLesson } from "@/features/hanzihome/vocabulary-index/learner-words";
import { VocabularyWordSheetProvider } from "@/features/hanzihome/vocabulary-index/VocabularyWordSheet";
import type { ReaderServices } from "@/features/reader/runtime/reader-services";
import { MandarinTtsProvider } from "@/features/speech/MandarinTtsProvider";
import { BusinessChineseReader } from "./BusinessChineseReader";
import {
 businessChineseReaderVocabulary,
 collectTextbookLessonVocabulary,
} from "./business-chinese-study-utils";
import {
 clearPendingTextbookLesson,
 usePendingTextbookLessonId,
} from "./pending-textbook-lesson-store";
import { BusinessChineseStudyWorkspaceContent } from "./BusinessChineseStudyWorkspaceContent";
import {
 useBusinessChineseLessonResume,
 useBusinessChineseLessonView,
 useBusinessChineseWideToolbar,
} from "./useBusinessChineseLessonView";
import { useReadingFocusWorkspace } from "./useReadingFocusWorkspace";

export function BusinessChineseStudyWorkspace({
 books: initialBooks,
 lesson: initialLesson,
 tab = "",
}: {
 books: TextbookBookSummary[];
 lesson: TextbookLesson;
 /** The tab that the server already opened in this page. */
 tab?: string;
}) {
 const edits = useWordEdits();
 const editedLesson = useMemo(
  () => editTextbookLesson(initialLesson, edits),
  [edits, initialLesson],
 );
 const lessonView = useBusinessChineseLessonView({
  books: initialBooks,
  lesson: editedLesson,
  tab,
 });
 // The learner picked another lesson: show the loading state at once; this
 // workspace is replaced when that lesson's page arrives.
 const pendingLessonId = usePendingTextbookLessonId();
 const isLeavingLesson = pendingLessonId !== "" && pendingLessonId !== initialLesson.id;
 useEffect(() => {
  if (pendingLessonId === initialLesson.id) clearPendingTextbookLesson();
 }, [initialLesson.id, pendingLessonId]);
 useEffect(() => clearPendingTextbookLesson, []);
 const {
  lesson,
  books,
  bookKey,
  shouldRestoreLesson,
  displayMode,
  tabs,
  activeView,
  initialReviewMode,
  setActiveView,
  urlTab,
 } = lessonView;
 const hasWideToolbar = useBusinessChineseWideToolbar();
 const placeToolbarInLayout = activeView === "text" && !isListeningSkillBookKey(lesson.bookKey);
 const readerDocument = useMemo(
  () => buildBusinessChineseReaderDocument(lesson, activeView),
  [activeView, lesson],
 );
 const lessonWords = useMemo(() => collectTextbookLessonVocabulary(lesson), [lesson]);
 const vocabulary = useMemo(() => businessChineseReaderVocabulary(lessonWords), [lessonWords]);
 const sheetWords = useMemo(() => lessonWords.map((word) => word.hanzi), [lessonWords]);
 const audioSectionIds = useMemo(
  () =>
   new Set(
    lesson.sections.filter((section) => Boolean(section.audio)).map((section) => section.id),
   ),
  [lesson.sections],
 );
 const allTextSectionsHaveAudio = useMemo(() => {
  if (activeView !== "text") return false;
  const textSections = lesson.sections.filter((section) => section.category === "text");
  return textSections.length > 0 && textSections.every((section) => Boolean(section.audio));
 }, [activeView, lesson.sections]);
 useBusinessChineseLessonResume(lessonView);
 useReadingFocusWorkspace();

 const workspaceReaderServices = useMemo<ReaderServices>(
  () => ({
   placeToolbarInLayout,
   compactContent: true,
   vocabulary,
   speechDisabledSectionIds: audioSectionIds,
   toolbar: {
    hidePinyinToggle: true,
    hideTranslationToggle: true,
    // Sections are reached from the tab hover menus instead of segment stepping.
    hideSegmentNavigation: true,
   },
   renderReader: ({ content, toolbar }) => (
    <BusinessChineseStudyWorkspaceContent
     books={books}
     lesson={lesson}
     activeView={activeView}
     urlTab={urlTab}
     initialReviewMode={initialReviewMode}
     onActiveViewChange={setActiveView}
     tabs={tabs}
     readerContent={content}
     readerToolbar={toolbar}
     hasWideToolbar={hasWideToolbar}
     bookKey={bookKey}
     displayMode={displayMode}
    />
   ),
  }),
  [
   placeToolbarInLayout,
   books,
   lesson,
   activeView,
   urlTab,
   initialReviewMode,
   setActiveView,
   tabs,
   hasWideToolbar,
   bookKey,
   displayMode,
   vocabulary,
   audioSectionIds,
  ],
 );

 if (shouldRestoreLesson || isLeavingLesson) return <AppLoading variant="page" />;

 return (
  <MandarinTtsProvider>
   <VocabularyWordSheetProvider words={sheetWords}>
    <ReaderPronunciationSessionProvider key={lesson.id}>
     <BusinessChineseReader
      key={readerDocument.id}
      document={readerDocument}
      bookKey={bookKey}
      services={workspaceReaderServices}
      disableSpeech={allTextSectionsHaveAudio}
     />
    </ReaderPronunciationSessionProvider>
   </VocabularyWordSheetProvider>
  </MandarinTtsProvider>
 );
}
