"use client";

import { useMemo, useState } from "react";
import { useTranslations } from "next-intl";

import { useUnsavedDraftGuard } from "@/components/layout/navigation/UnsavedDraftNavigationGuard";
import { Typography } from "@/components/ui/display/typography";
import { Card } from "@/components/ui/layout/card";
import type { HanyuLesson } from "@/features/hanzihome/schemas/hanyu-lesson.types";
import { useSharedMandarinTts } from "@/features/speech/MandarinTtsProvider";

import { DictationPracticeSurface } from "./lesson-dictation/DictationPracticeSurface";
import { LessonDictationHeader } from "./lesson-dictation/LessonDictationHeader";
import { dictationSourcesFromLesson, type DictationSource } from "./translation-practice";

type LessonDictationWorkspaceProps = {
 sourceLesson?: HanyuLesson;
 sources?: DictationSource[];
 titleVi?: string;
 titleZh?: string;
 onOpenPip?: () => void;
 isPipActive?: boolean;
};

/** Lesson dictation: pick a section of the lesson, then practise it. */
export function LessonDictationWorkspace({
 sourceLesson,
 sources: explicitSources,
 titleVi,
 titleZh,
 onOpenPip,
 isPipActive = false,
}: LessonDictationWorkspaceProps) {
 const t = useTranslations("Dictation.lesson");
 const tts = useSharedMandarinTts();
 const requestNavigation = useUnsavedDraftGuard(false);
 const sources = useMemo(
  () => explicitSources ?? dictationSourcesFromLesson(sourceLesson),
  [explicitSources, sourceLesson],
 );
 const [selectedSourceId, setSelectedSourceId] = useState("");
 const selectedSource = sources.find((source) => source.id === selectedSourceId) ?? sources[0];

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
    hasRecording={selectedSource.entries.some((entry) => entry.audio !== undefined)}
    isPipActive={isPipActive}
    onSelectSource={(sourceId) =>
     requestNavigation(() => {
      tts.stop();
      setSelectedSourceId(sourceId);
     })
    }
    {...(onOpenPip ? { onOpenPip } : {})}
   />
   <DictationPracticeSurface
    key={selectedSource.id}
    entries={selectedSource.entries}
    referenceTitle={selectedSource.label}
   />
  </div>
 );
}
