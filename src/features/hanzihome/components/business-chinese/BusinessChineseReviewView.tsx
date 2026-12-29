"use client";

import dynamic from "next/dynamic";
import { AppLoading } from "@/components/ui/feedback/app-loading";
import type { LessonDisplayMode } from "@/features/hanzihome/components/lesson-overview/types";
import {
 LessonReviewHub,
 type LessonReviewMode,
} from "@/features/hanzihome/components/review/LessonReviewHub";
import { CONTEXTUAL_PIP_PRACTICE_SCOPE } from "@/features/hanzihome/components/review/pip-exercise-utils";
import type { UniversalAmbientPipProps } from "@/features/hanzihome/components/review/UniversalAmbientPip";
import type {
 DictationSource,
 TranslationSegment,
} from "@/features/hanzihome/practice/translation-practice";
import type { TextbookLesson } from "@/features/hanzihome/static-json/textbook-catalog";
import { BusinessChineseContextualDrills } from "./BusinessChineseContextualDrills";
import type { ContextualVocabDrillItem } from "./business-chinese-study-utils";
import type { BusinessChinesePipControls } from "./useBusinessChinesePip";

const SavedLessonDictationWorkspace = dynamic(
 () =>
  import("@/features/hanzihome/practice/LessonDictationWorkspace").then(
   (module) => module.SavedLessonDictationWorkspace,
  ),
 { loading: () => <AppLoading variant="section" /> },
);

const SavedLessonTranslationWorkspace = dynamic(
 () =>
  import("@/features/hanzihome/practice/LessonTranslationWorkspace").then(
   (module) => module.SavedLessonTranslationWorkspace,
  ),
 { loading: () => <AppLoading variant="section" /> },
);

export type BusinessChineseReviewMode = LessonReviewMode;

/** The lesson "review" tab: unified flashcards, word dictation, contextual drills, translation and dictation. */
export function BusinessChineseReviewView({
 lesson,
 displayMode,
 reviewMode,
 onReviewModeChange,
 contextualDrills,
 translationSegments,
 dictationSources,
 dictationEntryCount,
 pip,
 vocabItems,
 sentenceDictationItems,
 grammarItems,
 practiceItems,
}: {
 lesson: TextbookLesson;
 displayMode: LessonDisplayMode;
 reviewMode: BusinessChineseReviewMode;
 onReviewModeChange: (mode: BusinessChineseReviewMode) => void;
 contextualDrills: readonly ContextualVocabDrillItem[];
 translationSegments: readonly TranslationSegment[];
 dictationSources: DictationSource[];
 dictationEntryCount: number;
 pip: BusinessChinesePipControls;
 vocabItems: UniversalAmbientPipProps["vocabItems"];
 sentenceDictationItems: UniversalAmbientPipProps["sentenceDictationItems"];
 grammarItems: UniversalAmbientPipProps["grammarItems"];
 practiceItems: UniversalAmbientPipProps["practiceItems"];
}) {
 const {
  isPipOpen,
  closePip,
  isInAppFloatingOpen,
  setIsInAppFloatingOpen,
  pipMode,
  handleTogglePip,
 } = pip;
 const isAnyPipOpen = isPipOpen || isInAppFloatingOpen;
 const hasSentenceDictation = (sentenceDictationItems?.length ?? 0) > 0;

 return (
  <LessonReviewHub
   lessonTitle={lesson.title}
   mode={reviewMode}
   onModeChange={onReviewModeChange}
   vocabItems={vocabItems}
   sentenceDictationItems={sentenceDictationItems}
   grammarItems={grammarItems}
   practiceItems={practiceItems}
   translationCount={translationSegments.length}
   dictationCount={dictationEntryCount}
   drillsContent={
    contextualDrills.length > 0 ? (
     <BusinessChineseContextualDrills drills={contextualDrills} />
    ) : undefined
   }
   translationContent={
    translationSegments.length > 0 ? (
     <SavedLessonTranslationWorkspace segments={translationSegments} displayMode={displayMode} />
    ) : undefined
   }
   dictationContent={
    dictationSources.length > 0 ? (
     <SavedLessonDictationWorkspace
      lessonId={lesson.id}
      sources={dictationSources}
      titleVi={lesson.title}
      titleZh={lesson.bookLabel}
      onOpenPip={() => handleTogglePip(hasSentenceDictation ? "sentence-dictation" : "dictation")}
      isPipActive={isAnyPipOpen && (pipMode === "sentence-dictation" || pipMode === "dictation")}
      onSelectedSourceChange={pip.setDictationSectionId}
     />
    ) : undefined
   }
   pip={{
    isOpen: isAnyPipOpen,
    onToggle: (mode) =>
     void handleTogglePip(
      mode,
      mode === "practice" && reviewMode === "drills" ? CONTEXTUAL_PIP_PRACTICE_SCOPE : undefined,
     ),
    onClose: () => {
     if (isPipOpen) closePip();
     if (isInAppFloatingOpen) setIsInAppFloatingOpen(false);
    },
   }}
  />
 );
}
