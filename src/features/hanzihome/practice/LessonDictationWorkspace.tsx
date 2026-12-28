"use client";

import { useEffect, useMemo, useState } from "react";
import { useTranslations } from "next-intl";

import { useUnsavedDraftGuard } from "@/components/layout/navigation/UnsavedDraftNavigationGuard";
import { useClientSession } from "@/components/providers/QueryProvider";
import { Typography } from "@/components/ui/display/typography";
import { Card } from "@/components/ui/layout/card";
import type { HanyuLesson } from "@/features/hanzihome/schemas/hanyu-lesson.types";
import { useSharedMandarinTts } from "@/features/speech/MandarinTtsProvider";

import { DictationPracticeSurface } from "./lesson-dictation/DictationPracticeSurface";
import { LessonDictationHeader } from "./lesson-dictation/LessonDictationHeader";
import { useDictationAnswers, type DictationAnswers } from "./saved-answers/useDictationAnswers";
import { dictationSourcesFromLesson, type DictationSource } from "./translation-practice";

type LessonDictationWorkspaceProps = {
 sourceLesson?: HanyuLesson;
 sources?: DictationSource[];
 titleVi?: string;
 titleZh?: string;
 onOpenPip?: () => void;
 isPipActive?: boolean;
 onSelectedSourceChange?: (sourceId: string) => void;
 /** The learner's earlier answers in this lesson, to open them again. */
 savedAnswers?: DictationAnswers;
};

/** The dictation practice of a textbook lesson, which opens with the learner's earlier answers. */
export function SavedLessonDictationWorkspace({
 lessonId,
 ...props
}: Omit<LessonDictationWorkspaceProps, "savedAnswers"> & { lessonId: string }) {
 const savedAnswers = useDictationAnswers(lessonId);
 return <LessonDictationWorkspace {...props} savedAnswers={savedAnswers} />;
}

/** Lesson dictation: pick a section of the lesson, then practise it. */
export function LessonDictationWorkspace({
 sourceLesson,
 sources: explicitSources,
 titleVi,
 titleZh,
 onOpenPip,
 isPipActive = false,
 onSelectedSourceChange,
 savedAnswers,
}: LessonDictationWorkspaceProps) {
 const t = useTranslations("Dictation.lesson");
 const tts = useSharedMandarinTts();
 const requestNavigation = useUnsavedDraftGuard(false);
 const sources = useMemo(
  () => explicitSources ?? dictationSourcesFromLesson(sourceLesson),
  [explicitSources, sourceLesson],
 );
 const [selectedSourceId, setSelectedSourceId] = useState("");
 const { userId } = useClientSession();
 const lessonId = sourceLesson?.lesson.id || titleZh || titleVi;
 const sourceKey = userId && lessonId ? `dictation:source:v1:${userId}:${lessonId}` : "";
 useEffect(() => {
  if (!sourceKey) return;
  const frame = window.requestAnimationFrame(() => {
   try {
    setSelectedSourceId(window.localStorage.getItem(sourceKey) ?? "");
   } catch {
    // Retain the default source.
   }
  });
  return () => window.cancelAnimationFrame(frame);
 }, [sourceKey]);
 const selectedSource = sources.find((source) => source.id === selectedSourceId) ?? sources[0];
 const activeSourceId = selectedSource?.id;

 useEffect(() => {
  if (activeSourceId) onSelectedSourceChange?.(activeSourceId);
 }, [activeSourceId, onSelectedSourceChange]);

 if (!selectedSource || selectedSource.entries.length === 0) {
  return (
   <Card variant="section" padding="lg">
    <Typography variant="bodySmall" tone="muted">
     {t("empty")}
    </Typography>
   </Card>
  );
 }

 const lessonTitle = [
  titleZh || sourceLesson?.lesson.title.zh,
  titleVi || sourceLesson?.lesson.title.vi,
 ]
  .filter(Boolean)
  .join(" · ");

 return (
  <div className="flex min-w-0 flex-col gap-3">
   <LessonDictationHeader
    sources={sources}
    selectedSource={selectedSource}
    lessonTitle={lessonTitle}
    hasRecording={
     selectedSource.entries.some((entry) => entry.audio !== undefined) ||
     selectedSource.passageAudio !== undefined
    }
    isPipActive={isPipActive}
    onSelectSource={(sourceId) =>
     requestNavigation(() => {
      tts.stop();
      setSelectedSourceId(sourceId);
      try {
       if (sourceKey) window.localStorage.setItem(sourceKey, sourceId);
      } catch {
       // Source selection still works without storage.
      }
     })
    }
    {...(onOpenPip ? { onOpenPip } : {})}
   />
   <DictationPracticeSurface
    key={selectedSource.id}
    entries={selectedSource.entries}
    passageAudio={selectedSource.passageAudio}
    passageId={`${selectedSource.id}:passage`}
    referenceTitle={selectedSource.label}
    savedAnswers={savedAnswers}
   />
  </div>
 );
}
