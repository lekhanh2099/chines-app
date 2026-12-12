"use client";

import type { ReactNode } from "react";
import { LessonListeningBar } from "@/features/hanzihome/listening/LessonAudioPlayer";
import type { TextbookLesson } from "@/features/hanzihome/static-json/textbook-catalog";
import { useReaderCommands, useReaderSelector } from "@/features/reader/runtime/reader-context";

/** Lessons whose text tab gets the shared listening bar instead of a toolbar in the tab row. */
export function hasTextRecording(lesson: TextbookLesson) {
 return lesson.sections.some((section) => section.category === "text" && section.audio);
}

/**
 * The text tab's listening bar: each reader section is a source, recorded when the textbook has
 * audio for it and read aloud otherwise. The reading position picks the section.
 */
export function BusinessChineseTextListeningBar({
 lesson,
 readAloudControls,
}: {
 lesson: TextbookLesson;
 readAloudControls: ReactNode;
}) {
 const commands = useReaderCommands();
 const sectionIds = useReaderSelector((state) => state.content.sectionIds);
 const sectionsById = useReaderSelector((state) => state.content.sectionsById);
 const activeSectionId = useReaderSelector((state) => {
  const segmentId = state.navigation.activeSegmentId ?? "";
  return state.content.segmentsById[segmentId]?.sectionId ?? "";
 });
 const sources = sectionIds.flatMap((id) => {
  const section = sectionsById[id];
  if (!section) return [];
  const audio = lesson.sections.find((lessonSection) => lessonSection.id === id)?.audio;
  return [audio ? { id, label: section.title, audio } : { id, label: section.title }];
 });

 return (
  <LessonListeningBar
   sources={sources}
   activeSourceId={activeSectionId}
   readAloudControls={readAloudControls}
   onSelectSource={(id) => {
    const firstSegmentId = sectionsById[id]?.segmentIds[0];
    if (firstSegmentId) {
     commands.stop();
     commands.selectSegment(firstSegmentId);
    }
   }}
  />
 );
}
