"use client";

import {
 useEffect,
 useId,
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
import { LessonListeningDock } from "./LessonListeningDock";
import { useAudioCueSequence } from "./AudioCueSequence";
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

function useRecordingResume({ src, durationSec }: LessonAudioTrack) {
 const audioRef = useRef<HTMLAudioElement>(null);
 const { userId } = useClientSession();
 const [currentTime, setCurrentTime] = useState(0);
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
   const seconds = element.ended ? 0 : element.currentTime;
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
   element.currentTime = length > 0 && saved.seconds >= length ? 0 : saved.seconds;
   element.playbackRate = saved.rate;
   setCurrentTime(element.currentTime);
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
 }, [src, durationSec, userId]);
 return { audioRef, currentTime, setCurrentTime, rateIndex, setRateIndex, duration, setDuration };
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

function formatAudioClock(seconds: number) {
 if (!Number.isFinite(seconds) || seconds < 0) return "0:00";
 const totalSeconds = Math.floor(seconds);
 const minutes = Math.floor(totalSeconds / 60);
 const remainder = totalSeconds % 60;
 return `${minutes}:${remainder < 10 ? "0" : ""}${remainder}`;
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
}: LessonAudioPlayerProps & {
 dock?: Omit<ComponentProps<typeof LessonListeningDock>, "recording">;
}) {
 const t = useTranslations("BusinessChinese");
 const stopRef = useRef<() => void>(() => {});
 const labelId = useId();
 const [isPlaying, setIsPlaying] = useState(false);
 const { audioRef, currentTime, setCurrentTime, rateIndex, setRateIndex, duration, setDuration } =
  useRecordingResume(audio);
 const [hasError, setHasError] = useState(false);

 const rate = PLAYBACK_RATES[rateIndex] ?? 1;
 const effectiveDuration = duration > 0 ? duration : (audio.durationSec ?? 0);
 const progressRatio =
  effectiveDuration > 0 ? Math.min(1, Math.max(0, currentTime / effectiveDuration)) : 0;

 useEffect(() => {
  const stop = () => {
   const element = audioRef.current;
   if (element && !element.paused) {
    element.pause();
   }
   setIsPlaying(false);
  };
  stopRef.current = stop;
  const unregister = registerLessonAudioStop(stop);
  return () => {
   unregister();
   stop();
  };
 }, [audioRef]);

 const seekTo = (nextSeconds: number) => {
  const element = audioRef.current;
  const max = element && Number.isFinite(element.duration) ? element.duration : effectiveDuration;
  const clamped = Math.max(0, max > 0 ? Math.min(max, nextSeconds) : nextSeconds);
  if (element) {
   element.currentTime = clamped;
  }
  setCurrentTime(clamped);
 };

 const togglePlayback = () => {
  const element = audioRef.current;
  if (!element) return;
  if (!element.paused) {
   element.pause();
   setIsPlaying(false);
   return;
  }
  setHasError(false);
  pauseOtherLessonAudio(stopRef.current);
  if (element.error) {
   element.load();
  }
  element.playbackRate = rate;
  const result = element.play();
  if (result) {
   void result
    .then(() => setIsPlaying(true))
    .catch(() => {
     setIsPlaying(false);
     setHasError(true);
    });
  } else {
   setIsPlaying(true);
  }
 };

 const cyclePlaybackRate = () => {
  const nextIndex = (rateIndex + 1) % PLAYBACK_RATES.length;
  const nextRate = PLAYBACK_RATES[nextIndex] ?? 1;
  setRateIndex(nextIndex);
  if (audioRef.current) {
   audioRef.current.playbackRate = nextRate;
  }
 };

 const seekFromClientX = (bar: HTMLDivElement, clientX: number) => {
  if (effectiveDuration <= 0) return;
  const rect = bar.getBoundingClientRect();
  if (rect.width <= 0) return;
  const ratio = Math.min(1, Math.max(0, (clientX - rect.left) / rect.width));
  seekTo(ratio * effectiveDuration);
 };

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
   onTimeUpdate={(event) => setCurrentTime(event.currentTarget.currentTime)}
   onEnded={() => {
    setIsPlaying(false);
    onPlayingChange?.(false);
   }}
   onPause={() => {
    setIsPlaying(false);
    onPlayingChange?.(false);
   }}
   onPlay={() => {
    setIsPlaying(true);
    onPlayingChange?.(true);
   }}
   onError={() => {
    setIsPlaying(false);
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
   aria-label={isPlaying ? t("audio.pause") : t("audio.play")}
   aria-pressed={isPlaying}
   onClick={togglePlayback}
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
   aria-label={t("audio.rewind")}
   onClick={() => seekTo(currentTime - SEEK_STEP_SECONDS)}
  >
   <RotateCcw className={dock ? "size-4" : "size-3.5"} aria-hidden="true" />
  </Button>
 );
 const seek = (
  <div
   role="slider"
   tabIndex={0}
   aria-labelledby={dock || trackPicker ? undefined : labelId}
   aria-label={t("audio.seek")}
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
     seekTo(currentTime - SEEK_STEP_SECONDS);
    } else if (event.key === "ArrowRight") {
     event.preventDefault();
     seekTo(currentTime + SEEK_STEP_SECONDS);
    } else if (event.key === "Home") {
     event.preventDefault();
     seekTo(0);
    } else if (event.key === "End" && effectiveDuration > 0) {
     event.preventDefault();
     seekTo(effectiveDuration);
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
 const forward = (
  <Button
   type="button"
   size="icon-toolbar"
   variant="ghost"
   aria-label={t("audio.forward")}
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
   aria-label={t("audio.speed", { rate })}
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
  <div className={listeningBarClassName(sticky)}>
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
 const current =
  sources.find((source) => source.id === (playingSourceId || activeSourceId)) ?? sources[0];
 if (!current) return null;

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
   setPlayingSourceId("");
   onSelectSource(sourceId);
  },
 };

 if (!current.audio) return <LessonListeningDock {...dock} />;
 return (
  <LessonRecording
   key={current.audio.src}
   audio={current.audio}
   dock={dock}
   onPlayingChange={(playing) => setPlayingSourceId(playing ? current.id : "")}
  />
 );
}
