"use client";

import { useMemo } from "react";
import dynamic from "next/dynamic";
import { AppLoading } from "@/components/ui/feedback/app-loading";
import { useHanziHomeRuntime } from "@/features/hanzihome/context/runtime";
import { useHanziHomeLessonVocabulary } from "@/features/hanzihome/hooks/useHanziHomeLessonResources";
import {
 dictationSourcesFromLesson,
 translationSegmentsFromLesson,
} from "@/features/hanzihome/practice/translation-practice";
import { LessonReviewHub } from "./LessonReviewHub";
import { LessonVocabReviewPanel } from "./LessonVocabReviewPanel";
import { dictationSourcesToPipItems } from "./vocab-hub-custom";

const LessonDictationWorkspace = dynamic(
 () =>
  import("@/features/hanzihome/practice/LessonDictationWorkspace").then(
   (module) => module.LessonDictationWorkspace,
  ),
 { loading: () => <AppLoading variant="section" /> },
);

const TranslationPracticeWorkspace = dynamic(
 () =>
  import("@/features/hanzihome/practice/TranslationPracticeWorkspace").then(
   (module) => module.TranslationPracticeWorkspace,
  ),
 { loading: () => <AppLoading variant="section" /> },
);

export function ReviewWorkspace() {
 const runtime = useHanziHomeRuntime();
 const vocabularyQuery = useHanziHomeLessonVocabulary(runtime.lesson.id);
 const vocabItems = vocabularyQuery.data?.items ?? [];
 const translationSegments = useMemo(
  () => translationSegmentsFromLesson(runtime.lesson.sourceLesson),
  [runtime.lesson.sourceLesson],
 );
 const dictationSources = useMemo(
  () => dictationSourcesFromLesson(runtime.lesson.sourceLesson),
  [runtime.lesson.sourceLesson],
 );
 const sentenceDictationItems = useMemo(
  () => dictationSourcesToPipItems(dictationSources),
  [dictationSources],
 );
 const dictationEntryCount = useMemo(
  () => dictationSources.reduce((sum, source) => sum + source.entries.length, 0),
  [dictationSources],
 );

 return (
  <LessonReviewHub
   lessonTitle={runtime.lesson.title}
   vocabItems={vocabItems}
   sentenceDictationItems={sentenceDictationItems}
   translationCount={translationSegments.length}
   dictationCount={dictationEntryCount}
   flashcardContent={<LessonVocabReviewPanel />}
   translationContent={
    translationSegments.length > 0 ? <TranslationPracticeWorkspace /> : undefined
   }
   dictationContent={
    dictationSources.length > 0 ? (
     <LessonDictationWorkspace
      sourceLesson={runtime.lesson.sourceLesson}
      titleVi={runtime.lesson.title}
     />
    ) : undefined
   }
  />
 );
}
