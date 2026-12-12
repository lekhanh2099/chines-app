"use client";

import { scrollAppContentToElement } from "@/components/layout/scroll/app-scroll";
import {
 createContext,
 useCallback,
 useContext,
 useEffect,
 useMemo,
 useRef,
 useState,
 useSyncExternalStore,
 type ReactNode,
} from "react";
import { ListOrdered, Play, Repeat, Square } from "lucide-react";
import { useTranslations } from "next-intl";
import { Button } from "@/components/ui/actions/button";
import { Typography } from "@/components/ui/display/typography";
import { SegmentedControl } from "@/components/ui/forms/segmented-control";
import type { TextbookLesson } from "@/features/hanzihome/static-json/textbook-catalog";
import {
 getSharedCueAudio,
 pauseOtherLessonAudio,
 registerLessonAudioStop,
} from "./shared-lesson-audio";

type LessonAudioCue = NonNullable<TextbookLesson["sections"][number]["blocks"][number]["audioCue"]>;

type AudioCueSequenceEntry = {
 id: string;
 cue: LessonAudioCue;
};

type AudioCueSequence = {
 /** False outside a provider: cue buttons then play their own cue only. */
 enabled: boolean;
 continuous: boolean;
 activeId: string;
 total: number;
 activeNumber: number;
 setContinuous: (continuous: boolean) => void;
 has: (id: string) => boolean;
 toggle: (id: string) => void;
 start: () => void;
 stop: () => void;
};

const CONTINUOUS_STORAGE_KEY = "hanzihome:audio-cue-continuous";
/** A short breath between questions, like the pause on the original recording. */
const CONTINUOUS_GAP_MS = 400;

/** Blocks mark themselves with `data-audio-cue-target` to be scrolled into view while playing. */
const AUDIO_CUE_TARGET_ATTRIBUTE = "data-audio-cue-target";

const noop = () => {};
const continuousListeners = new Set<() => void>();

function subscribeContinuousPreference(listener: () => void) {
 continuousListeners.add(listener);
 window.addEventListener("storage", listener);
 return () => {
  continuousListeners.delete(listener);
  window.removeEventListener("storage", listener);
 };
}

function readContinuousPreference() {
 return window.localStorage.getItem(CONTINUOUS_STORAGE_KEY) === "1";
}

function writeContinuousPreference(continuous: boolean) {
 window.localStorage.setItem(CONTINUOUS_STORAGE_KEY, continuous ? "1" : "0");
 for (const listener of continuousListeners) listener();
}
const inertSequence: AudioCueSequence = {
 enabled: false,
 continuous: false,
 activeId: "",
 total: 0,
 activeNumber: 0,
 setContinuous: noop,
 has: () => false,
 toggle: noop,
 start: noop,
 stop: noop,
};

const AudioCueSequenceContext = createContext<AudioCueSequence>(inertSequence);

export function useAudioCueSequence() {
 return useContext(AudioCueSequenceContext);
}

/**
 * Plays a section's question cues in order. In continuous mode the next question starts as soon
 * as the previous cue ends, and the playing question is scrolled into view.
 */
export function AudioCueSequenceProvider({
 entries,
 children,
}: {
 entries: readonly AudioCueSequenceEntry[];
 children: ReactNode;
}) {
 const continuous = useSyncExternalStore(
  subscribeContinuousPreference,
  readContinuousPreference,
  () => false,
 );
 const [activeId, setActiveId] = useState("");
 const detachRef = useRef<() => void>(noop);
 const gapTimerRef = useRef(0);
 const stopRef = useRef<() => void>(noop);
 const playAtRef = useRef<(index: number, scroll: boolean) => void>(noop);

 const stop = useCallback(() => {
  window.clearTimeout(gapTimerRef.current);
  detachRef.current();
  detachRef.current = noop;
  setActiveId("");
 }, []);

 useEffect(() => {
  stopRef.current = stop;
  const unregister = registerLessonAudioStop(stop);
  return () => {
   unregister();
   stop();
  };
 }, [stop]);

 const playAt = useCallback(
  (index: number, scroll: boolean) => {
   const entry = entries[index];
   if (!entry) {
    stop();
    return;
   }
   const element = getSharedCueAudio(entry.cue.src);
   if (!element) return;
   window.clearTimeout(gapTimerRef.current);
   detachRef.current();
   pauseOtherLessonAudio(stopRef.current);

   let finishing = false;
   const detach = () => {
    element.removeEventListener("timeupdate", onTimeUpdate);
    element.removeEventListener("pause", onPause);
    element.removeEventListener("ended", onEnded);
    if (!element.paused) element.pause();
   };
   const finish = () => {
    finishing = true;
    detach();
    detachRef.current = noop;
    const next = entries[index + 1];
    if (readContinuousPreference() && next) {
     gapTimerRef.current = window.setTimeout(
      () => playAtRef.current(index + 1, true),
      CONTINUOUS_GAP_MS,
     );
    } else {
     setActiveId("");
    }
   };
   const onTimeUpdate = () => {
    if (element.currentTime >= entry.cue.endSec) finish();
   };
   const onEnded = () => finish();
   const onPause = () => {
    if (finishing) return;
    detach();
    detachRef.current = noop;
    setActiveId("");
   };
   element.addEventListener("timeupdate", onTimeUpdate);
   element.addEventListener("pause", onPause);
   element.addEventListener("ended", onEnded);
   detachRef.current = detach;
   setActiveId(entry.id);

   if (scroll) {
    const target = document.querySelector<HTMLElement>(
     `[${AUDIO_CUE_TARGET_ATTRIBUTE}="${CSS.escape(entry.id)}"]`,
    );
    scrollAppContentToElement(target, { behavior: "smooth", block: "center", allowViewport: true });
   }

   const startPlayback = () => {
    element.currentTime = entry.cue.startSec;
    element.play().catch(() => {
     detach();
     detachRef.current = noop;
     setActiveId("");
    });
   };
   if (element.readyState >= 1) {
    startPlayback();
   } else {
    const onLoaded = () => {
     element.removeEventListener("loadedmetadata", onLoaded);
     startPlayback();
    };
    element.addEventListener("loadedmetadata", onLoaded);
    element.load();
   }
  },
  [entries, stop],
 );

 useEffect(() => {
  playAtRef.current = playAt;
 }, [playAt]);

 const value = useMemo<AudioCueSequence>(() => {
  const activeIndex = entries.findIndex((entry) => entry.id === activeId);
  return {
   enabled: true,
   continuous,
   activeId,
   total: entries.length,
   activeNumber: activeIndex + 1,
   setContinuous: writeContinuousPreference,
   has: (id) => entries.some((entry) => entry.id === id),
   toggle: (id) => {
    if (id === activeId) {
     stop();
     return;
    }
    playAt(
     entries.findIndex((entry) => entry.id === id),
     false,
    );
   },
   start: () => playAt(0, true),
   stop,
  };
 }, [activeId, continuous, entries, playAt, stop]);

 return (
  <AudioCueSequenceContext.Provider value={value}>{children}</AudioCueSequenceContext.Provider>
 );
}

/** Mode switch and progress for a section's question sequence, shown under its audio player. */
export function AudioCueSequenceControls() {
 const t = useTranslations("BusinessChinese");
 const sequence = useAudioCueSequence();
 if (!sequence.enabled || sequence.total < 2) return null;
 const isPlaying = sequence.activeNumber > 0;

 return (
  <div className="flex min-w-0 items-center gap-2 border-t border-border-subtle pt-2">
   <SegmentedControl
    value={sequence.continuous ? "continuous" : "single"}
    onChange={(key) => sequence.setContinuous(key === "continuous")}
    aria-label={t("audio.sequenceMode")}
    className="w-auto shrink-0"
    iconOnlyOnMobile
    items={[
     { key: "single", label: t("audio.sequenceSingle"), icon: ListOrdered },
     { key: "continuous", label: t("audio.sequenceContinuous"), icon: Repeat },
    ]}
   />
   <Typography
    variant="caption"
    tone={isPlaying ? "accent" : "muted"}
    weight="semibold"
    clamp="one"
    className="min-w-0 flex-1"
   >
    {isPlaying
     ? t("audio.sequencePlaying", { number: sequence.activeNumber, total: sequence.total })
     : t("audio.sequenceCount", { total: sequence.total })}
   </Typography>
   {sequence.continuous ? (
    <Button
     type="button"
     size="compact"
     variant={isPlaying ? "default" : "secondary"}
     aria-label={isPlaying ? t("audio.sequenceStop") : t("audio.sequenceStart")}
     onClick={isPlaying ? sequence.stop : sequence.start}
     className="shrink-0"
    >
     {isPlaying ? (
      <Square className="size-3" aria-hidden="true" />
     ) : (
      <Play className="size-3.5" aria-hidden="true" />
     )}
     <span className="sr-only sm:not-sr-only">
      {isPlaying ? t("audio.sequenceStop") : t("audio.sequenceStart")}
     </span>
    </Button>
   ) : null}
  </div>
 );
}
