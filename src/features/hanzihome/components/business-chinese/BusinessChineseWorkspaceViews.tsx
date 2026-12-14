"use client";

import type { Dispatch, ReactNode, SetStateAction } from "react";
import { Typography } from "@/components/ui/display/typography";
import type { LessonDisplayMode } from "@/features/hanzihome/components/lesson-overview/types";
import {
 isListeningSkillBookKey,
 type TextbookLesson,
} from "@/features/hanzihome/static-json/textbook-catalog";
import type { ReaderDocumentModel } from "@/features/reader/model/reader-document.types";
import { cn } from "@/lib/utils";
import { BusinessChineseOverviewCard } from "./BusinessChineseOverviewCard";
import {
 BusinessChineseReviewView,
 type BusinessChineseReviewMode,
} from "./BusinessChineseReviewView";
import { BusinessChineseSectionsView } from "./BusinessChineseSectionsView";
import {
 BusinessChineseTextListeningBar,
 hasTextRecording,
} from "./BusinessChineseTextListeningBar";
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

type AnnotationServices = ReturnType<typeof useBusinessChineseAnnotationServices>;

/** Renders the body of the active workspace tab; state stays with the workspace content. */
export function BusinessChineseWorkspaceViews({
 lesson,
 activeView,
 onActiveViewChange,
 displayMode,
 effectiveDisplayMode,
 readerContent,
 readerToolbar,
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
 /** The reader's read-aloud controls, shown in the listening bar of a recorded text tab. */
 readerToolbar: ReactNode;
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
 const isStandaloneTextReaderView =
  activeView === "text" && !isListeningSkillBookKey(lesson.bookKey);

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

   {isStandaloneTextReaderView ? (
    <div data-textbook-document className="grid w-full min-w-0 gap-3 pt-3">
     {hasTextRecording(lesson) ? (
      <BusinessChineseTextListeningBar lesson={lesson} readAloudControls={readerToolbar} />
     ) : null}
     {readerContent}
    </div>
   ) : null}

   {activeView === "notes" ? <TextbookNoteAccessCard lesson={lesson} /> : null}

   {activeView === "review" ? (
    <BusinessChineseReviewView
     lesson={lesson}
     displayMode={displayMode}
     reviewMode={reviewMode}
     onReviewModeChange={onReviewModeChange}
     contextualDrills={practice.contextualDrills}
     translationSegments={practice.translationSegments}
     dictationSources={practice.dictationSources}
     dictationEntryCount={practice.dictationEntryCount}
     pip={pip}
     vocabItems={practice.reviewLesson.vocab}
     sentenceDictationItems={practice.sentenceDictationItems}
     grammarItems={practice.textbookGrammarPoints}
     practiceItems={practice.universalTextbookPracticeItems}
    />
   ) : null}

   {activeView === "vocab" ? (
    <BusinessChineseVocabView
     lesson={lesson}
     vocabSearchQuery={vocabSearch.vocabSearchQuery}
     onVocabSearchQueryChange={vocabSearch.setVocabSearchQuery}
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

   {!isStandaloneTextReaderView &&
   activeView !== "notes" &&
   activeView !== "review" &&
   activeView !== "vocab" ? (
    <BusinessChineseSectionsView
     lesson={lesson}
     activeView={activeView}
     onActiveViewChange={onActiveViewChange}
     onOpenReviewMode={(nextMode) => {
      onReviewModeChange(nextMode);
      onActiveViewChange("review");
     }}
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
