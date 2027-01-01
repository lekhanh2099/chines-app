"use client";

import { useMemo, type ReactNode } from "react";
import { LessonListeningBar } from "@/features/hanzihome/listening/LessonAudioPlayer";
import {
 buildRecordingPosition,
 buildTextListeningParts,
} from "@/features/hanzihome/reader-adapters/business-chinese.adapter";
import type { TextbookLesson } from "@/features/hanzihome/static-json/textbook-catalog";
import {
 useReaderCommands,
 useReaderSelector,
 useReaderStore,
} from "@/features/reader/runtime/reader-context";
import type { ReaderStore } from "@/features/reader/runtime/reader-store";

/** Keep the same part picker when a lesson only has read-aloud controls. */
export function hasTextListeningBar(lesson: TextbookLesson) {
 return lesson.sections.some(
  (section) =>
   section.category === "text" &&
   (section.audio || buildTextListeningParts(lesson.bookKey, section).length > 1),
 );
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
 * The reading position picks the part. Several parts can share one recorded section.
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
 const sources = useMemo(
  () =>
   sectionIds.flatMap((id) => {
    const section = sectionsById[id];
    const source = lesson.sections.find((lessonSection) => lessonSection.id === id);
    if (!section || !source) return [];
    return buildTextListeningParts(lesson.bookKey, source).map((part) => ({
     id: part.id,
     label: part.id === id ? section.title : part.title,
     segmentIds: part.id === id ? section.segmentIds : part.blocks.map((block) => block.id),
     audio: source.audio,
     cue: part.cue,
     followRecording:
      source.audio && part.blocks.some((block) => block.sentenceAudioCues?.length)
       ? (element: HTMLAudioElement) =>
          followRecording(element, { ...source, blocks: part.blocks }, store)
       : undefined,
    }));
   }),
  [lesson.bookKey, lesson.sections, sectionIds, sectionsById, store],
 );
 const activeSourceId = useReaderSelector((state) => {
  const segmentId = state.navigation.activeSegmentId ?? "";
  return sources.find((source) => source.segmentIds.includes(segmentId))?.id ?? "";
 });

 return (
  <LessonListeningBar
   sources={sources}
   activeSourceId={activeSourceId}
   readAloudControls={readAloudControls}
   onSelectSource={(id) => {
    const firstSegmentId = sources.find((source) => source.id === id)?.segmentIds[0];
    if (firstSegmentId) {
     commands.stop();
     commands.selectSegment(firstSegmentId);
    }
   }}
  />
 );
}
