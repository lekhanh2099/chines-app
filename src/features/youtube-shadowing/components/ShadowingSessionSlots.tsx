"use client";

import type { ComponentProps } from "react";
import { useTranslations } from "next-intl";

import { Typography } from "@/components/ui/display/typography";
import { Card } from "@/components/ui/layout/card";

import type { useChasePractice } from "../hooks/useChasePractice";
import type { useEchoSession } from "../hooks/useEchoSession";
import type { useSegmentPlayback } from "../hooks/useSegmentPlayback";
import type { useVideoDictation } from "../hooks/useVideoDictation";
import type { YoutubePlayerController } from "../hooks/useYoutubePlayer";
import type { useShadowingSupport } from "../hooks/useYoutubeTranscript";
import { measureSpeakingRate } from "../model/practice-review";
import type { TranscriptSegment } from "../model/youtube-transcript.schemas";
import { EchoPracticeControls } from "./EchoPracticeControls";
import { EchoSummaryCard } from "./EchoSummaryCard";
import { FreePracticeControls } from "./FreePracticeControls";
import { ChaseRangeControls, MarkedRangeControls } from "./PracticeRangeControls";
import type { PlaybackRateKey } from "./ShadowingPlayerPanel";
import { ShadowingSubtitleList } from "./ShadowingSubtitleList";
import { VideoDictationPanel } from "./VideoDictationPanel";

export function DictationSlot({
 dictation,
 totalSegments,
 playbackRate,
 hasPlayerError,
 onPlaybackRateChange,
}: {
 dictation: ReturnType<typeof useVideoDictation>;
 totalSegments: number;
 playbackRate: PlaybackRateKey;
 hasPlayerError: boolean;
 onPlaybackRateChange: (rate: PlaybackRateKey) => void;
}) {
 return (
  <VideoDictationPanel
   currentIndex={dictation.currentIndex}
   totalSegments={totalSegments}
   expectedText={dictation.currentSegment?.text ?? ""}
   draft={dictation.draft}
   checked={dictation.checked}
   currentScore={dictation.currentResult?.score ?? 0}
   attemptedCount={dictation.summary.attempted}
   averageScore={dictation.summary.averageScore}
   playbackRate={playbackRate}
   hasPlayerError={hasPlayerError}
   onDraftChange={dictation.setDraft}
   onCheck={dictation.check}
   onRetry={dictation.retry}
   onListen={dictation.listen}
   onPrevious={dictation.previous}
   onNext={dictation.next}
   onPlaybackRateChange={onPlaybackRateChange}
  />
 );
}

/** Beside the video once every sentence is rated: how the video went, and what to redo. */
export function EchoSummarySlot({
 echoSession,
 title,
 segments,
 isTimed,
}: {
 echoSession: ReturnType<typeof useEchoSession>;
 title: string;
 segments: TranscriptSegment[];
 isTimed: boolean;
}) {
 const { echo, summary, startReview } = echoSession;
 return (
  <EchoSummaryCard
   title={title}
   sentenceCount={segments.length}
   summary={summary}
   speakingRate={isTimed ? measureSpeakingRate(segments) : 0}
   paceDeltaSeconds={echo.paceDeltaSeconds}
   onReview={startReview}
  />
 );
}

/** The echo loop for the current sentence; nothing while the summary is open. */
export function EchoPracticeSlot({
 echoSession,
 isTimed,
 isVideoPlaying,
 shortcutsEnabled,
}: {
 echoSession: ReturnType<typeof useEchoSession>;
 isTimed: boolean;
 isVideoPlaying: boolean;
 shortcutsEnabled: boolean;
}) {
 const { echo, practice, summaryOpen } = echoSession;
 if (summaryOpen || !echo.currentSegment) return null;
 return (
  <EchoPracticeControls
   echo={echo}
   segment={echo.currentSegment}
   isTimed={isTimed}
   isVideoPlaying={isVideoPlaying}
   currentRating={practice.ratings[String(echo.currentIndex)]}
   shortcutsEnabled={shortcutsEnabled}
  />
 );
}

export function ChaseSlot({
 chase,
 isBusy,
}: {
 chase: ReturnType<typeof useChasePractice>;
 isBusy: boolean;
}) {
 if (chase.hasTimedScript) {
  return (
   <ChaseRangeControls
    range={chase.range}
    length={chase.length}
    isBusy={isBusy}
    awaitingRating={chase.awaitingRating}
    onLengthChange={chase.setLength}
    onRate={chase.rate}
   />
  );
 }
 return (
  <MarkedRangeControls
   startMs={chase.marks.startMs}
   endMs={chase.marks.endMs}
   range={chase.range}
   isBusy={isBusy}
   isLooping={chase.isLooping}
   onMarkStart={chase.markStart}
   onMarkEnd={chase.markEnd}
   onToggleLoop={chase.toggleLoop}
   onClear={chase.clearMarks}
  />
 );
}

/** Listen and repeat before there is a script: on a stretch the learner marks while watching. */
export function FreeEchoSlot({
 chase,
 player,
 playback,
 durationMs,
 shortcutsEnabled,
}: {
 chase: ReturnType<typeof useChasePractice>;
 player: YoutubePlayerController;
 playback: ReturnType<typeof useSegmentPlayback>;
 durationMs: number;
 shortcutsEnabled: boolean;
}) {
 return (
  <FreePracticeControls
   range={chase.range}
   startMs={chase.marks.startMs}
   endMs={chase.marks.endMs}
   durationMs={durationMs}
   isVideoPlaying={player.isPlaying}
   shortcutsEnabled={shortcutsEnabled}
   pauseVideo={player.pause}
   playVideo={player.play}
   playRange={playback.playRange}
   cancelAutoStop={playback.cancelAutoStop}
   onMarkStart={chase.markStart}
   onMarkEnd={chase.markEnd}
  />
 );
}

/** The bottom of the page: the script once there is one, otherwise where it will appear. */
export function ShadowingScriptSection({
 support,
 activeIndex,
 isTextHidden,
 ratings,
 ratedCount,
 dictationScores,
 onSelectSegment,
 onStepManual,
}: {
 support: ReturnType<typeof useShadowingSupport>;
 activeIndex: number;
 isTextHidden: boolean;
 ratings: ComponentProps<typeof ShadowingSubtitleList>["ratings"];
 ratedCount: number;
 dictationScores: number[];
 onSelectSegment: (index: number) => void;
 onStepManual: (delta: number) => void;
}) {
 const t = useTranslations("YoutubeShadowing");
 if (support.effectiveSegments.length === 0) {
  return (
   <div
    aria-label={t("workspace.subtitlesAria")}
    className="flex min-h-24 min-w-0 flex-1 items-center justify-center rounded-xl border border-dashed border-border-default p-4"
   >
    <Typography as="p" variant="bodySmall" tone="muted">
     {t("script.placeholder")}
    </Typography>
   </div>
  );
 }
 return (
  <Card
   variant="default"
   padding="none"
   aria-label={t("workspace.subtitlesAria")}
   className="flex min-h-0 min-w-0 flex-1 flex-col overflow-hidden"
  >
   <ShadowingSubtitleList
    segments={support.effectiveSegments}
    translations={support.translationVisible && !isTextHidden ? support.translations : []}
    isTimed={support.isTimed}
    source={support.source}
    activeIndex={activeIndex}
    isTextHidden={isTextHidden}
    ratings={ratings}
    ratedCount={ratedCount}
    dictationScores={dictationScores}
    statusText={support.transcriptionPending ? t("ai.transcribing") : ""}
    onSelectSegment={onSelectSegment}
    onStepManual={onStepManual}
   />
  </Card>
 );
}
