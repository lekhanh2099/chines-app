"use client";

import type { ComponentProps, ReactNode } from "react";
import { useTranslations } from "next-intl";

import { AppLoading } from "@/components/ui/feedback/app-loading";

import type { useChasePractice } from "../hooks/useChasePractice";
import type { useEchoSession } from "../hooks/useEchoSession";
import type { useVideoDictation } from "../hooks/useVideoDictation";
import type { useShadowingSupport } from "../hooks/useYoutubeTranscript";
import { useIsDesktopLayout } from "../hooks/useIsDesktopLayout";
import { measureSpeakingRate } from "../model/practice-review";
import type { TranscriptSegment } from "../model/youtube-transcript.schemas";
import { EchoPracticeControls } from "./EchoPracticeControls";
import { EchoSummaryCard } from "./EchoSummaryCard";
import { ChaseRangeControls, MarkedRangeControls } from "./PracticeRangeControls";
import { ShadowingNoScriptPanel } from "./ShadowingNoScriptPanel";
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

/** The echo loop for the current sentence, or the summary once the video is done. */
export function EchoPracticeSlot({
 echoSession,
 title,
 segments,
 isTimed,
 isVideoPlaying,
 shortcutsEnabled,
}: {
 echoSession: ReturnType<typeof useEchoSession>;
 title: string;
 segments: TranscriptSegment[];
 isTimed: boolean;
 isVideoPlaying: boolean;
 shortcutsEnabled: boolean;
}) {
 const { echo, practice, summary, summaryOpen, startReview } = echoSession;
 if (summaryOpen) {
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
 if (!echo.currentSegment) return null;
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

function ShadowingScriptFallback({
 isPending,
 support,
 isLongVideo,
 onOpenManualDialog,
 onRetry,
}: {
 isPending: boolean;
 support: ReturnType<typeof useShadowingSupport>;
 isLongVideo: boolean;
 onOpenManualDialog: () => void;
 onRetry: () => void;
}) {
 const t = useTranslations("YoutubeShadowing");
 if (isPending) {
  return (
   <AppLoading
    variant="section"
    surface="card"
    className="h-full min-h-0"
    label={t("noScript.loadingCaptions")}
   />
  );
 }
 return (
  <div className="h-full min-h-0 overflow-y-auto overscroll-contain scrollbar-soft">
   <ShadowingNoScriptPanel
    aiPending={support.transcriptionPending}
    aiError={support.transcriptionError}
    isLongVideo={isLongVideo}
    onOpenManualDialog={onOpenManualDialog}
    onRetryCaptions={onRetry}
    onGenerate={support.generate}
   />
  </div>
 );
}

/**
 * The right-hand column: the sentence being practised on top and the whole script below it,
 * or how a script is fetched while there is none.
 */
export function ShadowingSubtitleColumn({
 support,
 sentenceSlot,
 activeIndex,
 isTextHidden,
 ratings,
 ratedCount,
 dictationScores,
 isTranscriptPending,
 isLongVideo,
 onSelectSegment,
 onOpenManualDialog,
 onStepManual,
 onRetryTranscript,
}: {
 support: ReturnType<typeof useShadowingSupport>;
 /** The current sentence; shown here on desktop, under the video on phones. */
 sentenceSlot?: ReactNode;
 activeIndex: number;
 isTextHidden: boolean;
 ratings: ComponentProps<typeof ShadowingSubtitleList>["ratings"];
 ratedCount: number;
 dictationScores: number[];
 isTranscriptPending: boolean;
 isLongVideo: boolean;
 onSelectSegment: (index: number) => void;
 onOpenManualDialog: () => void;
 onStepManual: (delta: number) => void;
 onRetryTranscript: () => void;
}) {
 const t = useTranslations("YoutubeShadowing");
 const isDesktop = useIsDesktopLayout();
 return (
  <aside
   aria-label={t("workspace.subtitlesAria")}
   className="flex min-w-0 flex-col gap-3 border-t border-border-subtle px-3 py-4 lg:min-h-0 lg:overflow-hidden lg:border-t-0 lg:border-l"
  >
   {isDesktop && sentenceSlot ? (
    <div className="shrink-0 border-b border-border-subtle px-1 pb-4">{sentenceSlot}</div>
   ) : null}
   {support.effectiveSegments.length > 0 ? (
    <ShadowingSubtitleList
     segments={support.effectiveSegments}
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
   ) : (
    <ShadowingScriptFallback
     isPending={isTranscriptPending}
     support={support}
     isLongVideo={isLongVideo}
     onOpenManualDialog={onOpenManualDialog}
     onRetry={onRetryTranscript}
    />
   )}
  </aside>
 );
}
