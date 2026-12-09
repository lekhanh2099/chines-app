"use client";

import { useCallback, useMemo } from "react";
import { useFormatter, useTranslations } from "next-intl";

import { Button } from "@/components/ui/actions/button";
import { Typography } from "@/components/ui/display/typography";

import { useDesktopLayout } from "../hooks/useDesktopLayout";
import { useEchoPractice } from "../hooks/useEchoPractice";
import { useEchoShortcuts } from "../hooks/useEchoShortcuts";
import type { PracticeRange } from "../model/practice-review";
import { formatTimestampMs } from "../model/time-format";
import type { TranscriptSegment } from "../model/youtube-transcript.schemas";
import { ActionDivider, KeyHint, PracticeTracks, TakeButtons } from "./EchoPracticeControls";

const MS_PER_SECOND = 1000;
const MIN_RANGE_WIDTH_PERCENT = 1;

type FreePracticeProps = {
 /** The marked stretch, once both marks are set in order. */
 range?: PracticeRange;
 /** -1 while a mark is not set. */
 startMs: number;
 endMs: number;
 durationMs: number;
 isVideoPlaying: boolean;
 shortcutsEnabled: boolean;
 pauseVideo: () => void;
 playVideo: () => void;
 playRange: (startMs: number, endMs: number, onAutoStop?: () => void) => void;
 cancelAutoStop: () => void;
 onMarkStart: () => void;
 onMarkEnd: () => void;
};

/** Where the marked stretch sits on the whole video. */
function RangeTimelineBar({ range, durationMs }: { range?: PracticeRange; durationMs: number }) {
 const left = range && durationMs > 0 ? (range.startMs / durationMs) * 100 : 0;
 const width =
  range && durationMs > 0
   ? Math.max(MIN_RANGE_WIDTH_PERCENT, ((range.endMs - range.startMs) / durationMs) * 100)
   : 0;
 return (
  <div
   aria-hidden="true"
   className="relative h-7 min-w-0 overflow-hidden rounded-md bg-border-subtle"
  >
   {width > 0 ? (
    <span
     className="absolute inset-y-0 rounded-md border border-primary bg-accent-subtle"
     style={{ left: `${left}%`, width: `${width}%` }}
    />
   ) : null}
  </div>
 );
}

function FreePracticeBody({
 range,
 startMs,
 endMs,
 durationMs,
 isVideoPlaying,
 shortcutsEnabled,
 pauseVideo,
 playVideo,
 playRange,
 cancelAutoStop,
 onMarkStart,
 onMarkEnd,
}: FreePracticeProps) {
 const t = useTranslations("YoutubeShadowing");
 const format = useFormatter();
 const isDesktop = useDesktopLayout();
 const buttonSize = isDesktop ? "toolbar" : "touch";

 // The marked stretch plays the part of one sentence in the listen, speak, compare loop.
 const rangeStartMs = range?.startMs ?? -1;
 const rangeEndMs = range?.endMs ?? -1;
 const segments = useMemo<TranscriptSegment[]>(
  () =>
   rangeStartMs >= 0 && rangeEndMs > rangeStartMs
    ? [{ startMs: rangeStartMs, endMs: rangeEndMs, text: "—" }]
    : [],
  [rangeEndMs, rangeStartMs],
 );
 const playSegment = useCallback(
  (_index: number, onAutoStop?: () => void) => {
   if (rangeEndMs > rangeStartMs && rangeStartMs >= 0) {
    playRange(rangeStartMs, rangeEndMs, onAutoStop);
   }
  },
  [playRange, rangeEndMs, rangeStartMs],
 );
 const echo = useEchoPractice({
  segments,
  isTimed: true,
  initialIndex: 0,
  pauseVideo,
  playVideo,
  playSegment,
  cancelAutoStop,
  onRate: () => 0,
 });

 const listen = range ? echo.listen : isVideoPlaying ? pauseVideo : playVideo;
 useEchoShortcuts(shortcutsEnabled, {
  listen,
  toggleRecording: () => void echo.toggleRecording(),
  compare: echo.compare,
  toggleLoop: echo.toggleLoop,
  previous: () => undefined,
  next: () => undefined,
  rate: () => undefined,
  markStart: onMarkStart,
  markEnd: onMarkEnd,
 });

 const rangeText = range
  ? t("freePractice.range", {
     start: formatTimestampMs(range.startMs),
     end: formatTimestampMs(range.endMs),
     seconds: t("echo.seconds", {
      value: format.number((range.endMs - range.startMs) / MS_PER_SECOND, {
       minimumFractionDigits: 1,
       maximumFractionDigits: 1,
      }),
     }),
    })
  : startMs >= 0 && endMs >= 0
    ? t("freePractice.rangeInvalid")
    : startMs >= 0
      ? t("freePractice.startOnly", { time: formatTimestampMs(startMs) })
      : t("freePractice.hintShort");

 return (
  <div className="grid min-w-0 gap-2.5">
   <div className="flex min-w-0 flex-wrap items-center gap-x-3 gap-y-1">
    <Typography as="h2" variant="label">
     {t("freePractice.title")}
    </Typography>
    <Typography as="p" variant="bodySmall" tone="muted" aria-live="polite">
     {rangeText}
    </Typography>
   </div>
   <PracticeTracks
    echo={echo}
    isVideoPlaying={isVideoPlaying}
    listenLabel={t("freePractice.playRange")}
    showVideoSeconds={range !== undefined}
    videoBar={() => <RangeTimelineBar range={range} durationMs={durationMs} />}
   />
   <div className="grid min-w-0 gap-2 lg:flex lg:items-center lg:justify-between lg:gap-3">
    <div className="grid min-w-0 gap-2 lg:flex lg:flex-wrap lg:items-center">
     <div className="grid min-w-0 grid-cols-3 gap-2 lg:flex">
      <Button type="button" variant="outline" size={buttonSize} onClick={onMarkStart}>
       {t("freePractice.markStart")}
       {isDesktop ? <KeyHint>[</KeyHint> : null}
      </Button>
      <Button type="button" variant="outline" size={buttonSize} onClick={onMarkEnd}>
       {t("freePractice.markEnd")}
       {isDesktop ? <KeyHint>]</KeyHint> : null}
      </Button>
      <Button
       type="button"
       variant={echo.loopEnabled ? "active" : "outline"}
       size={buttonSize}
       aria-pressed={echo.loopEnabled}
       disabled={!range}
       onClick={echo.toggleLoop}
      >
       {t("freePractice.loop")}
       {isDesktop ? <KeyHint>L</KeyHint> : null}
      </Button>
     </div>
     <ActionDivider />
     <div className="grid min-w-0 grid-cols-2 gap-2 lg:flex">
      <TakeButtons echo={echo} buttonSize={buttonSize} />
     </div>
    </div>
    {isDesktop ? (
     <Typography
      as="p"
      variant="caption"
      tone="muted"
      className="hidden shrink-0 items-center gap-1 whitespace-nowrap @6xl:flex"
     >
      <KeyHint>Space</KeyHint> {t("hints.playRange")}
     </Typography>
    ) : null}
   </div>
  </div>
 );
}

/**
 * Practice for a video that has no sentences yet: the learner marks a stretch while watching,
 * then listens to it, records, and compares, the same loop as a sentence.
 */
export function FreePracticeControls(props: FreePracticeProps) {
 // A new stretch starts with no take, as a new sentence does.
 const rangeKey = props.range ? `${props.range.startMs}-${props.range.endMs}` : "none";
 return <FreePracticeBody key={rangeKey} {...props} />;
}
