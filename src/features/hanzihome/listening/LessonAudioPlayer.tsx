"use client";

import {
 useEffect,
 useId,
 useLayoutEffect,
 useRef,
 useState,
 useSyncExternalStore,
 type ComponentProps,
 type ReactNode,
} from "react";
import { Headphones, Pause, Play, RotateCcw, RotateCw, Square } from "lucide-react";
import { useTranslations } from "next-intl";
import { z } from "zod";
import { useClientSession } from "@/components/providers/QueryProvider";
import { Button } from "@/components/ui/actions/button";
import { Typography } from "@/components/ui/display/typography";
import type { TextbookLesson } from "@/features/hanzihome/static-json/textbook-catalog";
import {
 getBrowserStorage,
 readVersionedStorage,
 writeVersionedStorage,
} from "@/lib/storage/versioned-storage";
import { cn } from "@/lib/utils";
import { playerBarStore } from "@/stores/shell/player-bar-store";
import { LessonListeningDock } from "./LessonListeningDock";
import { useAudioCueSequence } from "./AudioCueSequence";
import { useLessonAudioShortcuts } from "./lesson-audio-shortcuts";
import {
 findSharedCueAudio,
 getSharedCueAudio,
 pauseOtherLessonAudio,
 registerLessonAudioStop,
} from "./shared-lesson-audio";

type LessonAudioTrack = NonNullable<TextbookLesson["sections"][number]["audio"]>;
type LessonAudioCue = NonNullable<TextbookLesson["sections"][number]["blocks"][number]["audioCue"]>;

const PLAYBACK_RATES: readonly number[] = [0.75, 1, 1.25, 1.5];
const recordingSchema = z.strictObject({
 seconds: z.number().nonnegative(),
 duration: z.number().nonnegative(),
 rate: z.number().refine((value) => PLAYBACK_RATES.includes(value)),
});

function useRecordingResume({ src, durationSec }: LessonAudioTrack, cue?: LessonAudioCue) {
 const audioRef = useRef<HTMLAudioElement>(null);
 const { userId } = useClientSession();
 const [position, setPosition] = useState(cue?.startSec ?? 0);
 const [duration, setDuration] = useState(durationSec ?? 0);
 const [rateIndex, setRateIndex] = useState(1);
 useEffect(() => {
  const element = audioRef.current;
  const storage = getBrowserStorage();
  if (!element || !userId || !storage) return;
  const config = {
   key: `hanzihome:recording:${userId}:${src}`,
   version: 1,
   schema: recordingSchema,
   fallback: { seconds: 0, duration: durationSec ?? 0, rate: 1 },
  };
  const saved = readVersionedStorage(storage, config);
  let last = saved;
  const save = () => {
   const seconds =
    element.ended || (cue && element.currentTime >= cue.endSec) ? 0 : element.currentTime;
   const rate = element.playbackRate;
   if (seconds === last.seconds && rate === last.rate) return;
   last = {
    seconds,
    rate,
    duration: Number.isFinite(element.duration) ? element.duration : last.duration,
   };
   writeVersionedStorage(storage, config, last);
  };
  const checkpoint = () => {
   if (Math.abs(element.currentTime - last.seconds) >= 1) save();
  };
  let restored = false;
  const frame = window.requestAnimationFrame(() => {
   restored = true;
   const length = durationSec || saved.duration;
   setDuration(length);
   // The saved clock belongs to the MP3. A different part must open at its own start.
   const resume = length > 0 && saved.seconds >= length ? 0 : saved.seconds;
   element.currentTime =
    cue && (resume < cue.startSec || resume >= cue.endSec) ? cue.startSec : resume;
   if (cue) last = { ...saved, seconds: element.currentTime };
   element.playbackRate = saved.rate;
   setPosition(element.currentTime);
   setRateIndex(PLAYBACK_RATES.indexOf(saved.rate));
   element.addEventListener("timeupdate", checkpoint);
   element.addEventListener("pause", save);
   element.addEventListener("ended", save);
   element.addEventListener("seeked", save);
   element.addEventListener("ratechange", save);
   window.addEventListener("pagehide", save);
   document.addEventListener("visibilitychange", save);
  });
  return () => {
   window.cancelAnimationFrame(frame);
   if (restored && element.getAttribute("src") === src) save();
   element.removeEventListener("timeupdate", checkpoint);
   element.removeEventListener("pause", save);
   element.removeEventListener("ended", save);
   element.removeEventListener("seeked", save);
   element.removeEventListener("ratechange", save);
   window.removeEventListener("pagehide", save);
   document.removeEventListener("visibilitychange", save);
  };
 }, [src, durationSec, userId, cue]);

 // Only the controls use time relative to the part. Karaoke and resume use the MP3 clock.
 const startSec = cue?.startSec ?? 0;
 const effectiveDuration = cue ? cue.endSec - startSec : duration || durationSec || 0;
 const currentTime = cue ? Math.min(effectiveDuration, Math.max(0, position - startSec)) : position;
 const seekTo = (nextSeconds: number) => {
  const element = audioRef.current;
  const max =
   !cue && element && Number.isFinite(element.duration) ? element.duration : effectiveDuration;
  const clamped = startSec + Math.max(0, max > 0 ? Math.min(max, nextSeconds) : nextSeconds);
  if (element) element.currentTime = clamped;
  setPosition(clamped);
 };
 const updateTime = (element: HTMLAudioElement) => {
  if (cue && element.currentTime >= cue.endSec && !element.paused) element.pause();
  setPosition(element.currentTime);
 };
 return {
  audioRef,
  currentTime,
  seekTo,
  updateTime,
  rateIndex,
  setRateIndex,
  effectiveDuration,
  setDuration,
 };
}

/** Inline recordings stay with their exercise or section. */
function listeningBarClassName(sticky: boolean) {
 return cn(
  "grid min-w-0 gap-2 rounded-lg border border-border-subtle bg-background px-3 py-2",
  sticky && "sticky top-0 z-20 shadow-sm",
 );
}

/** Small steps keep a listener on the sentence they were replaying. */
const SEEK_STEP_SECONDS = 2;
const LARGE_SEEK_STEP_SECONDS = 5;

function formatAudioClock(seconds: number) {
 if (!Number.isFinite(seconds) || seconds < 0) return "0:00";
 const totalSeconds = Math.floor(seconds);
 const minutes = Math.floor(totalSeconds / 60);
 const remainder = totalSeconds % 60;
 return `${minutes}:${remainder < 10 ? "0" : ""}${remainder}`;
}

function useAutoPlayOnMount({
 autoPlay,
 startPlayback,
 onAutoPlayConsumed,
}: {
 autoPlay: boolean;
 startPlayback: () => void;
 onAutoPlayConsumed?: () => void;
}) {
 const callbacksRef = useRef({ startPlayback, onAutoPlayConsumed });
 useEffect(() => {
  callbacksRef.current = { startPlayback, onAutoPlayConsumed };
 });

 useEffect(() => {
  if (!autoPlay) return;
  const frame = window.requestAnimationFrame(() => {
   callbacksRef.current.onAutoPlayConsumed?.();
   callbacksRef.current.startPlayback();
  });
  return () => window.cancelAnimationFrame(frame);
 }, [autoPlay]);
}

function LessonAudioSeekSlider({
 dock,
 labelId,
 ariaLabel,
 currentTime,
 effectiveDuration,
 progressRatio,
 onSeekTo,
}: {
 dock: boolean;
 labelId?: string;
 ariaLabel: string;
 currentTime: number;
 effectiveDuration: number;
 progressRatio: number;
 onSeekTo: (nextSeconds: number) => void;
}) {
 const seekFromClientX = (bar: HTMLDivElement, clientX: number) => {
  if (effectiveDuration <= 0) return;
  const rect = bar.getBoundingClientRect();
  if (rect.width <= 0) return;
  const ratio = Math.min(1, Math.max(0, (clientX - rect.left) / rect.width));
  onSeekTo(ratio * effectiveDuration);
 };

 return (
  <div
   role="slider"
   tabIndex={0}
   aria-labelledby={labelId}
   aria-label={ariaLabel}
   aria-valuemin={0}
   aria-valuemax={Math.round(effectiveDuration)}
   aria-valuenow={Math.round(currentTime)}
   aria-valuetext={`${formatAudioClock(currentTime)} / ${formatAudioClock(effectiveDuration)}`}
   className="relative flex h-7 min-w-0 flex-1 cursor-pointer items-center touch-none select-none"
   onPointerDown={(event) => {
    event.currentTarget.setPointerCapture(event.pointerId);
    seekFromClientX(event.currentTarget, event.clientX);
   }}
   onPointerMove={(event) => {
    if (event.buttons !== 1) return;
    seekFromClientX(event.currentTarget, event.clientX);
   }}
   onKeyDown={(event) => {
    if (event.key === "ArrowLeft") {
     event.preventDefault();
     onSeekTo(currentTime - SEEK_STEP_SECONDS);
    } else if (event.key === "ArrowRight") {
     event.preventDefault();
     onSeekTo(currentTime + SEEK_STEP_SECONDS);
    } else if (event.key === "Home") {
     event.preventDefault();
     onSeekTo(0);
    } else if (event.key === "End" && effectiveDuration > 0) {
     event.preventDefault();
     onSeekTo(effectiveDuration);
    }
   }}
  >
   <div
    className={cn(
     "w-full rounded-full",
     dock ? "h-1 bg-border-strong" : "h-1.5 overflow-hidden bg-surface-muted",
    )}
   >
    <div
     className="relative h-full rounded-full bg-primary transition-[width] duration-75"
     style={{ width: `${progressRatio * 100}%` }}
    >
     {dock ? (
      <span className="absolute top-1/2 right-0 size-3 translate-x-1/2 -translate-y-1/2 rounded-full bg-primary" />
     ) : null}
    </div>
   </div>
  </div>
 );
}

type LessonAudioPlayerProps = {
 audio: LessonAudioTrack;
 sticky?: boolean;
 /** Replaces the track label, e.g. with a picker for the lesson's other recordings. */
 trackPicker?: ReactNode;
 /** Extra controls under the transport row, e.g. the question-sequence mode. */
 footer?: ReactNode;
 onPlayingChange?: (playing: boolean) => void;
};

export function LessonAudioPlayer(props: LessonAudioPlayerProps) {
 return <LessonRecording {...props} />;
}

function LessonRecording({
 audio,
 sticky = true,
 trackPicker,
 footer,
 onPlayingChange,
 dock,
 autoPlay = false,
 onAutoPlayConsumed,
 onPreviousTrack,
 onNextTrack,
}: LessonAudioPlayerProps & {
 dock?: Omit<ComponentProps<typeof LessonListeningDock>, "recording">;
 autoPlay?: boolean;
 onAutoPlayConsumed?: () => void;
 onPreviousTrack?: () => void;
 onNextTrack?: () => void;
}) {
 const t = useTranslations("BusinessChinese");
 const stopRef = useRef<() => void>(() => {});
 const labelId = useId();
 const [isPlaying, setIsPlaying] = useState(false);
 const [pausedByShortcut, setPausedByShortcut] = useState(false);
 const cue = dock?.current.cue;
 const {
  audioRef,
  currentTime,
  seekTo,
  updateTime,
  rateIndex,
  setRateIndex,
  effectiveDuration,
  setDuration,
 } = useRecordingResume(audio, cue);
 const [hasError, setHasError] = useState(false);

 const rate = PLAYBACK_RATES[rateIndex] ?? 1;
 const progressRatio =
  effectiveDuration > 0 ? Math.min(1, Math.max(0, currentTime / effectiveDuration)) : 0;
 const canControlWithShortcuts = isPlaying || pausedByShortcut;
 const hasTrackNavigation = Boolean(onPreviousTrack || onNextTrack);
 const followRecording = dock?.current.followRecording;

 useEffect(() => {
  const element = audioRef.current;
  if (element && followRecording) return followRecording(element);
 }, [audioRef, followRecording]);

 useEffect(() => {
  const element = audioRef.current;
  const stop = () => {
   if (element && !element.paused) {
    element.pause();
   }
   setIsPlaying(false);
   setPausedByShortcut(false);
  };
  stopRef.current = stop;
  const unregister = registerLessonAudioStop(stop);
  return () => {
   unregister();
   stop();
  };
 }, [audioRef]);

 const startPlayback = () => {
  const element = audioRef.current;
  if (!element) return;
  setHasError(false);
  setPausedByShortcut(false);
  pauseOtherLessonAudio(stopRef.current);
  if (element.error) {
   element.load();
  }
  if (cue && (element.currentTime < cue.startSec || element.currentTime >= cue.endSec)) {
   seekTo(0);
  }
  element.playbackRate = rate;
  const result = element.play();
  if (result) {
   void result
    .then(() => setIsPlaying(true))
    .catch(() => {
     setIsPlaying(false);
     setPausedByShortcut(false);
     setHasError(true);
    });
  } else {
   setIsPlaying(true);
  }
 };

 const pausePlayback = (keepShortcutControl: boolean) => {
  const element = audioRef.current;
  if (element && !element.paused) {
   element.pause();
  }
  setIsPlaying(false);
  setPausedByShortcut(keepShortcutControl);
 };

 const togglePlayback = (fromShortcut = false) => {
  const element = audioRef.current;
  if (!element) return;
  if (!element.paused) {
   pausePlayback(fromShortcut);
   return;
  }
  startPlayback();
 };

 const setPlaybackRateIndex = (nextIndex: number) => {
  const clampedIndex = Math.min(PLAYBACK_RATES.length - 1, Math.max(0, nextIndex));
  const nextRate = PLAYBACK_RATES[clampedIndex] ?? 1;
  setRateIndex(clampedIndex);
  if (audioRef.current) {
   audioRef.current.playbackRate = nextRate;
  }
 };

 const cyclePlaybackRate = () => {
  setPlaybackRateIndex((rateIndex + 1) % PLAYBACK_RATES.length);
 };

 useAutoPlayOnMount({ autoPlay, startPlayback, onAutoPlayConsumed });

 useLessonAudioShortcuts({
  enabled: canControlWithShortcuts,
  handlers: {
   hasTrackNavigation,
   toggle: () => togglePlayback(true),
   seekBack: () => seekTo(currentTime - SEEK_STEP_SECONDS),
   seekForward: () => seekTo(currentTime + SEEK_STEP_SECONDS),
   seekBackLarge: () => seekTo(currentTime - LARGE_SEEK_STEP_SECONDS),
   seekForwardLarge: () => seekTo(currentTime + LARGE_SEEK_STEP_SECONDS),
   previousTrack: () => {
    if (onPreviousTrack) onPreviousTrack();
    else seekTo(0);
   },
   nextTrack: () => {
    onNextTrack?.();
   },
   rateDown: () => setPlaybackRateIndex(rateIndex - 1),
   rateUp: () => setPlaybackRateIndex(rateIndex + 1),
   release: () => pausePlayback(false),
  },
 });

 const media = (
  <audio
   ref={audioRef}
   src={audio.src}
   preload="none"
   onLoadedMetadata={(event) => {
    const nextDuration = event.currentTarget.duration;
    if (Number.isFinite(nextDuration) && nextDuration > 0) {
     setDuration(nextDuration);
    }
   }}
   onTimeUpdate={(event) => updateTime(event.currentTarget)}
   onEnded={() => {
    setIsPlaying(false);
    setPausedByShortcut(false);
    onPlayingChange?.(false);
   }}
   onPause={() => {
    setIsPlaying(false);
    onPlayingChange?.(false);
   }}
   onPlay={() => {
    setIsPlaying(true);
    setPausedByShortcut(false);
    onPlayingChange?.(true);
   }}
   onError={() => {
    setIsPlaying(false);
    setPausedByShortcut(false);
    setHasError(true);
    onPlayingChange?.(false);
   }}
  />
 );
 const play = (
  <Button
   type="button"
   size={dock ? "icon-round" : "icon-toolbar"}
   variant={dock || isPlaying ? "default" : "secondary"}
   data-lesson-audio-transport=""
   aria-label={isPlaying ? t("audio.pause") : t("audio.play")}
   aria-keyshortcuts="Space"
   aria-pressed={isPlaying}
   title={`${isPlaying ? t("audio.pause") : t("audio.play")} (Space)`}
   onClick={() => togglePlayback(false)}
  >
   {isPlaying ? (
    <Pause className={cn("size-4", dock && "fill-current")} aria-hidden="true" />
   ) : (
    <Play className={cn("size-4", dock && "fill-current")} aria-hidden="true" />
   )}
  </Button>
 );
 const rewind = (
  <Button
   type="button"
   size="icon-toolbar"
   variant="ghost"
   data-lesson-audio-transport=""
   aria-label={t("audio.rewind")}
   aria-keyshortcuts="ArrowLeft"
   title={`${t("audio.rewind")} (←)`}
   onClick={() => seekTo(currentTime - SEEK_STEP_SECONDS)}
  >
   <RotateCcw className={dock ? "size-4" : "size-3.5"} aria-hidden="true" />
  </Button>
 );
 const seek = (
  <LessonAudioSeekSlider
   dock={Boolean(dock)}
   labelId={dock || trackPicker ? undefined : labelId}
   ariaLabel={t("audio.seek")}
   currentTime={currentTime}
   effectiveDuration={effectiveDuration}
   progressRatio={progressRatio}
   onSeekTo={seekTo}
  />
 );
 const forward = (
  <Button
   type="button"
   size="icon-toolbar"
   variant="ghost"
   data-lesson-audio-transport=""
   aria-label={t("audio.forward")}
   aria-keyshortcuts="ArrowRight"
   title={`${t("audio.forward")} (→)`}
   onClick={() => seekTo(currentTime + SEEK_STEP_SECONDS)}
  >
   <RotateCw className={dock ? "size-4" : "size-3.5"} aria-hidden="true" />
  </Button>
 );
 const speed = (
  <Button
   type="button"
   size="compact"
   variant="ghost"
   data-lesson-audio-transport=""
   aria-label={t("audio.speed", { rate })}
   aria-keyshortcuts="[ ]"
   title={`${t("audio.speed", { rate })} ([ / ])`}
   onClick={cyclePlaybackRate}
   className="shrink-0 tabular-nums"
  >
   {`${rate}x`}
  </Button>
 );
 const error = hasError ? (
  <Typography variant="caption" tone="danger" role="alert">
   {t("audio.loadError")}
  </Typography>
 ) : null;

 if (dock) {
  return (
   <>
    {media}
    <LessonListeningDock
     {...dock}
     recording={{
      play,
      rewind,
      seek,
      forward,
      speed,
      error,
      progressRatio,
      elapsed: formatAudioClock(currentTime),
      total: formatAudioClock(effectiveDuration),
     }}
    />
   </>
  );
 }

 return (
  <div data-sticky-recording={sticky || undefined} className={listeningBarClassName(sticky)}>
   {media}
   <div className="flex min-w-0 flex-wrap items-center justify-between gap-2">
    <div className="flex min-w-0 flex-1 items-center gap-1.5">
     <Headphones className="size-3.5 shrink-0 text-primary" aria-hidden="true" />
     {trackPicker ?? (
      <Typography id={labelId} variant="caption" tone="secondary" weight="semibold" clamp="one">
       {audio.label ?? t("audio.defaultLabel")}
      </Typography>
     )}
    </div>
    <Typography variant="caption" tone="muted" className="shrink-0 tabular-nums">
     {`${formatAudioClock(currentTime)} / ${formatAudioClock(effectiveDuration)}`}
    </Typography>
   </div>
   <div className="flex min-w-0 items-center gap-1.5">
    {play}
    {rewind}
    {seek}
    {forward}
    {speed}
   </div>
   {error}
   {footer}
  </div>
 );
}

export function AudioCueButton({
 cue,
 sequenceId = "",
 compact = false,
}: {
 cue: LessonAudioCue;
 /** The block id of this cue inside an AudioCueSequenceProvider, which then owns playback. */
 sequenceId?: string;
 compact?: boolean;
}) {
 const t = useTranslations("BusinessChinese");
 const sequence = useAudioCueSequence();
 const inSequence = sequenceId !== "" && sequence.has(sequenceId);
 const [isPlaying, setIsPlaying] = useState(false);
 const isPlayingRef = useRef(false);
 const stopRef = useRef<() => void>(() => {});

 useEffect(() => {
  const stop = () => {
   if (!isPlayingRef.current) return;
   const element = findSharedCueAudio(cue.src);
   if (element && !element.paused) {
    element.pause();
   }
   isPlayingRef.current = false;
   setIsPlaying(false);
  };
  stopRef.current = stop;
  const unregister = registerLessonAudioStop(stop);
  return () => {
   unregister();
   stop();
  };
 }, [cue.src]);

 const handleToggle = () => {
  if (inSequence) {
   sequence.toggle(sequenceId);
   return;
  }
  const element = getSharedCueAudio(cue.src);
  if (!element) return;

  if (isPlayingRef.current) {
   element.pause();
   isPlayingRef.current = false;
   setIsPlaying(false);
   return;
  }

  pauseOtherLessonAudio(stopRef.current);

  const cleanup = () => {
   element.removeEventListener("timeupdate", onTimeUpdate);
   element.removeEventListener("pause", onPause);
   element.removeEventListener("ended", onPause);
   isPlayingRef.current = false;
   setIsPlaying(false);
  };

  const onTimeUpdate = () => {
   if (element.currentTime >= cue.endSec) {
    element.pause();
    cleanup();
   }
  };
  const onPause = () => {
   cleanup();
  };

  element.addEventListener("timeupdate", onTimeUpdate);
  element.addEventListener("pause", onPause);
  element.addEventListener("ended", onPause);

  const startPlayback = () => {
   element.currentTime = cue.startSec;
   const playPromise = element.play();
   if (playPromise) {
    void playPromise
     .then(() => {
      isPlayingRef.current = true;
      setIsPlaying(true);
     })
     .catch(() => {
      cleanup();
     });
   } else {
    isPlayingRef.current = true;
    setIsPlaying(true);
   }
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
 };

 const isActive = inSequence ? sequence.activeId === sequenceId : isPlaying;
 const buttonLabel = isActive ? t("audio.stopCue") : (cue.label ?? t("audio.playCue"));

 return (
  <Button
   type="button"
   size="compact"
   variant={isActive ? "default" : "outline"}
   aria-pressed={isActive}
   aria-label={buttonLabel}
   onClick={handleToggle}
  >
   {isActive ? (
    <Square className="size-3" aria-hidden="true" />
   ) : (
    <Headphones className="size-3.5" aria-hidden="true" />
   )}
   {!compact || cue.label ? <span>{buttonLabel}</span> : null}
  </Button>
 );
}

type LessonListeningSource = {
 id: string;
 label: string;
 /** The recording for this part; parts without one are read aloud by the reader instead. */
 audio?: LessonAudioTrack;
 /** Absolute bounds when the source is one part of a longer recording. */
 cue?: LessonAudioCue;
 /** The textbook reader follows this recording's own media clock. */
 followRecording?: (element: HTMLAudioElement) => () => void;
};

const MINI_STORAGE_KEY = "hanzihome:lesson-listening-mini";

function subscribeHydration() {
 return () => undefined;
}

/**
 * One dock for a lesson's text: the recording of the part being read, or the reader's
 * read-aloud controls for a part that has no recording. It follows the reading position unless
 * a recording is playing.
 */
export function LessonListeningBar({
 sources,
 activeSourceId,
 onSelectSource,
 readAloudControls,
 sticky = true,
}: {
 sources: readonly LessonListeningSource[];
 activeSourceId: string;
 onSelectSource: (sourceId: string) => void;
 readAloudControls: ReactNode;
 sticky?: boolean;
}) {
 const [playingSourceId, setPlayingSourceId] = useState("");
 const [autoPlaySourceId, setAutoPlaySourceId] = useState("");
 const hydrated = useSyncExternalStore(
  subscribeHydration,
  () => true,
  () => false,
 );
 const [mini, setMini] = useState(() => {
  try {
   return getBrowserStorage()?.getItem(MINI_STORAGE_KEY) === "1";
  } catch {
   return false;
  }
 });
 const [position, setPosition] = useState({ x: 1, y: 1 });
 const barId = useId();
 // Before the browser paints, so that a phone never shows two bars.
 useLayoutEffect(() => {
  playerBarStore.actions.claim(barId);
  return () => playerBarStore.actions.release(barId);
 }, [barId]);
 const current =
  sources.find((source) => source.id === (playingSourceId || activeSourceId)) ?? sources[0];
 if (!current) return null;

 const audioSources = sources.filter((source) => Boolean(source.audio));
 const currentAudioIndex = audioSources.findIndex((source) => source.id === current.id);
 const previousAudioSource =
  currentAudioIndex > 0 ? audioSources[currentAudioIndex - 1] : undefined;
 const nextAudioSource =
  currentAudioIndex >= 0 && currentAudioIndex < audioSources.length - 1
   ? audioSources[currentAudioIndex + 1]
   : undefined;

 const switchTrackAndPlay = (targetId: string) => {
  setAutoPlaySourceId(targetId);
  setPlayingSourceId(targetId);
  onSelectSource(targetId);
 };

 const dock = {
  sources,
  current,
  sticky,
  mini: hydrated && mini,
  position,
  setPosition,
  onToggleSize: () => {
   setMini(!mini);
   try {
    getBrowserStorage()?.setItem(MINI_STORAGE_KEY, mini ? "0" : "1");
   } catch {
    // Keep the size for this lesson if storage is unavailable.
   }
  },
  readAloudControls,
  onSelectSource: (sourceId: string) => {
   setAutoPlaySourceId("");
   setPlayingSourceId("");
   onSelectSource(sourceId);
  },
 };

 if (!current.audio) return <LessonListeningDock {...dock} />;
 return (
  <LessonRecording
   key={current.cue ? current.id : current.audio.src}
   audio={current.audio}
   dock={dock}
   autoPlay={autoPlaySourceId === current.id}
   onAutoPlayConsumed={() => setAutoPlaySourceId("")}
   onPreviousTrack={
    previousAudioSource ? () => switchTrackAndPlay(previousAudioSource.id) : undefined
   }
   onNextTrack={nextAudioSource ? () => switchTrackAndPlay(nextAudioSource.id) : undefined}
   // A synchronized recording already locks scrolling in the reader. An explicit chapter
   // jump from the text tab must still be able to switch it.
   onPlayingChange={(playing) =>
    setPlayingSourceId(playing && !current.followRecording ? current.id : "")
   }
  />
 );
}
