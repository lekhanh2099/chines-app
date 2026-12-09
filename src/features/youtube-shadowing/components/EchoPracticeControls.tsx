"use client";

import type { ReactNode } from "react";
import { ChevronLeft, Pause, Play, Square } from "lucide-react";
import { useFormatter, useTranslations } from "next-intl";

import { Button } from "@/components/ui/actions/button";
import { Typography } from "@/components/ui/display/typography";
import { Card } from "@/components/ui/layout/card";
import { Separator } from "@/components/ui/layout/separator";

import { useDesktopLayout } from "../hooks/useDesktopLayout";
import { echoPlaybackSchema, type useEchoPractice } from "../hooks/useEchoPractice";
import { useEchoShortcuts } from "../hooks/useEchoShortcuts";
import {
 echoRatingSchema,
 echoStepSchema,
 type EchoRating,
 type EchoStep,
} from "../model/echo-practice";
import { formatDurationSeconds } from "../model/time-format";
import type { TranscriptSegment } from "../model/youtube-transcript.schemas";

type EchoPracticeController = ReturnType<typeof useEchoPractice>;

const STEP_ORDER = [
 echoStepSchema.enum.listen,
 echoStepSchema.enum.speak,
 echoStepSchema.enum.compare,
 echoStepSchema.enum.rate,
];

export function KeyHint({ children }: { children: string }) {
 return (
  <kbd className="inline-flex h-5 min-w-5 items-center justify-center rounded-md border border-current/25 px-1.5 font-sans text-[0.6875rem] leading-none font-medium opacity-70">
   {children}
  </kbd>
 );
}

function percent(part: number, whole: number) {
 if (whole <= 0) return "100%";
 return `${Math.min(100, Math.max(4, (part / whole) * 100))}%`;
}

function EchoStepList({ step }: { step: EchoStep }) {
 const t = useTranslations("YoutubeShadowing");
 const stepPosition = STEP_ORDER.indexOf(step);
 return (
  <ol className="grid min-w-0 grid-cols-2 gap-x-3 gap-y-1 lg:flex lg:gap-6">
   {STEP_ORDER.map((item, index) => {
    const isCurrent = index === stepPosition;
    const isDone = index < stepPosition;
    return (
     <li
      key={item}
      aria-current={isCurrent ? "step" : undefined}
      className="flex min-w-0 items-center gap-2"
     >
      <span
       aria-hidden="true"
       className={
        isCurrent
         ? "size-3 shrink-0 rounded-full bg-primary lg:size-3.5"
         : isDone
           ? "size-3 shrink-0 rounded-full bg-success lg:size-3.5"
           : "size-3 shrink-0 rounded-full border border-border-strong lg:size-3.5"
       }
      />
      <Typography
       as="span"
       variant="bodySmall"
       tone={isCurrent ? "default" : "muted"}
       weight={isCurrent ? "bold" : undefined}
      >
       {t(`echo.steps.${item}`, { number: index + 1 })}
      </Typography>
     </li>
    );
   })}
  </ol>
 );
}

/** The word boxes of the video's sentence, laid out on the sentence's own time scale. */
function SentenceWordBar({
 segment,
 widthPercent,
}: {
 segment: TranscriptSegment;
 widthPercent: string;
}) {
 const sentenceMs = Math.max(1, segment.endMs - segment.startMs);
 return (
  <div
   className="relative h-7 min-w-0 overflow-hidden rounded-md bg-accent-subtle"
   style={{ width: widthPercent }}
  >
   {(segment.wordTimings ?? []).map((word) => (
    <span
     key={`${word.startIndex}-${word.startMs}`}
     lang="zh-CN"
     className="absolute inset-y-0 flex items-center overflow-hidden border-l border-primary/30 pl-1 text-xs whitespace-nowrap text-accent-text"
     style={{
      left: `${((word.startMs - segment.startMs) / sentenceMs) * 100}%`,
      width: `${((word.endMs - word.startMs) / sentenceMs) * 100}%`,
     }}
    >
     {segment.text.slice(word.startIndex, word.endIndex)}
    </span>
   ))}
  </div>
 );
}

/**
 * The two rows that are compared: what the video says and what the learner recorded.
 * `videoBar` draws the video row; the learner row is the same for every kind of practice.
 */
export function PracticeTracks({
 echo,
 isVideoPlaying,
 listenLabel,
 videoBar,
 showVideoSeconds,
}: {
 echo: EchoPracticeController;
 isVideoPlaying: boolean;
 listenLabel: string;
 videoBar: (longestSeconds: number) => ReactNode;
 showVideoSeconds: boolean;
}) {
 const t = useTranslations("YoutubeShadowing");
 const format = useFormatter();
 const seconds = (value: number) =>
  t("echo.seconds", {
   value: format.number(value, { minimumFractionDigits: 1, maximumFractionDigits: 1 }),
  });
 const { currentTake: take, modelSeconds, isRecording } = echo;
 const recorderErrorCode = echo.recorderError ?? "";
 const isPlayingTake = echo.playback === echoPlaybackSchema.enum.learner;
 const isPausable = isVideoPlaying && !isPlayingTake;
 const micBlocked =
  recorderErrorCode === "permission-denied" || recorderErrorCode === "unsupported";
 const longestSeconds = Math.max(modelSeconds, take?.speechSeconds ?? 0);

 return (
  <>
   <Card variant="subtle" padding="sm" className="grid min-w-0 gap-2">
    <div className="grid min-h-10 min-w-0 grid-cols-[2.75rem_auto_minmax(0,1fr)_3.5rem] items-center gap-2 lg:grid-cols-[3rem_auto_minmax(0,1fr)_4rem] lg:gap-3">
     <Typography as="span" variant="label">
      {t("echo.videoTrack")}
     </Typography>
     <Button
      type="button"
      size="icon-round"
      aria-label={isPausable ? t("echo.pauseVideo") : listenLabel}
      onClick={isPausable ? echo.stopPlayback : echo.listen}
     >
      {isPausable ? <Pause aria-hidden="true" /> : <Play aria-hidden="true" />}
     </Button>
     {videoBar(longestSeconds)}
     <Typography as="span" variant="caption" tone="muted" align="right" className="tabular-nums">
      {showVideoSeconds ? seconds(modelSeconds) : ""}
     </Typography>
    </div>

    <Separator />

    <div className="grid min-h-10 min-w-0 grid-cols-[2.75rem_auto_minmax(0,1fr)_3.5rem] items-center gap-2 lg:grid-cols-[3rem_auto_minmax(0,1fr)_4rem] lg:gap-3">
     <Typography as="span" variant="label">
      {t("echo.learnerTrack")}
     </Typography>
     <Button
      type="button"
      variant="outline"
      size="icon-round"
      disabled={!take || isRecording}
      aria-label={isPlayingTake ? t("echo.stopTake") : t("echo.playTake")}
      onClick={isPlayingTake ? echo.stopPlayback : echo.playTake}
     >
      {isPlayingTake ? <Square aria-hidden="true" /> : <Play aria-hidden="true" />}
     </Button>
     {isRecording ? (
      <Typography as="span" variant="caption" tone="danger" className="flex items-center gap-2">
       <span aria-hidden="true" className="size-2 shrink-0 animate-pulse rounded-full bg-danger" />
       {t("status.recording", { duration: formatDurationSeconds(echo.recordingSeconds) })}
      </Typography>
     ) : take ? (
      <div
       aria-hidden="true"
       className="flex h-8 min-w-0 items-center gap-px overflow-hidden"
       style={{ width: percent(take.speechSeconds, longestSeconds) }}
      >
       {take.peaks.map((peak, index) => (
        <span
         key={index}
         className="min-w-0 flex-1 rounded-full bg-info"
         style={{ height: `${Math.max(6, peak * 100)}%` }}
        />
       ))}
      </div>
     ) : (
      <Typography as="span" variant="caption" tone="muted" clamp="one">
       {micBlocked ? t("echo.micOptional") : t("echo.noTakeYet")}
      </Typography>
     )}
     <Typography as="span" variant="caption" tone="muted" align="right" className="tabular-nums">
      {take && !isRecording && take.speechSeconds > 0 ? seconds(take.speechSeconds) : ""}
     </Typography>
    </div>

    {recorderErrorCode === "permission-denied" ? (
     <div className="flex min-w-0 flex-wrap items-center gap-2" aria-live="polite">
      <Typography as="p" variant="bodySmall" tone="danger" role="alert" className="min-w-0 flex-1">
       {t("echo.micDenied")}
      </Typography>
      <Button
       type="button"
       variant="outline"
       size="touch"
       onClick={() => void echo.toggleRecording()}
      >
       {t("echo.allowMic")}
      </Button>
     </div>
    ) : recorderErrorCode === "unsupported" ? (
     <Typography as="p" variant="bodySmall" tone="danger" role="alert">
      {t("recorderErrors.unsupported")}
     </Typography>
    ) : recorderErrorCode === "recording-failed" ? (
     <Typography as="p" variant="bodySmall" tone="danger" role="alert">
      {t("recorderErrors.recordingFailed")}
     </Typography>
    ) : null}
   </Card>
   {isPlayingTake && take ? (
    <audio
     hidden
     autoPlay
     src={take.url}
     onEnded={echo.finishTakePlayback}
     onError={echo.finishTakePlayback}
    />
   ) : null}
  </>
 );
}

/** Record, then listen to the video and the take back to back; shared with free practice. */
export function TakeButtons({
 echo,
 buttonSize,
}: {
 echo: EchoPracticeController;
 buttonSize: "toolbar" | "touch";
}) {
 const t = useTranslations("YoutubeShadowing");
 const showKeys = buttonSize === "toolbar";
 const { currentTake: take, isRecording, isRequestingMic } = echo;
 return (
  <>
   <Button
    type="button"
    variant={isRecording ? "destructive" : "outline"}
    size={buttonSize}
    aria-pressed={isRecording}
    disabled={isRequestingMic || echo.recorderError === "unsupported" || !echo.currentSegment}
    onClick={() => void echo.toggleRecording()}
   >
    {isRecording ? (
     <Square data-icon="inline-start" aria-hidden="true" />
    ) : (
     <span aria-hidden="true" className="size-2.5 shrink-0 rounded-full bg-danger" />
    )}
    {isRequestingMic
     ? t("controls.requestingMic")
     : isRecording
       ? t("echo.stopRecording")
       : take
         ? t("echo.recordAgain")
         : t("echo.record")}
    {showKeys ? <KeyHint>R</KeyHint> : null}
   </Button>
   <Button
    type="button"
    variant="outline"
    size={buttonSize}
    disabled={!take || isRecording}
    onClick={echo.compare}
   >
    {t("echo.compare")}
    {showKeys ? <KeyHint>C</KeyHint> : null}
   </Button>
  </>
 );
}

/** The thin rule between the practice buttons and the rating buttons on a wide screen. */
export function ActionDivider() {
 return <span aria-hidden="true" className="hidden h-6 w-px shrink-0 bg-border-default lg:block" />;
}

function EchoRatingButtons({
 currentRating,
 buttonSize,
 onRate,
}: {
 currentRating?: EchoRating;
 buttonSize: "toolbar" | "touch";
 onRate: (rating: EchoRating) => void;
}) {
 const t = useTranslations("YoutubeShadowing");
 const showKeys = buttonSize === "toolbar";
 return (
  <div
   role="group"
   aria-label={t("echo.rateAria")}
   className="grid min-w-0 grid-cols-[1fr_1fr_1.3fr] gap-2 lg:flex"
  >
   <Button
    type="button"
    variant={currentRating === echoRatingSchema.enum.again ? "active" : "outline"}
    size={buttonSize}
    aria-pressed={currentRating === echoRatingSchema.enum.again}
    onClick={() => onRate(echoRatingSchema.enum.again)}
   >
    <span aria-hidden="true" className="size-2 shrink-0 rounded-full bg-danger" />
    {t("echo.ratings.again")}
    {showKeys ? <KeyHint>1</KeyHint> : null}
   </Button>
   <Button
    type="button"
    variant={currentRating === echoRatingSchema.enum.ok ? "active" : "outline"}
    size={buttonSize}
    aria-pressed={currentRating === echoRatingSchema.enum.ok}
    onClick={() => onRate(echoRatingSchema.enum.ok)}
   >
    <span aria-hidden="true" className="size-2 shrink-0 rounded-full bg-warning" />
    {t("echo.ratings.ok")}
    {showKeys ? <KeyHint>2</KeyHint> : null}
   </Button>
   <Button
    type="button"
    variant="default"
    size={buttonSize}
    aria-pressed={currentRating === echoRatingSchema.enum.good}
    onClick={() => onRate(echoRatingSchema.enum.good)}
   >
    {t("echo.ratings.good")}
    {showKeys ? <KeyHint>3</KeyHint> : null}
   </Button>
  </div>
 );
}

const NO_ACTION = () => undefined;

export function EchoPracticeControls({
 echo,
 segment,
 isTimed,
 isVideoPlaying,
 currentRating,
 shortcutsEnabled,
}: {
 echo: EchoPracticeController;
 segment: TranscriptSegment;
 isTimed: boolean;
 isVideoPlaying: boolean;
 currentRating?: EchoRating;
 shortcutsEnabled: boolean;
}) {
 const t = useTranslations("YoutubeShadowing");
 const isDesktop = useDesktopLayout();
 const buttonSize = isDesktop ? "toolbar" : "touch";
 useEchoShortcuts(shortcutsEnabled, {
  listen: echo.listen,
  toggleRecording: () => void echo.toggleRecording(),
  compare: echo.compare,
  toggleLoop: echo.toggleLoop,
  previous: echo.previous,
  next: echo.next,
  rate: echo.rate,
  markStart: NO_ACTION,
  markEnd: NO_ACTION,
 });

 return (
  <div className="grid min-w-0 gap-2.5">
   <EchoStepList step={echo.step} />
   <PracticeTracks
    echo={echo}
    isVideoPlaying={isVideoPlaying}
    listenLabel={t("echo.listenSentence")}
    showVideoSeconds={isTimed}
    videoBar={(longestSeconds) =>
     isTimed ? (
      <SentenceWordBar
       segment={segment}
       widthPercent={percent(echo.modelSeconds, longestSeconds)}
      />
     ) : (
      <Typography as="span" variant="caption" tone="muted" clamp="one">
       {t("echo.untimedTrack")}
      </Typography>
     )
    }
   />
   <div className="grid min-w-0 gap-2 lg:flex lg:items-center lg:justify-between lg:gap-3">
    <div className="grid min-w-0 gap-2 lg:flex lg:flex-wrap lg:items-center">
     <div
      className={
       isTimed
        ? "grid min-w-0 grid-cols-[2.75rem_repeat(3,minmax(0,1fr))] gap-2 lg:flex"
        : "grid min-w-0 grid-cols-[2.75rem_repeat(2,minmax(0,1fr))] gap-2 lg:flex"
      }
     >
      <Button
       type="button"
       variant="outline"
       size={isDesktop ? "icon-toolbar" : "icon"}
       disabled={echo.currentIndex <= 0}
       aria-label={t("dictationMode.previousSentence")}
       onClick={echo.previous}
      >
       <ChevronLeft aria-hidden="true" />
      </Button>
      <TakeButtons echo={echo} buttonSize={buttonSize} />
      {isTimed ? (
       <Button
        type="button"
        variant={echo.loopEnabled ? "active" : "outline"}
        size={buttonSize}
        aria-pressed={echo.loopEnabled}
        onClick={echo.toggleLoop}
       >
        {t("echo.loop")}
        {isDesktop ? <KeyHint>L</KeyHint> : null}
       </Button>
      ) : null}
     </div>
     <ActionDivider />
     <EchoRatingButtons currentRating={currentRating} buttonSize={buttonSize} onRate={echo.rate} />
    </div>
    {isDesktop ? (
     <Typography
      as="p"
      variant="caption"
      tone="muted"
      className="hidden shrink-0 items-center gap-1 whitespace-nowrap @6xl:flex"
     >
      <KeyHint>Space</KeyHint> {t("echo.hints.listen")} ·<KeyHint>←</KeyHint>
      <KeyHint>→</KeyHint> {t("echo.hints.navigate")}
     </Typography>
    ) : null}
   </div>
  </div>
 );
}
