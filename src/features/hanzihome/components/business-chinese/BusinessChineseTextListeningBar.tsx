"use client";

import { useMemo, type ReactNode } from "react";
import { LessonListeningBar } from "@/features/hanzihome/listening/LessonAudioPlayer";
import { buildRecordingPosition } from "@/features/hanzihome/reader-adapters/business-chinese.adapter";
import type { TextbookLesson } from "@/features/hanzihome/static-json/textbook-catalog";
import {
 useReaderCommands,
 useReaderSelector,
 useReaderStore,
} from "@/features/reader/runtime/reader-context";
import type { ReaderStore } from "@/features/reader/runtime/reader-store";

/** Lessons whose text tab gets the shared listening bar instead of a toolbar in the tab row. */
export function hasTextRecording(lesson: TextbookLesson) {
 return lesson.sections.some((section) => section.category === "text" && section.audio);
}

/** Like the listening library, wake at the next character and re-read the real media clock. */
function followRecording(
 element: HTMLAudioElement,
 section: TextbookLesson["sections"][number],
 store: ReaderStore,
) {
 const position = buildRecordingPosition(section, store.state.content.segmentsById);
 let started = false;
 let timer = 0;
 const clear = () => {
  window.clearTimeout(timer);
  const id = store.state.playback.segmentId;
  if (started && (!id || store.state.content.segmentsById[id]?.sectionId === section.id)) {
   store.actions.resetPlayback();
  }
  started = false;
 };
 const sync = () => {
  window.clearTimeout(timer);
  if (element.ended || element.error) return clear();
  // Restoring a saved position on mount must not start following or scroll the page.
  if (document.hidden || (!started && element.paused)) return;
  started = true;
  const now = element.currentTime;
  const { segmentId, startOffset, nextSec } = position(now);
  const status = element.paused ? "paused" : "playing";
  const { playback, navigation } = store.state;
  if (
   segmentId &&
   (segmentId !== navigation.activeSegmentId || navigation.positionSource !== "playback")
  ) {
   store.actions.selectSegment(segmentId, "playback");
  }
  if (
   playback.segmentId !== segmentId ||
   playback.startOffset !== startOffset ||
   playback.status !== status
  ) {
   store.actions.syncPlayback({
    ...playback,
    segmentId,
    startOffset,
    status,
    progress: 0,
    error: null,
   });
  }
  if (
   !element.paused &&
   !element.seeking &&
   element.readyState >= HTMLMediaElement.HAVE_FUTURE_DATA &&
   nextSec > now
  ) {
   timer = window.setTimeout(sync, Math.ceil(((nextSec - now) * 1000) / element.playbackRate));
  }
 };
 const events = ["playing", "waiting", "timeupdate", "seeking", "seeked", "ratechange", "pause"];
 for (const event of events) element.addEventListener(event, sync);
 element.addEventListener("ended", clear);
 element.addEventListener("error", clear);
 document.addEventListener("visibilitychange", sync);
 sync();
 return () => {
  for (const event of events) element.removeEventListener(event, sync);
  element.removeEventListener("ended", clear);
  element.removeEventListener("error", clear);
  document.removeEventListener("visibilitychange", sync);
  clear();
 };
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
 const store = useReaderStore();
 const sectionIds = useReaderSelector((state) => state.content.sectionIds);
 const sectionsById = useReaderSelector((state) => state.content.sectionsById);
 const activeSectionId = useReaderSelector((state) => {
  const segmentId = state.navigation.activeSegmentId ?? "";
  return state.content.segmentsById[segmentId]?.sectionId ?? "";
 });
 const sources = useMemo(
  () =>
   sectionIds.flatMap((id) => {
    const section = sectionsById[id];
    if (!section) return [];
    const source = lesson.sections.find((lessonSection) => lessonSection.id === id);
    return [
     {
      id,
      label: section.title,
      audio: source?.audio,
      followRecording:
       source?.audio && source.blocks.some((block) => block.sentenceAudioCues?.length)
        ? (element: HTMLAudioElement) => followRecording(element, source, store)
        : undefined,
     },
    ];
   }),
  [lesson.sections, sectionIds, sectionsById, store],
 );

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
