"use client";

import type { Dispatch, ReactNode, SetStateAction } from "react";
import dynamic from "next/dynamic";
import { Typography } from "@/components/ui/display/typography";
import { AppLoading } from "@/components/ui/feedback/app-loading";
import type { LessonDisplayMode } from "@/features/hanzihome/components/lesson-overview/types";
import type { TextbookLesson } from "@/features/hanzihome/static-json/textbook-catalog";
import type { ReaderDocumentModel } from "@/features/reader/model/reader-document.types";
import { cn } from "@/lib/utils";
import { BusinessChineseOverviewCard } from "./BusinessChineseOverviewCard";
import {
 BusinessChineseReviewView,
 type BusinessChineseReviewMode,
} from "./BusinessChineseReviewView";
import { BusinessChineseSectionsView } from "./BusinessChineseSectionsView";
import {
 BusinessChineseVocabView,
 type useBusinessChineseVocabSearch,
} from "./BusinessChineseVocabView";
import { TextbookNoteAccessCard } from "./TextbookNoteAccessCard";
import type { useBusinessChineseAnnotationServices } from "./useBusinessChineseAnnotationServices";
import type {
 useBusinessChineseLessonSections,
 useBusinessChinesePracticeMaterials,
} from "./useBusinessChineseLessonContent";
import type { BusinessChinesePipControls } from "./useBusinessChinesePip";
import type { useBusinessChineseSectionReaderServices } from "./useBusinessChineseSectionReaderServices";

const LessonDictationWorkspace = dynamic(
 () =>
  import("@/features/hanzihome/practice/LessonDictationWorkspace").then(
   (module) => module.LessonDictationWorkspace,
  ),
 { loading: () => <AppLoading variant="section" /> },
);

const LessonTranslationWorkspace = dynamic(
 () =>
  import("@/features/hanzihome/practice/LessonTranslationWorkspace").then(
   (module) => module.LessonTranslationWorkspace,
  ),
 { loading: () => <AppLoading variant="section" /> },
);

type AnnotationServices = ReturnType<typeof useBusinessChineseAnnotationServices>;

/** Renders the body of the active workspace tab; state stays with the workspace content. */
export function BusinessChineseWorkspaceViews({
 lesson,
 activeView,
 onActiveViewChange,
 displayMode,
 effectiveDisplayMode,
 readerContent,
 bookKey,
 annotationError,
 annotationsError,
 lessonSections,
 practice,
 vocabSearch,
 sectionReaders,
 textReaderDocument,
 pip,
 reviewMode,
 onReviewModeChange,
 onSelectSection,
 revealedSectionIds,
 onRevealSection,
 showDesktopSectionNavigation,
 showGrammarNavigation,
 focusMode,
 isInteractivePracticeOpen,
 onInteractivePracticeOpenChange,
}: {
 lesson: TextbookLesson;
 activeView: string;
 onActiveViewChange: (value: string) => void;
 displayMode: LessonDisplayMode;
 effectiveDisplayMode: LessonDisplayMode;
 readerContent: ReactNode;
 bookKey: string;
 annotationError: AnnotationServices["annotationError"];
 annotationsError: AnnotationServices["annotationsError"];
 lessonSections: ReturnType<typeof useBusinessChineseLessonSections>;
 practice: ReturnType<typeof useBusinessChinesePracticeMaterials>;
 vocabSearch: ReturnType<typeof useBusinessChineseVocabSearch>;
 sectionReaders: ReturnType<typeof useBusinessChineseSectionReaderServices>;
 textReaderDocument: ReaderDocumentModel;
 pip: BusinessChinesePipControls;
 reviewMode: BusinessChineseReviewMode;
 onReviewModeChange: (mode: BusinessChineseReviewMode) => void;
 onSelectSection: (sectionId: string) => void;
 revealedSectionIds: ReadonlySet<string>;
 onRevealSection: (sectionId: string) => void;
 showDesktopSectionNavigation: boolean;
 showGrammarNavigation: boolean;
 focusMode: boolean;
 isInteractivePracticeOpen: boolean;
 onInteractivePracticeOpenChange: Dispatch<SetStateAction<boolean>>;
}) {
 const { pairedTranslations, contentSections, canonicalVocabularyTableIds, visibleSections } =
  lessonSections;
 const { isPipOpen, isInAppFloatingOpen, pipMode, handleTogglePip } = pip;

 return (
  <div className={cn("grid min-w-0 gap-3 pb-4", focusMode && "mx-auto w-full max-w-5xl")}>
   {annotationError || annotationsError ? (
    <Typography variant="bodySmall" tone="danger" role="alert">
     {annotationError || annotationsError?.message}
    </Typography>
   ) : null}
   {activeView === "overview" ? (
    <BusinessChineseOverviewCard
     lesson={lesson}
     displayMode={displayMode}
     sectionCount={contentSections.length}
    />
   ) : null}

   {activeView === "text" ? (
    <div data-textbook-document className="min-w-0">
     {readerContent}
    </div>
   ) : null}

   {activeView === "notes" ? <TextbookNoteAccessCard lesson={lesson} /> : null}

   {activeView === "translation" ? (
    <LessonTranslationWorkspace segments={practice.translationSegments} displayMode={displayMode} />
   ) : null}

   {activeView === "dictation" ? (
    <LessonDictationWorkspace
     lesson={lesson}
     sources={practice.dictationSources}
     titleVi={lesson.title}
     titleZh={lesson.bookLabel}
     onOpenPip={() => handleTogglePip("dictation")}
     isPipActive={(isPipOpen || isInAppFloatingOpen) && pipMode === "dictation"}
    />
   ) : null}

   {activeView === "review" ? (
    <BusinessChineseReviewView
     lesson={lesson}
     reviewMode={reviewMode}
     onReviewModeChange={onReviewModeChange}
     contextualDrills={practice.contextualDrills}
     pip={pip}
     vocabItems={practice.reviewLesson.vocab}
     grammarItems={practice.textbookGrammarPoints}
     practiceItems={practice.universalTextbookPracticeItems}
    />
   ) : null}

   {activeView === "vocab" ? (
    <BusinessChineseVocabView
     lesson={lesson}
     vocabSearchQuery={vocabSearch.vocabSearchQuery}
     onVocabSearchQueryChange={vocabSearch.setVocabSearchQuery}
     statusFilter={vocabSearch.statusFilter}
     onStatusFilterChange={vocabSearch.setStatusFilter}
     filteredVocab={vocabSearch.filteredVocab}
     reviewVocabulary={practice.reviewLesson.vocab}
     displayMode={effectiveDisplayMode}
     visibleSections={visibleSections}
     translations={pairedTranslations}
     canonicalVocabularyTableIds={canonicalVocabularyTableIds}
     pip={pip}
     onActiveViewChange={onActiveViewChange}
    />
   ) : null}

   {activeView !== "text" &&
   activeView !== "notes" &&
   activeView !== "translation" &&
   activeView !== "dictation" &&
   activeView !== "review" &&
   activeView !== "vocab" ? (
    <BusinessChineseSectionsView
     lesson={lesson}
     activeView={activeView}
     onActiveViewChange={onActiveViewChange}
     displayMode={displayMode}
     visibleSections={visibleSections}
     onSelectSection={onSelectSection}
     revealedSectionIds={revealedSectionIds}
     onRevealSection={onRevealSection}
     showDesktopSectionNavigation={showDesktopSectionNavigation}
     showGrammarNavigation={showGrammarNavigation}
     translations={pairedTranslations}
     canonicalVocabularyTableIds={canonicalVocabularyTableIds}
     bookKey={bookKey}
     sectionDocuments={sectionReaders.sectionDocuments}
     textReaderDocument={textReaderDocument}
     firstSectionServices={sectionReaders.firstSectionServices}
     otherSectionServices={sectionReaders.otherSectionServices}
     translationSegments={practice.translationSegments}
     dictationEntryCount={practice.dictationEntryCount}
     practiceItems={practice.universalTextbookPracticeItems}
     isInteractivePracticeOpen={isInteractivePracticeOpen}
     onInteractivePracticeOpenChange={onInteractivePracticeOpenChange}
     pip={pip}
    />
   ) : null}
  </div>
 );
}
