"use client";

import { ChevronLeft, ChevronRight, Mic, Pause, Play, Repeat, Square } from "lucide-react";
import { useFormatter, useTranslations } from "next-intl";

import { Button } from "@/components/ui/actions/button";
import { Badge } from "@/components/ui/display/badge";
import { Typography } from "@/components/ui/display/typography";
import { Card } from "@/components/ui/layout/card";
import { Separator } from "@/components/ui/layout/separator";

import { echoPlaybackSchema, type useEchoPractice } from "../hooks/useEchoPractice";
import { useEchoShortcuts } from "../hooks/useEchoShortcuts";
import {
 compareEchoPace,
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

function KeyHint({ children }: { children: string }) {
 return (
  <kbd className="font-sans">
   <Badge variant="default" size="sm" casing="natural">
    {children}
   </Badge>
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
  <ol className="grid min-w-0 grid-cols-2 gap-x-3 gap-y-1 sm:grid-cols-4">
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
         ? "size-3 shrink-0 rounded-full bg-primary"
         : isDone
           ? "size-3 shrink-0 rounded-full bg-success"
           : "size-3 shrink-0 rounded-full border border-border-strong"
       }
      />
      <Typography
       as="span"
       variant="caption"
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

function EchoTracks({
 echo,
 segment,
 isTimed,
 isVideoPlaying,
}: {
 echo: EchoPracticeController;
 segment: TranscriptSegment;
 isTimed: boolean;
 isVideoPlaying: boolean;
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
 const micBlocked =
  recorderErrorCode === "permission-denied" || recorderErrorCode === "unsupported";
 const longestSeconds = Math.max(modelSeconds, take?.speechSeconds ?? 0);
 const sentenceMs = Math.max(1, segment.endMs - segment.startMs);
 const pace =
  take && isTimed && take.speechSeconds > 0
   ? compareEchoPace(modelSeconds, take.speechSeconds)
   : undefined;

 return (
  <>
   <Card variant="subtle" padding="md" className="grid min-w-0 gap-3">
    <div className="grid min-w-0 grid-cols-[3.5rem_auto_minmax(0,1fr)_auto] items-center gap-3">
     <Typography as="span" variant="label">
      {t("echo.videoTrack")}
     </Typography>
     <Button
      type="button"
      size="icon-sm"
      aria-label={
       isVideoPlaying && !isPlayingTake ? t("echo.pauseVideo") : t("echo.listenSentence")
      }
      onClick={isVideoPlaying && !isPlayingTake ? echo.stopPlayback : echo.listen}
     >
      {isVideoPlaying && !isPlayingTake ? (
       <Pause aria-hidden="true" />
      ) : (
       <Play aria-hidden="true" />
      )}
     </Button>
     {isTimed ? (
      <div
       className="relative h-8 min-w-0 overflow-hidden rounded-md bg-accent-subtle"
       style={{ width: percent(modelSeconds, longestSeconds) }}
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
     ) : (
      <Typography as="span" variant="caption" tone="muted">
       {t("echo.untimedTrack")}
      </Typography>
     )}
     <Typography as="span" variant="caption" tone="muted" className="tabular-nums">
      {isTimed ? seconds(modelSeconds) : ""}
     </Typography>
    </div>

    <Separator />

    <div className="grid min-w-0 grid-cols-[3.5rem_auto_minmax(0,1fr)_auto] items-center gap-3">
     <Typography as="span" variant="label">
      {t("echo.learnerTrack")}
     </Typography>
     <Button
      type="button"
      variant="outline"
      size="icon-sm"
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
       className="flex h-8 min-w-0 items-center gap-px"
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
      <Typography as="span" variant="caption" tone="muted">
       {micBlocked ? "" : t("echo.noTakeYet")}
      </Typography>
     )}
     <Typography as="span" variant="caption" tone="muted" className="tabular-nums">
      {take && !isRecording && take.speechSeconds > 0 ? seconds(take.speechSeconds) : ""}
     </Typography>
    </div>

    <div aria-live="polite" className="grid min-w-0 gap-1">
     {recorderErrorCode === "permission-denied" ? (
      <div className="flex min-w-0 flex-wrap items-center gap-2">
       <Typography as="p" variant="bodySmall" tone="danger" role="alert" className="min-w-0 flex-1">
        {t("echo.micDenied")}
       </Typography>
       <Button
        type="button"
        variant="outline"
        size="toolbar"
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
     {micBlocked ? (
      <Typography as="p" variant="caption" tone="muted">
       {t("echo.micOptional")}
      </Typography>
     ) : isRecording ? (
      <Typography as="p" variant="caption" tone="muted">
       {t("echo.recordingHint")}
      </Typography>
     ) : take && pace ? (
      <Typography as="p" variant="caption" tone="secondary">
       {t(`echo.pace.${pace.pace}`, {
        attempt: take.attemptNumber,
        difference: seconds(pace.differenceSeconds),
       })}
      </Typography>
     ) : take ? (
      <Typography as="p" variant="caption" tone="secondary">
       {t("echo.takeReady", { attempt: take.attemptNumber })}
      </Typography>
     ) : !isTimed ? (
      <Typography as="p" variant="caption" tone="muted">
       {t("echo.untimedHint")}
      </Typography>
     ) : null}
    </div>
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

function EchoActionBar({
 echo,
 sentenceCount,
 isTimed,
}: {
 echo: EchoPracticeController;
 sentenceCount: number;
 isTimed: boolean;
}) {
 const t = useTranslations("YoutubeShadowing");
 const { currentTake: take, currentIndex: sentenceIndex, isRecording, isRequestingMic } = echo;
 return (
  <div className="flex min-w-0 flex-wrap items-center gap-2">
   <Button
    type="button"
    variant="outline"
    size="icon-toolbar"
    disabled={sentenceIndex <= 0}
    aria-label={t("dictationMode.previousSentence")}
    onClick={echo.previous}
   >
    <ChevronLeft aria-hidden="true" />
   </Button>
   <Button
    type="button"
    variant="outline"
    size="icon-toolbar"
    disabled={sentenceIndex >= sentenceCount - 1}
    aria-label={t("dictationMode.nextSentence")}
    onClick={echo.next}
   >
    <ChevronRight aria-hidden="true" />
   </Button>
   <Button
    type="button"
    variant="outline"
    size="toolbar"
    disabled={!take || isRecording}
    onClick={echo.compare}
   >
    {t("echo.compare")}
    <KeyHint>C</KeyHint>
   </Button>
   <Button
    type="button"
    variant={isRecording ? "destructive" : "outline"}
    size="toolbar"
    aria-pressed={isRecording}
    disabled={isRequestingMic || echo.recorderError === "unsupported"}
    onClick={() => void echo.toggleRecording()}
   >
    {isRecording ? (
     <Square data-icon="inline-start" aria-hidden="true" />
    ) : (
     <Mic data-icon="inline-start" aria-hidden="true" />
    )}
    {isRequestingMic
     ? t("controls.requestingMic")
     : isRecording
       ? t("echo.stopRecording")
       : take
         ? t("echo.recordAgain")
         : t("echo.record")}
    <KeyHint>R</KeyHint>
   </Button>
   {isTimed ? (
    <Button
     type="button"
     variant={echo.loopEnabled ? "active" : "outline"}
     size="toolbar"
     aria-pressed={echo.loopEnabled}
     onClick={echo.toggleLoop}
    >
     <Repeat data-icon="inline-start" aria-hidden="true" />
     {t("echo.loop")}
     <KeyHint>L</KeyHint>
    </Button>
   ) : null}
  </div>
 );
}

function EchoRatingButtons({
 currentRating,
 onRate,
}: {
 currentRating?: EchoRating;
 onRate: (rating: EchoRating) => void;
}) {
 const t = useTranslations("YoutubeShadowing");
 return (
  <div
   role="group"
   aria-label={t("echo.rateAria")}
   className="grid min-w-0 flex-1 grid-cols-3 gap-2 sm:flex sm:flex-none"
  >
   <Button
    type="button"
    variant={currentRating === echoRatingSchema.enum.again ? "active" : "outline"}
    size="toolbar"
    aria-pressed={currentRating === echoRatingSchema.enum.again}
    onClick={() => onRate(echoRatingSchema.enum.again)}
   >
    <span aria-hidden="true" className="size-2 shrink-0 rounded-full bg-danger" />
    {t("echo.ratings.again")}
    <KeyHint>1</KeyHint>
   </Button>
   <Button
    type="button"
    variant={currentRating === echoRatingSchema.enum.ok ? "active" : "outline"}
    size="toolbar"
    aria-pressed={currentRating === echoRatingSchema.enum.ok}
    onClick={() => onRate(echoRatingSchema.enum.ok)}
   >
    <span aria-hidden="true" className="size-2 shrink-0 rounded-full bg-warning" />
    {t("echo.ratings.ok")}
    <KeyHint>2</KeyHint>
   </Button>
   <Button
    type="button"
    variant="default"
    size="toolbar"
    aria-pressed={currentRating === echoRatingSchema.enum.good}
    onClick={() => onRate(echoRatingSchema.enum.good)}
   >
    {t("echo.ratings.good")}
    <KeyHint>3</KeyHint>
   </Button>
  </div>
 );
}

export function EchoPracticeControls({
 echo,
 segment,
 sentenceCount,
 isTimed,
 isVideoPlaying,
 currentRating,
 shortcutsEnabled,
}: {
 echo: EchoPracticeController;
 segment: TranscriptSegment;
 sentenceCount: number;
 isTimed: boolean;
 isVideoPlaying: boolean;
 currentRating?: EchoRating;
 shortcutsEnabled: boolean;
}) {
 const t = useTranslations("YoutubeShadowing");
 useEchoShortcuts(shortcutsEnabled, {
  listen: echo.listen,
  toggleRecording: () => void echo.toggleRecording(),
  compare: echo.compare,
  toggleLoop: echo.toggleLoop,
  previous: echo.previous,
  next: echo.next,
  rate: echo.rate,
 });

 return (
  <div className="grid min-w-0 gap-3">
   <EchoStepList step={echo.step} />
   <EchoTracks echo={echo} segment={segment} isTimed={isTimed} isVideoPlaying={isVideoPlaying} />
   <div className="flex min-w-0 flex-wrap items-center justify-between gap-2">
    <EchoActionBar echo={echo} sentenceCount={sentenceCount} isTimed={isTimed} />
    <EchoRatingButtons currentRating={currentRating} onRate={echo.rate} />
   </div>
   <Typography
    as="p"
    variant="caption"
    tone="muted"
    className="hidden flex-wrap items-center gap-x-3 gap-y-1 lg:flex"
   >
    <span className="inline-flex items-center gap-1">
     <KeyHint>Space</KeyHint> {t("echo.hints.listen")}
    </span>
    <span className="inline-flex items-center gap-1">
     <KeyHint>R</KeyHint> {t("echo.hints.record")}
    </span>
    <span className="inline-flex items-center gap-1">
     <KeyHint>C</KeyHint> {t("echo.hints.compare")}
    </span>
    <span className="inline-flex items-center gap-1">
     <KeyHint>←</KeyHint>
     <KeyHint>→</KeyHint> {t("echo.hints.navigate")}
    </span>
   </Typography>
  </div>
 );
}
