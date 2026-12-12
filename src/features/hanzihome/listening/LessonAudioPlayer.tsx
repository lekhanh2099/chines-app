"use client";

import { useEffect, useId, useRef, useState, type ReactNode } from "react";
import { Headphones, Pause, Play, RotateCcw, RotateCw, Square, Volume2 } from "lucide-react";
import { useTranslations } from "next-intl";
import { Button } from "@/components/ui/actions/button";
import { Typography } from "@/components/ui/display/typography";
import {
 Select,
 SelectContent,
 SelectItem,
 SelectTrigger,
 SelectValue,
} from "@/components/ui/forms/select";
import type { TextbookLesson } from "@/features/hanzihome/static-json/textbook-catalog";
import { cn } from "@/lib/utils";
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

/** The one sticky listening bar: an opaque surface so scrolled text never shows through. */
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

export function LessonAudioPlayer({
 audio,
 sticky = true,
 trackPicker,
 footer,
 onPlayingChange,
}: {
 audio: LessonAudioTrack;
 sticky?: boolean;
 /** Replaces the track label, e.g. with a picker for the lesson's other recordings. */
 trackPicker?: ReactNode;
 /** Extra controls under the transport row, e.g. the question-sequence mode. */
 footer?: ReactNode;
 onPlayingChange?: (playing: boolean) => void;
}) {
 const t = useTranslations("BusinessChinese");
 const audioRef = useRef<HTMLAudioElement>(null);
 const trackRef = useRef<HTMLDivElement>(null);
 const stopRef = useRef<() => void>(() => {});
 const labelId = useId();
 const [isPlaying, setIsPlaying] = useState(false);
 const [currentTime, setCurrentTime] = useState(0);
 const [duration, setDuration] = useState(audio.durationSec ?? 0);
 const [rateIndex, setRateIndex] = useState(1);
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
 }, []);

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

 const seekFromClientX = (clientX: number) => {
  const bar = trackRef.current;
  if (!bar || effectiveDuration <= 0) return;
  const rect = bar.getBoundingClientRect();
  if (rect.width <= 0) return;
  const ratio = Math.min(1, Math.max(0, (clientX - rect.left) / rect.width));
  seekTo(ratio * effectiveDuration);
 };

 return (
  <div className={listeningBarClassName(sticky)}>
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
    }}
   />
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
    <Button
     type="button"
     size="icon-toolbar"
     variant={isPlaying ? "default" : "secondary"}
     aria-label={isPlaying ? t("audio.pause") : t("audio.play")}
     aria-pressed={isPlaying}
     onClick={togglePlayback}
    >
     {isPlaying ? (
      <Pause className="size-4" aria-hidden="true" />
     ) : (
      <Play className="size-4" aria-hidden="true" />
     )}
    </Button>
    <Button
     type="button"
     size="icon-toolbar"
     variant="ghost"
     aria-label={t("audio.rewind")}
     onClick={() => seekTo(currentTime - SEEK_STEP_SECONDS)}
    >
     <RotateCcw className="size-3.5" aria-hidden="true" />
    </Button>
    <div
     ref={trackRef}
     role="slider"
     tabIndex={0}
     aria-labelledby={labelId}
     aria-label={t("audio.seek")}
     aria-valuemin={0}
     aria-valuemax={Math.round(effectiveDuration)}
     aria-valuenow={Math.round(currentTime)}
     aria-valuetext={`${formatAudioClock(currentTime)} / ${formatAudioClock(effectiveDuration)}`}
     className="relative flex h-7 min-w-0 flex-1 cursor-pointer items-center touch-none select-none"
     onPointerDown={(event) => {
      event.currentTarget.setPointerCapture(event.pointerId);
      seekFromClientX(event.clientX);
     }}
     onPointerMove={(event) => {
      if (event.buttons !== 1) return;
      seekFromClientX(event.clientX);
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
     <div className="h-1.5 w-full overflow-hidden rounded-full bg-surface-muted">
      <div
       className="h-full rounded-full bg-primary transition-[width] duration-75"
       style={{ width: `${progressRatio * 100}%` }}
      />
     </div>
    </div>
    <Button
     type="button"
     size="icon-toolbar"
     variant="ghost"
     aria-label={t("audio.forward")}
     onClick={() => seekTo(currentTime + SEEK_STEP_SECONDS)}
    >
     <RotateCw className="size-3.5" aria-hidden="true" />
    </Button>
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
   </div>
   {hasError ? (
    <Typography variant="caption" tone="danger" role="alert">
     {t("audio.loadError")}
    </Typography>
   ) : null}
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

/**
 * One sticky bar for a lesson's text: the recording of the part being read, or the reader's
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
 const t = useTranslations("BusinessChinese");
 const [playingSourceId, setPlayingSourceId] = useState("");
 const current =
  sources.find((source) => source.id === (playingSourceId || activeSourceId)) ?? sources[0];
 if (!current) return null;

 const picker = (
  <Select
   value={current.id}
   onValueChange={(sourceId) => {
    setPlayingSourceId("");
    onSelectSource(sourceId);
   }}
  >
   <SelectTrigger
    size="compact"
    variant="outline"
    aria-label={t("audio.tracksLabel")}
    className="min-w-0 max-w-full"
   >
    <SelectValue />
   </SelectTrigger>
   <SelectContent position="popper" align="start">
    {sources.map((source) => (
     <SelectItem key={source.id} value={source.id}>
      {`${source.label} · ${source.audio ? t("audio.recordingSource") : t("audio.readAloudSource")}`}
     </SelectItem>
    ))}
   </SelectContent>
  </Select>
 );

 if (current.audio) {
  return (
   <LessonAudioPlayer
    key={current.audio.src}
    audio={current.audio}
    sticky={sticky}
    trackPicker={picker}
    onPlayingChange={(playing) => setPlayingSourceId(playing ? current.id : "")}
   />
  );
 }

 return (
  <div className={listeningBarClassName(sticky)}>
   <div className="flex min-w-0 flex-wrap items-center justify-between gap-2">
    <div className="flex min-w-0 flex-1 items-center gap-1.5">
     <Volume2 className="size-3.5 shrink-0 text-primary" aria-hidden="true" />
     {picker}
    </div>
    <Typography variant="caption" tone="muted" className="shrink-0">
     {t("audio.noRecording")}
    </Typography>
   </div>
   <div className="flex min-w-0 items-center gap-1.5">{readAloudControls}</div>
  </div>
 );
}
