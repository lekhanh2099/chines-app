"use client";

import { useLearnedReadings } from "@/features/hanzihome/pronunciation/LearnedReadingsProvider";
import { useMemo } from "react";
import { adaptAllLessonExercises } from "@/features/hanzihome/components/practice/universal-exercise-adapter";
import { adaptTextbookGrammarToPip } from "@/features/hanzihome/components/review/pip-grammar-adapter";
import { dictationSourcesToPipItems } from "@/features/hanzihome/components/review/vocab-hub-custom";
import { extractTextbookDictationSections } from "@/features/hanzihome/practice/textbook-dictation-texts";
import {
 dictationSourcesFromTextbook,
 translationSegmentsFromTextbook,
} from "@/features/hanzihome/practice/translation-practice";
import {
 isListeningSkillBookKey,
 type TextbookLesson,
} from "@/features/hanzihome/static-json/textbook-catalog";
import {
 generateContextualVocabDrills,
 textbookLessonToReviewLesson,
 businessChineseContentSections,
 businessChineseSourceSections,
 businessChineseVisibleSections,
 businessChineseVocabularyTableIds,
 pairedTextbookTranslations,
} from "./business-chinese-study-utils";

/** Derives the lesson's renderable sections, paired translations and canonical vocab tables. */
export function useBusinessChineseLessonSections(lesson: TextbookLesson, activeView: string) {
 const pairedTranslations = useMemo(
  () => pairedTextbookTranslations(lesson.sections),
  [lesson.sections],
 );
 const sourceSections = useMemo(
  () => businessChineseSourceSections(lesson.sections),
  [lesson.sections],
 );
 const contentSections = useMemo(
  () => businessChineseContentSections(sourceSections),
  [sourceSections],
 );
 const canonicalVocabularyTableIds = useMemo(
  () => businessChineseVocabularyTableIds(contentSections),
  [contentSections],
 );
 const visibleSections = useMemo(
  () => businessChineseVisibleSections(contentSections, activeView, lesson.bookKey),
  [activeView, contentSections, lesson.bookKey],
 );
 return { pairedTranslations, contentSections, canonicalVocabularyTableIds, visibleSections };
}

/**
 * Derives the lesson's review/practice material lazily for the active tab/PiP
 * so initial lesson open does not run pronunciation analysis for inactive tabs.
 */
export function useBusinessChinesePracticeMaterials({
 lesson,
 activeView,
 isPipActive,
}: {
 lesson: TextbookLesson;
 activeView: string;
 isPipActive: boolean;
}) {
 const isDictationOnlyReview = isListeningSkillBookKey(lesson.bookKey);
 const isReviewView = activeView === "review";
 const needsReviewVocab = activeView === "vocab" || isReviewView || isPipActive;
 const needsTranslation = !isDictationOnlyReview && (isReviewView || activeView === "practice");
 const needsDictationSources = isReviewView;
 const needsSentenceDictationPip = isReviewView || isPipActive;
 const needsDictationCount = activeView === "practice" || isReviewView;
 const needsPracticeItems = activeView === "practice" || isReviewView || isPipActive;
 const needsGrammarPoints = activeView === "grammar" || isReviewView || isPipActive;

 const reviewLesson = useMemo(
  () => (needsReviewVocab ? textbookLessonToReviewLesson(lesson) : { vocab: [] }),
  [lesson, needsReviewVocab],
 );
 const contextualDrills = useMemo(
  () => (isReviewView ? generateContextualVocabDrills(lesson) : []),
  [isReviewView, lesson],
 );
 const learnedReadings = useLearnedReadings();
 const translationSegments = useMemo(
  () => (needsTranslation ? translationSegmentsFromTextbook(lesson, learnedReadings) : []),
  [learnedReadings, lesson, needsTranslation],
 );
 const dictationSources = useMemo(
  () => (needsDictationSources ? dictationSourcesFromTextbook(lesson, learnedReadings) : []),
  [learnedReadings, lesson, needsDictationSources],
 );
 const sentenceDictationItems = useMemo(
  () =>
   needsSentenceDictationPip
    ? dictationSourcesToPipItems(
       dictationSources.length > 0 ? dictationSources : extractTextbookDictationSections(lesson),
      )
    : [],
  [dictationSources, lesson, needsSentenceDictationPip],
 );
 const dictationEntryCount = useMemo(() => {
  if (!needsDictationCount) return 0;
  return extractTextbookDictationSections(lesson).reduce(
   (sum, section) => sum + section.entries.length,
   0,
  );
 }, [lesson, needsDictationCount]);
 const universalTextbookPracticeItems = useMemo(
  () => (needsPracticeItems ? adaptAllLessonExercises(lesson) : []),
  [lesson, needsPracticeItems],
 );
 const textbookGrammarPoints = useMemo(
  () => (needsGrammarPoints ? adaptTextbookGrammarToPip(lesson.sections) : []),
  [lesson.sections, needsGrammarPoints],
 );
 return {
  reviewLesson,
  contextualDrills,
  translationSegments,
  dictationSources,
  sentenceDictationItems,
  dictationEntryCount,
  universalTextbookPracticeItems,
  textbookGrammarPoints,
 };
}
