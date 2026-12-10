"use client";

import { useEffect, useId, useRef, useState } from "react";
import { Headphones, Pause, Play, RotateCcw, RotateCw, Square } from "lucide-react";
import { useTranslations } from "next-intl";
import { Button } from "@/components/ui/actions/button";
import { Typography } from "@/components/ui/display/typography";
import type { TextbookLesson } from "@/features/hanzihome/static-json/textbook-catalog";
import { cn } from "@/lib/utils";

type LessonAudioTrack = NonNullable<TextbookLesson["sections"][number]["audio"]>;
type LessonAudioCue = NonNullable<TextbookLesson["sections"][number]["blocks"][number]["audioCue"]>;

const PLAYBACK_RATES: readonly number[] = [0.75, 1, 1.25, 1.5];

const activeStopCallbacks = new Set<() => void>();
const sharedCueAudioBySrc = new Map<string, HTMLAudioElement>();

function pauseOtherAudio(except?: () => void) {
 for (const stop of activeStopCallbacks) {
  if (stop !== except) stop();
 }
}

function formatAudioClock(seconds: number) {
 if (!Number.isFinite(seconds) || seconds < 0) return "0:00";
 const totalSeconds = Math.floor(seconds);
 const minutes = Math.floor(totalSeconds / 60);
 const remainder = totalSeconds % 60;
 return `${minutes}:${remainder < 10 ? "0" : ""}${remainder}`;
}

function getSharedCueAudio(src: string): HTMLAudioElement | null {
 if (typeof Audio === "undefined") return null;
 const existing = sharedCueAudioBySrc.get(src);
 if (existing) return existing;
 const created = new Audio(src);
 created.preload = "auto";
 sharedCueAudioBySrc.set(src, created);
 return created;
}

export function LessonAudioPlayer({
 audio,
 sticky = true,
 embedded = false,
}: {
 audio: LessonAudioTrack;
 sticky?: boolean;
 embedded?: boolean;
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
  activeStopCallbacks.add(stop);
  return () => {
   activeStopCallbacks.delete(stop);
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
  pauseOtherAudio(stopRef.current);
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
  <div
   className={cn(
    "grid min-w-0 gap-2",
    !embedded && "rounded-lg border border-border-subtle bg-surface px-3 py-2",
    sticky && !embedded && "sticky top-0 z-20",
   )}
  >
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
    onEnded={() => setIsPlaying(false)}
    onPause={() => setIsPlaying(false)}
    onPlay={() => setIsPlaying(true)}
    onError={() => {
     setIsPlaying(false);
     setHasError(true);
    }}
   />
   <div className="flex min-w-0 flex-wrap items-center justify-between gap-2">
    <div className="flex min-w-0 items-center gap-1.5">
     <Headphones className="size-3.5 shrink-0 text-primary" aria-hidden="true" />
     <Typography id={labelId} variant="caption" tone="secondary" weight="semibold" clamp="one">
      {audio.label ?? t("audio.defaultLabel")}
     </Typography>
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
     onClick={() => seekTo(currentTime - 5)}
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
       seekTo(currentTime - 5);
      } else if (event.key === "ArrowRight") {
       event.preventDefault();
       seekTo(currentTime + 5);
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
     onClick={() => seekTo(currentTime + 5)}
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
  </div>
 );
}

export function AudioCueButton({
 cue,
 compact = false,
}: {
 cue: LessonAudioCue;
 compact?: boolean;
}) {
 const t = useTranslations("BusinessChinese");
 const [isPlaying, setIsPlaying] = useState(false);
 const isPlayingRef = useRef(false);
 const stopRef = useRef<() => void>(() => {});

 useEffect(() => {
  const stop = () => {
   if (!isPlayingRef.current) return;
   const element = sharedCueAudioBySrc.get(cue.src);
   if (element && !element.paused) {
    element.pause();
   }
   isPlayingRef.current = false;
   setIsPlaying(false);
  };
  stopRef.current = stop;
  activeStopCallbacks.add(stop);
  return () => {
   activeStopCallbacks.delete(stop);
   stop();
  };
 }, [cue.src]);

 const handleToggle = () => {
  const element = getSharedCueAudio(cue.src);
  if (!element) return;

  if (isPlayingRef.current) {
   element.pause();
   isPlayingRef.current = false;
   setIsPlaying(false);
   return;
  }

  pauseOtherAudio(stopRef.current);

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

 const buttonLabel = isPlaying ? t("audio.stopCue") : (cue.label ?? t("audio.playCue"));

 return (
  <Button
   type="button"
   size="compact"
   variant={isPlaying ? "default" : "outline"}
   aria-pressed={isPlaying}
   aria-label={buttonLabel}
   onClick={handleToggle}
  >
   {isPlaying ? (
    <Square className="size-3" aria-hidden="true" />
   ) : (
    <Headphones className="size-3.5" aria-hidden="true" />
   )}
   {!compact || cue.label ? <span>{buttonLabel}</span> : null}
  </Button>
 );
}

export function LessonAudioTrackPicker({
 tracks,
 sticky = true,
}: {
 tracks: readonly LessonAudioTrack[];
 sticky?: boolean;
}) {
 const t = useTranslations("BusinessChinese");
 const [selectedIndex, setSelectedIndex] = useState(0);
 if (tracks.length === 0) return null;
 const activeTrack = tracks[selectedIndex] ?? tracks[0];
 if (!activeTrack) return null;

 if (tracks.length === 1) {
  return <LessonAudioPlayer audio={activeTrack} sticky={sticky} />;
 }

 return (
  <div
   className={cn(
    "grid min-w-0 gap-2 rounded-lg border border-border-subtle bg-surface p-2",
    sticky && "sticky top-0 z-20",
   )}
  >
   <div
    role="group"
    aria-label={t("audio.tracksLabel")}
    className="flex min-w-0 flex-wrap items-center gap-1.5"
   >
    {tracks.map((track, index) => (
     <Button
      key={`${track.src}:${index}`}
      type="button"
      size="compact"
      variant={selectedIndex === index ? "secondary" : "ghost"}
      aria-pressed={selectedIndex === index}
      onClick={() => setSelectedIndex(index)}
     >
      {track.label ?? t("audio.defaultLabel")}
     </Button>
    ))}
   </div>
   <LessonAudioPlayer key={activeTrack.src} audio={activeTrack} sticky={false} embedded />
  </div>
 );
}
