"use client";

import { useMemo, type ReactNode } from "react";

import { useHanziHomeSearchNavigationIntent } from "@/features/hanzihome/search/searchNavigationStore";
import type { HanziHomeLesson, UserLearningState } from "@/features/hanzihome/types";

import { createHanziHomeFeatureStore } from "./hanzihomeFeatureStore";
import { HanziHomeFeatureStoreProvider } from "./hanzihomeFeatureContext";
import { createHanziHomeFeatureActions } from "./actions";
import type { LearningSyncUiState, StudyModule } from "./types";

export function HanziHomeFeatureProvider({
 readOnly,
 lesson,
 learningState,
 learningSync,
 activeModule,
 onSelectModule,
 onUpdateLearningSettings,
 onBookmarkVocab,
 onBookmarkGrammar,
 children,
}: {
 readOnly: boolean;
 lesson: HanziHomeLesson;
 learningState: UserLearningState;
 learningSync?: LearningSyncUiState;
 activeModule: StudyModule;
 onSelectModule: (module: StudyModule) => void;
 onUpdateLearningSettings: (settings: Partial<UserLearningState["settings"]>) => void;
 onBookmarkVocab: (id: string) => void;
 onBookmarkGrammar: (id: string) => void;
 children: ReactNode;
}) {
 const searchIntent = useHanziHomeSearchNavigationIntent();
 const matchingIntent = searchIntent?.lessonId === lesson.id ? searchIntent : null;
 const readOnlyLessonTextSectionId =
  lesson.sourceLesson?.lesson.sections.find((section) => section.type === "text")?.id ??
  "__all_lesson_sections__";
 const store = useMemo(
  () =>
   createHanziHomeFeatureStore({
    vocabSelectedWordId:
     matchingIntent?.module === "vocab" ? (matchingIntent.targetId ?? null) : null,
    grammarSelectedPointId:
     matchingIntent?.module === "grammar" ? (matchingIntent.targetId ?? null) : null,
    lessonTextSelectedSectionId:
     matchingIntent?.module === "lessonText"
      ? (matchingIntent.targetId ?? "__all_lesson_sections__")
      : readOnly
        ? readOnlyLessonTextSectionId
        : "__all_lesson_sections__",
   }),
  [matchingIntent?.module, matchingIntent?.targetId, readOnly, readOnlyLessonTextSectionId],
 );
 const actions = useMemo(() => createHanziHomeFeatureActions(store), [store]);
 const runtime = useMemo(
  () => ({
   readOnly,
   originalLesson: lesson,
   lesson,
   learningState,
   learningSync,
   activeModule,
   selectModule: onSelectModule,
   updateLearningSettings: onUpdateLearningSettings,
   bookmarkVocab: onBookmarkVocab,
   bookmarkGrammar: onBookmarkGrammar,
  }),
  [
   activeModule,
   learningSync,
   learningState,
   lesson,
   onBookmarkGrammar,
   onBookmarkVocab,
   onSelectModule,
   onUpdateLearningSettings,
   readOnly,
  ],
 );
 const value = useMemo(() => ({ store, actions, runtime }), [actions, runtime, store]);

 return <HanziHomeFeatureStoreProvider value={value}>{children}</HanziHomeFeatureStoreProvider>;
}
