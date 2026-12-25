"use client";

import { useSelector } from "@tanstack/react-store";
import { useTranslations } from "next-intl";
import { useState, type KeyboardEvent, type PointerEvent } from "react";

import { Typography } from "@/components/ui/display/typography";
import { cn } from "@/lib/utils";

import { listeningPlayer } from "../../runtime/listening-player";
import { listeningPlayerStore } from "../../runtime/listening-player-store";
import { formatTrackTime } from "../library/listening-time";
import { PlaybackError } from "./TrackCaption";

const SEEK_STEP_SECONDS = 5;
/** Steps of the thin line: about one pixel on a phone. */
const LINE_STEPS = 400;

function playedRatio(positionSec: number, durationSec: number) {
 return durationSec > 0 ? Math.min(1, Math.max(0, positionSec / durationSec)) : 0;
}

/** Where the finger or the mouse is on the rail, from 0 to 1. */
function pointerRatio(event: PointerEvent<HTMLDivElement>) {
 const { left, width } = event.currentTarget.getBoundingClientRect();
 return playedRatio(event.clientX - left, width);
}

/** How far the track is, as a line that only shows it. */
export function ProgressLine({ className }: { className: string }) {
 const step = useSelector(listeningPlayerStore, (state) =>
  Math.round(playedRatio(state.positionSec, state.durationSec) * LINE_STEPS),
 );
 return (
  <div aria-hidden="true" className={cn("overflow-hidden bg-border-default", className)}>
   <div
    className="h-full rounded-full bg-primary"
    style={{ transform: `translateX(${(step / LINE_STEPS - 1) * 100}%)` }}
   />
  </div>
 );
}

function Clock({ seconds, className }: { seconds: number; className: string }) {
 return (
  <Typography
   as="span"
   variant="caption"
   tone="secondary"
   weight="normal"
   leading="snug"
   className={cn("tabular-nums", className)}
  >
   {formatTrackTime(seconds)}
  </Typography>
 );
}

/**
 * The seek slider with the time that was played and the length: below the slider, or beside it in a
 * container from 56rem. Dragging moves only what is shown and seeks once, on release, because every
 * jump loads another part of the recording.
 */
export function PlaybackPosition() {
 const t = useTranslations("PassiveListening.player");
 const hasError = useSelector(listeningPlayerStore, (state) => state.hasError);
 // Whole seconds, so that the slider renders again once a second and not with every event.
 const playedSec = useSelector(listeningPlayerStore, (state) => Math.floor(state.positionSec));
 const durationSec = useSelector(listeningPlayerStore, (state) => state.durationSec);
 const [draggedRatio, setDraggedRatio] = useState<number>();

 const ratio = draggedRatio ?? playedRatio(playedSec, durationSec);
 const shownSec = draggedRatio === undefined ? playedSec : draggedRatio * durationSec;

 const seekByKey = (event: KeyboardEvent<HTMLDivElement>) => {
  if (event.shiftKey || event.ctrlKey || event.altKey || event.metaKey) return;
  const { positionSec } = listeningPlayerStore.state;
  const targetSec = new Map([
   ["ArrowLeft", positionSec - SEEK_STEP_SECONDS],
   ["ArrowDown", positionSec - SEEK_STEP_SECONDS],
   ["ArrowRight", positionSec + SEEK_STEP_SECONDS],
   ["ArrowUp", positionSec + SEEK_STEP_SECONDS],
   ["Home", 0],
   ["End", durationSec],
  ]).get(event.key);
  if (targetSec === undefined) return;
  event.preventDefault();
  listeningPlayer.seekTo(Math.min(durationSec, Math.max(0, targetSec)));
 };

 if (hasError) {
  return (
   <div className="grid min-h-15 min-w-0 flex-1 content-center">
    <PlaybackError />
   </div>
  );
 }

 return (
  <div className="grid min-w-0 flex-1 grid-cols-2 @4xl:flex @4xl:items-center @4xl:gap-3.5">
   <div
    role="slider"
    tabIndex={0}
    aria-label={t("seek")}
    aria-valuemin={0}
    aria-valuemax={Math.round(durationSec)}
    aria-valuenow={Math.round(shownSec)}
    aria-valuetext={t("seekValue", {
     current: formatTrackTime(shownSec),
     total: formatTrackTime(durationSec),
    })}
    // Above the rail the finger has more room than below it, where the times stand.
    className="group/seek col-span-2 flex h-11 min-w-0 cursor-pointer touch-none items-end pb-2.5 outline-none select-none @4xl:order-2 @4xl:flex-1 @4xl:items-center @4xl:pb-0"
    onPointerDown={(event) => {
     if (event.button !== 0 || durationSec <= 0) return;
     event.currentTarget.setPointerCapture(event.pointerId);
     setDraggedRatio(pointerRatio(event));
    }}
    onPointerMove={(event) => {
     if (draggedRatio !== undefined) setDraggedRatio(pointerRatio(event));
    }}
    onPointerUp={(event) => {
     if (draggedRatio === undefined) return;
     listeningPlayer.seekTo(pointerRatio(event) * durationSec);
     setDraggedRatio(undefined);
    }}
    onPointerCancel={() => setDraggedRatio(undefined)}
    onKeyDown={seekByKey}
   >
    <div className="relative h-1.25 w-full rounded-full bg-border-default @4xl:h-1">
     <div className="h-full rounded-full bg-primary" style={{ width: `${ratio * 100}%` }} />
     <span
      className="absolute top-1/2 size-3 -translate-1/2 rounded-full bg-primary outline-offset-2 outline-primary group-focus-visible/seek:outline-2"
      style={{ left: `${ratio * 100}%` }}
     />
    </div>
   </div>
   <Clock seconds={shownSec} className="@4xl:order-1" />
   <Clock seconds={durationSec} className="justify-self-end @4xl:order-3" />
  </div>
 );
}
