"use client";

import { useCallback, useId, useRef, useState, type ComponentProps } from "react";
import {
 ArrowRight,
 AudioLines,
 Bookmark,
 Clock,
 Headphones,
 History,
 Link2,
 Play,
} from "lucide-react";
import { useTranslations } from "next-intl";
import { useSearchParams } from "next/navigation";

import { PageContainer } from "@/components/layout/workspace/page-container";
import { Button } from "@/components/ui/actions/button";
import { AppLoading } from "@/components/ui/feedback/app-loading";
import { Link } from "@/i18n/navigation";
import { IconTile } from "@/components/ui/display/icon-tile";
import { Typography } from "@/components/ui/display/typography";
import { Card } from "@/components/ui/layout/card";
import { PageHeader } from "@/components/ui/layout/page-header";
import {
 Dialog,
 DialogBody,
 DialogClose,
 DialogContent,
 DialogDescription,
 DialogFooter,
 DialogHeader,
 DialogTitle,
 DialogTrigger,
} from "@/components/ui/overlays/dialog";

import { EchoPracticeControls } from "./components/EchoPracticeControls";
import { EchoSentenceCard } from "./components/EchoSentenceCard";
import { ManualScriptDialog } from "./components/ManualScriptDialog";
import { PracticeModeSwitch } from "./components/PracticeModeSwitch";
import {
 ShadowingNoScriptPanel,
 noScriptPanelVariantSchema,
} from "./components/ShadowingNoScriptPanel";
import {
 ShadowingPlayerPanel,
 playbackRateKeySchema,
 type PlaybackRateKey,
} from "./components/ShadowingPlayerPanel";
import { ShadowingRecordings } from "./components/ShadowingRecordings";
import {
 ShadowingScriptList,
 scriptDisplayModeSchema,
 type ScriptDisplayMode,
} from "./components/ShadowingScriptList";
import { VideoDictationPanel } from "./components/VideoDictationPanel";
import { YoutubeLinkForm } from "./components/YoutubeLinkForm";
import { useEchoPractice } from "./hooks/useEchoPractice";
import { usePracticeSession } from "./hooks/usePracticeLedger";
import { useSegmentPlayback } from "./hooks/useSegmentPlayback";
import { useShadowingProgressHistory } from "./hooks/useShadowingProgressHistory";
import { useShadowingSession } from "./hooks/useShadowingSession";
import { useVideoDictation } from "./hooks/useVideoDictation";
import { useYoutubePlayer, type YoutubePlayerController } from "./hooks/useYoutubePlayer";
import { useShadowingSupport, useYoutubeTranscript } from "./hooks/useYoutubeTranscript";
import { formatTimestampMs } from "./model/time-format";
import type { EchoRating } from "./model/echo-practice";
import type { ParsedManualScript } from "./model/manual-script";
import { parsePracticeMode, practiceModeSchema, type PracticeMode } from "./model/practice-mode";
import {
 MAX_SHADOWING_VIDEO_SECONDS,
 youtubeVideoIdSchema,
 type ShadowingProgress,
 type TranscriptSegment,
 type YoutubeTranscriptResponse,
} from "./model/youtube-transcript.schemas";

const CCTV_SAMPLE_ID = "8cKDQuLMGXQ";

const RATE_VALUE_BY_KEY: Record<PlaybackRateKey, number> = {
 "0.5": 0.5,
 "0.75": 0.75,
 "1": 1,
};

/** Wires the echo loop to the saved ratings and the resume position of one video. */
function useEchoSession({
 videoId,
 segments,
 isTimed,
 initialIndex,
 player,
 playback,
 saveProgressAt,
}: {
 videoId: string;
 segments: TranscriptSegment[];
 isTimed: boolean;
 initialIndex: number;
 player: YoutubePlayerController;
 playback: ReturnType<typeof useSegmentPlayback>;
 saveProgressAt: (sentenceIndex: number, positionMs: number) => boolean;
}) {
 const practice = usePracticeSession(videoId, segments.length);
 // Rating a sentence also moves the saved position on, so the hub resumes at the next one.
 const handleEchoRate = (ratedIndex: number, rating: EchoRating) => {
  practice.rate(ratedIndex, rating);
  const nextIndex = Math.min(ratedIndex + 1, segments.length - 1);
  saveProgressAt(nextIndex, segments[nextIndex]?.startMs ?? 0);
 };
 const echo = useEchoPractice({
  segments,
  isTimed,
  initialIndex,
  pauseVideo: player.pause,
  playVideo: player.play,
  playSegment: playback.playSegment,
  cancelAutoStop: playback.cancelAutoStop,
  onRate: handleEchoRate,
 });
 return { practice, echo };
}

function ShadowingSessionHeader({
 title,
 caption,
 savedProgress,
 resumeDisabled,
 canSave,
 onResume,
 onSave,
}: {
 title: string;
 caption: string;
 savedProgress?: ShadowingProgress;
 resumeDisabled: boolean;
 canSave: boolean;
 onResume: () => void;
 onSave: () => void;
}) {
 const t = useTranslations("YoutubeShadowing");
 return (
  <header className="flex shrink-0 items-center justify-between gap-3 py-1 sm:gap-4">
   <div className="min-w-0 flex-1">
    <Typography as="h1" variant="sectionTitle" clamp="one">
     {title}
    </Typography>
    <Typography as="p" variant="caption" tone="muted" aria-live="polite">
     {caption}
    </Typography>
   </div>
   <div className="flex shrink-0 items-center gap-1 sm:gap-2">
    <DialogTrigger asChild>
     <Button
      variant="ghost"
      size="icon-toolbar"
      aria-label={t("controls.changeVideo")}
      title={t("controls.changeVideo")}
     >
      <Link2 aria-hidden="true" />
     </Button>
    </DialogTrigger>
    <Button variant="ghost" size="compact" asChild>
     <Link href="/shadowing">
      <History data-icon="inline-start" aria-hidden="true" />
      <span className="sr-only sm:not-sr-only">{t("progress.title")}</span>
     </Link>
    </Button>
    {savedProgress ? (
     <Button
      type="button"
      variant="outline"
      size="compact"
      disabled={resumeDisabled}
      onClick={onResume}
     >
      <Play data-icon="inline-start" aria-hidden="true" />
      <span className="sr-only sm:not-sr-only">
       {t("progress.resume", {
        time: savedProgress.isTimed
         ? formatTimestampMs(savedProgress.positionMs)
         : String(savedProgress.sentenceIndex + 1),
       })}
      </span>
     </Button>
    ) : null}
    {canSave ? (
     <Button variant="outline" size="compact" onClick={onSave}>
      <Bookmark data-icon="inline-start" aria-hidden="true" />
      <span className="sr-only sm:not-sr-only">{t("progress.save")}</span>
     </Button>
    ) : null}
   </div>
  </header>
 );
}

function ShadowingRecordingsDialog({
 open,
 recordings,
 onOpenChange,
 onDelete,
}: {
 open: boolean;
 recordings: ComponentProps<typeof ShadowingRecordings>["recordings"];
 onOpenChange: (open: boolean) => void;
 onDelete: (recordingId: string) => void;
}) {
 const t = useTranslations("YoutubeShadowing");
 return (
  <Dialog open={open} onOpenChange={onOpenChange}>
   <DialogContent size="md" scrollMode="content" closeLabel={t("recordings.dialogClose")}>
    <DialogHeader>
     <DialogTitle>{t("recordings.dialogTitle")}</DialogTitle>
    </DialogHeader>
    <DialogBody>
     <Typography as="p" variant="caption" tone="muted" className="flex items-center gap-2">
      <Headphones aria-hidden="true" className="size-4 shrink-0" />
      <span>{t("hints.headphones")}</span>
     </Typography>
     <ShadowingRecordings recordings={recordings} onDelete={onDelete} />
    </DialogBody>
   </DialogContent>
  </Dialog>
 );
}

function DictationSlot({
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

function ShadowingScriptFallback({
 isPending,
 isError,
 errorCode,
 availableLanguages,
 support,
 canGenerate,
 onOpenManualDialog,
 onRetry,
}: {
 isPending: boolean;
 isError: boolean;
 errorCode: string;
 availableLanguages: string[];
 support: ReturnType<typeof useShadowingSupport>;
 canGenerate: boolean;
 onOpenManualDialog: () => void;
 onRetry: () => void;
}) {
 if (isPending) {
  return <AppLoading variant="section" surface="card" className="h-full min-h-0" />;
 }
 return (
  <div className="h-full min-h-0 overflow-y-auto overscroll-contain scrollbar-soft">
   <ShadowingNoScriptPanel
    variant={
     isError
      ? noScriptPanelVariantSchema.enum["fetch-error"]
      : noScriptPanelVariantSchema.enum["no-captions"]
    }
    errorCode={errorCode}
    availableLanguages={availableLanguages}
    onOpenManualDialog={onOpenManualDialog}
    onRetry={onRetry}
    aiPending={support.transcriptionPending}
    aiError={support.transcriptionError}
    onGenerate={canGenerate ? support.generate : undefined}
   />
  </div>
 );
}

function ShadowingActiveSession({
 videoId,
 requestedMode,
 transcriptData,
 isTranscriptPending,
 isTranscriptError,
 transcriptErrorCode,
 onRetryTranscript,
 savedProgress,
 onSaveProgress,
}: {
 videoId: string;
 requestedMode: PracticeMode;
 transcriptData?: YoutubeTranscriptResponse;
 isTranscriptPending: boolean;
 isTranscriptError: boolean;
 transcriptErrorCode: string;
 onRetryTranscript: () => void;
 savedProgress?: ShadowingProgress;
 onSaveProgress: (progress: ShadowingProgress) => boolean;
}) {
 const t = useTranslations("YoutubeShadowing");
 const player = useYoutubePlayer(videoId);

 const [manualScript, setManualScript] = useState<ParsedManualScript>();
 const support = useShadowingSupport({
  videoId,
  transcript: transcriptData,
  manualScript,
  saved: savedProgress,
 });
 const { effectiveSegments, isTimed, source, translations } = support;
 const [displayMode, setDisplayMode] = useState<ScriptDisplayMode>(
  scriptDisplayModeSchema.enum.hanzi,
 );
 const [playbackRate, setPlaybackRate] = useState<PlaybackRateKey>(playbackRateKeySchema.enum["1"]);
 const [manualDialogOpen, setManualDialogOpen] = useState(false);
 const [recordingsDialogOpen, setRecordingsDialogOpen] = useState(false);
 const [saveMessage, setSaveMessage] = useState("");
 const canUseEcho = effectiveSegments.length > 0;
 const canUseDictation = isTimed && effectiveSegments.length > 0;
 const isDictationMode = requestedMode === practiceModeSchema.enum.dictation && canUseDictation;
 const isEchoMode = requestedMode === practiceModeSchema.enum.echo && canUseEcho;
 const effectiveMode =
  isDictationMode || isEchoMode ? requestedMode : practiceModeSchema.enum.shadowing;
 const playback = useSegmentPlayback({
  player,
  segments: effectiveSegments,
  isTimed,
 });

 const title =
  videoId === CCTV_SAMPLE_ID
   ? t("progress.sampleTitle")
   : transcriptData?.title || savedProgress?.title || videoId;
 const saveProgressAt = (savedSentenceIndex: number, positionMs: number) =>
  onSaveProgress({
   videoId,
   title,
   positionMs,
   sentenceIndex: savedSentenceIndex,
   mode: effectiveMode,
   savedAt: new Date().toISOString(),
   source,
   isTimed,
   segments: effectiveSegments,
   translations,
  });

 const { practice, echo } = useEchoSession({
  videoId,
  segments: effectiveSegments,
  isTimed,
  initialIndex: savedProgress?.sentenceIndex ?? 0,
  player,
  playback,
  saveProgressAt,
 });

 const session = useShadowingSession({ player, activeIndex: playback.activeIndex });
 const dictation = useVideoDictation({
  segments: effectiveSegments,
  playSegment: playback.playSegment,
  cancelAutoStop: playback.cancelAutoStop,
 });

 const setPlayerRate = player.setRate;
 const handlePlaybackRateChange = useCallback(
  (nextRate: PlaybackRateKey) => {
   setPlaybackRate(nextRate);
   setPlayerRate(RATE_VALUE_BY_KEY[nextRate]);
  },
  [setPlayerRate],
 );

 const resetManualAndLoop = playback.resetManualAndLoop;
 const resetDictation = dictation.reset;
 const resetEcho = echo.reset;
 const handleApplyManualScript = useCallback(
  (parsed: ParsedManualScript) => {
   setManualScript(parsed);
   resetManualAndLoop();
   resetDictation();
   resetEcho();
  },
  [resetDictation, resetEcho, resetManualAndLoop],
 );

 const stopShadowing = session.stopShadowing;
 const isShadowingOrRecording = session.isShadowing || session.isRecording;
 const disableLoop = playback.disableLoop;
 const cancelAutoStop = playback.cancelAutoStop;
 const settleEcho = echo.settle;
 const handleBeforeModeChange = useCallback(
  (nextMode: PracticeMode) => {
   settleEcho();
   if (nextMode === practiceModeSchema.enum.shadowing) {
    cancelAutoStop();
   } else {
    if (isShadowingOrRecording) stopShadowing();
    disableLoop();
   }
  },
  [cancelAutoStop, disableLoop, isShadowingOrRecording, settleEcho, stopShadowing],
 );

 const openManualDialog = useCallback(() => setManualDialogOpen(true), []);
 const openRecordingsDialog = useCallback(() => setRecordingsDialogOpen(true), []);

 const scriptActiveIndex = isDictationMode
  ? dictation.currentIndex
  : isEchoMode
    ? echo.currentIndex
    : playback.activeIndex;
 const sentenceIndex = Math.max(0, scriptActiveIndex);
 const handleSaveProgress = () => {
  const saved = saveProgressAt(sentenceIndex, Math.round(player.getCurrentMs()));
  setSaveMessage(saved ? t("progress.saved") : t("progress.saveFailed"));
 };
 const resumeProgress = () => {
  if (!savedProgress) return;
  if (isDictationMode) dictation.goTo(savedProgress.sentenceIndex);
  else if (isEchoMode) echo.goTo(savedProgress.sentenceIndex);
  else if (isTimed) player.seekTo(savedProgress.positionMs);
  else playback.selectSegment(savedProgress.sentenceIndex);
 };
 const videoDurationMs =
  player.durationMs > 0 ? player.durationMs : (transcriptData?.lengthSeconds ?? 0) * 1000;

 const canGenerate = videoDurationMs <= MAX_SHADOWING_VIDEO_SECONDS * 1000;

 return (
  <>
   <ShadowingSessionHeader
    title={title}
    caption={
     saveMessage ||
     (effectiveSegments.length > 0
      ? isEchoMode
       ? t("echo.position", {
          current: sentenceIndex + 1,
          total: effectiveSegments.length,
          rated: practice.ratedCount,
         })
       : t("progress.position", { current: sentenceIndex + 1, total: effectiveSegments.length })
      : videoId === CCTV_SAMPLE_ID
        ? t("progress.sampleDescription")
        : "")
    }
    savedProgress={savedProgress}
    resumeDisabled={isTimed && !player.isReady}
    canSave={effectiveSegments.length > 0}
    onResume={resumeProgress}
    onSave={handleSaveProgress}
   />
   <div
    className={
     isEchoMode
      ? "grid min-w-0 gap-3 lg:min-h-0 lg:flex-1 lg:grid-cols-[minmax(0,2fr)_minmax(0,1fr)] lg:grid-rows-1 lg:gap-4"
      : "grid min-w-0 gap-3 lg:min-h-0 lg:flex-1 lg:grid-cols-[minmax(0,5fr)_minmax(0,7fr)] lg:grid-rows-1 lg:gap-4"
    }
   >
    <ShadowingPlayerPanel
     videoId={videoId}
     playerContainerRef={player.containerRef}
     playerErrorCode={player.errorCode}
     isShadowing={session.isShadowing}
     isRecording={session.isRecording}
     isRequestingMic={session.isRequestingMic}
     isRecorderSupported={session.isRecorderSupported}
     recordingDurationSeconds={session.recordingDurationSeconds}
     recorderErrorCode={session.recorderErrorCode}
     needsTapToPlay={session.needsTapToPlay}
     recordings={session.recordings}
     canNavigateTimed={canUseDictation}
     loopEnabled={playback.loopEnabled}
     playbackRate={playbackRate}
     isDictationMode={isDictationMode}
     modeSwitchSlot={
      <PracticeModeSwitch
       value={effectiveMode}
       canUseEcho={canUseEcho}
       canUseDictation={canUseDictation}
       showUntimedHint={effectiveSegments.length > 0 && !isTimed}
       onBeforeChange={handleBeforeModeChange}
      />
     }
     dictationSlot={
      isDictationMode ? (
       <DictationSlot
        dictation={dictation}
        totalSegments={effectiveSegments.length}
        playbackRate={playbackRate}
        hasPlayerError={player.errorCode !== 0}
        onPlaybackRateChange={handlePlaybackRateChange}
       />
      ) : null
     }
     sentenceSlot={
      isEchoMode && echo.currentSegment ? (
       <EchoSentenceCard
        sentenceIndex={echo.currentIndex}
        sentenceCount={effectiveSegments.length}
        segment={echo.currentSegment}
        support={support}
        displayMode={displayMode}
        playbackRate={playbackRate}
        getCurrentMs={player.getCurrentMs}
        subscribeTime={player.subscribeTime}
        onDisplayModeChange={setDisplayMode}
        onPlaybackRateChange={handlePlaybackRateChange}
       />
      ) : null
     }
     practiceSlot={
      isEchoMode && echo.currentSegment ? (
       <EchoPracticeControls
        echo={echo}
        segment={echo.currentSegment}
        sentenceCount={effectiveSegments.length}
        isTimed={isTimed}
        isVideoPlaying={player.isPlaying}
        currentRating={practice.ratings[String(echo.currentIndex)]}
        shortcutsEnabled={!manualDialogOpen && player.errorCode === 0}
       />
      ) : null
     }
     onStartShadowing={() => void session.startShadowing()}
     onStopShadowing={session.stopShadowing}
     onReplaySentence={playback.replayActive}
     onToggleLoop={playback.toggleLoop}
     onPlaybackRateChange={handlePlaybackRateChange}
     onDeleteRecording={session.deleteRecording}
     onOpenRecordingsDialog={openRecordingsDialog}
    />

    <div className="min-w-0 lg:h-full lg:min-h-0 lg:overflow-hidden">
     {effectiveSegments.length > 0 ? (
      <ShadowingScriptList
       segments={effectiveSegments}
       isTimed={isTimed}
       source={source}
       activeIndex={scriptActiveIndex}
       isPlaying={player.isPlaying}
       getCurrentMs={player.getCurrentMs}
       subscribeTime={player.subscribeTime}
       displayMode={displayMode}
       isDictationMode={isDictationMode}
       dictationScores={dictation.scores}
       translations={support.translationVisible ? translations : []}
       translationPending={support.translationPending}
       translationError={support.translationError}
       translationVisible={support.translationVisible}
       onToggleTranslation={support.toggleTranslation}
       onDisplayModeChange={setDisplayMode}
       onSelectSegment={
        isDictationMode ? dictation.goTo : isEchoMode ? echo.goTo : playback.selectSegment
       }
       onOpenManualDialog={openManualDialog}
       onStepManual={playback.stepManual}
      />
     ) : (
      <ShadowingScriptFallback
       isPending={isTranscriptPending}
       isError={isTranscriptError}
       errorCode={transcriptErrorCode}
       availableLanguages={transcriptData?.availableLanguages ?? []}
       support={support}
       canGenerate={canGenerate}
       onOpenManualDialog={openManualDialog}
       onRetry={onRetryTranscript}
      />
     )}
    </div>
   </div>

   <ManualScriptDialog
    open={manualDialogOpen}
    onOpenChange={setManualDialogOpen}
    durationMs={videoDurationMs}
    onApply={handleApplyManualScript}
   />

   <ShadowingRecordingsDialog
    open={recordingsDialogOpen}
    recordings={session.recordings}
    onOpenChange={setRecordingsDialogOpen}
    onDelete={session.deleteRecording}
   />
  </>
 );
}

export function YoutubeShadowingWorkspace() {
 const t = useTranslations("YoutubeShadowing");
 const searchParams = useSearchParams();
 const linkInputRef = useRef<HTMLInputElement>(null);
 const [changeVideoOpen, setChangeVideoOpen] = useState(false);
 const changeVideoFormId = useId();
 const {
  history: progressHistory,
  isPending: isHistoryPending,
  storageKey,
  saveProgress,
 } = useShadowingProgressHistory();

 const rawVideoId = searchParams.get("v") ?? "";
 const parsedVideoId = youtubeVideoIdSchema.safeParse(rawVideoId);
 const videoId = parsedVideoId.success ? parsedVideoId.data : "";
 const requestedMode = parsePracticeMode(searchParams.get("mode") ?? "");

 const transcriptQuery = useYoutubeTranscript(videoId);
 const isTooLong = transcriptQuery.data?.outcome === "too-long";
 const tooLongMinutes = transcriptQuery.data
  ? Math.ceil(transcriptQuery.data.lengthSeconds / 60)
  : 0;

 if (!videoId) {
  return (
   <PageContainer>
    <div className="grid min-w-0 gap-4">
     <div className="flex min-w-0 items-start gap-3 border-b border-border-default pb-4">
      <IconTile tone="accent" size="md">
       <AudioLines aria-hidden="true" />
      </IconTile>
      <PageHeader
       title={t("empty.title")}
       description={t("empty.description")}
       className="min-w-0 flex-1"
      />
     </div>

     <Card variant="section" padding="lg" className="grid min-w-0 gap-4">
      <YoutubeLinkForm inputRef={linkInputRef} />
      <div className="flex flex-wrap items-center justify-between gap-3 border-t border-border-default pt-3">
       <div>
        <Typography as="h2" variant="label">
         {t("progress.sampleTitle")}
        </Typography>
        <Typography as="p" variant="caption" tone="muted">
         {t("progress.sampleDescription")}
        </Typography>
       </div>
       <Button variant="outline" asChild>
        <Link href={{ pathname: "/shadowing", query: { v: CCTV_SAMPLE_ID } }}>
         <Play data-icon="inline-start" aria-hidden="true" />
         {t("progress.openSample")}
        </Link>
       </Button>
      </div>
      <ul className="grid gap-1.5">
       <li>
        <Typography as="span" variant="bodySmall" tone="secondary">
         {t("empty.tip1")}
        </Typography>
       </li>
       <li>
        <Typography as="span" variant="bodySmall" tone="secondary">
         {t("empty.tip2")}
        </Typography>
       </li>
       <li>
        <Typography as="span" variant="bodySmall" tone="secondary">
         {t("empty.tip3")}
        </Typography>
       </li>
      </ul>
     </Card>
     <section className="grid gap-2">
      <Typography as="h2" variant="sectionTitle">
       {t("progress.title")}
      </Typography>
      {progressHistory?.length ? (
       progressHistory.map((progress) => (
        <Button key={progress.videoId} variant="navigation" align="start" wrap="normal" asChild>
         <Link
          href={{ pathname: "/shadowing", query: { v: progress.videoId, mode: progress.mode } }}
         >
          <Bookmark data-icon="inline-start" aria-hidden="true" />
          <span className="min-w-0 flex-1">{progress.title}</span>
          <span className="shrink-0">
           {progress.isTimed ? formatTimestampMs(progress.positionMs) : progress.sentenceIndex + 1}
          </span>
         </Link>
        </Button>
       ))
      ) : (
       <Typography as="p" variant="bodySmall" tone="muted">
        {t("progress.empty")}
       </Typography>
      )}
     </section>
    </div>
   </PageContainer>
  );
 }

 if (isTooLong) {
  return (
   <PageContainer>
    <div className="grid min-w-0 gap-5">
     <Card variant="section" padding="lg" className="grid min-w-0 gap-4">
      <div className="flex min-w-0 items-start gap-3">
       <IconTile tone="warning" size="md">
        <Clock aria-hidden="true" />
       </IconTile>
       <div className="grid min-w-0 gap-1">
        <Typography as="h1" variant="sectionTitle">
         {t("tooLong.title")}
        </Typography>
        <Typography as="p" variant="bodySmall" tone="secondary" role="alert">
         {t("tooLong.description", { minutes: tooLongMinutes })}
        </Typography>
       </div>
      </div>
      <YoutubeLinkForm inputRef={linkInputRef} />
     </Card>
    </div>
   </PageContainer>
  );
 }

 return (
  <div
   data-page
   className="flex h-full min-h-0 w-full min-w-0 flex-col gap-3 overflow-y-auto px-3 py-3 sm:px-4 lg:overflow-hidden lg:px-5"
  >
   <Dialog open={changeVideoOpen} onOpenChange={setChangeVideoOpen}>
    {isHistoryPending ? (
     <AppLoading variant="section" surface="card" className="h-full min-h-0" />
    ) : (
     <ShadowingActiveSession
      key={`${storageKey}:${videoId}`}
      savedProgress={progressHistory?.find((progress) => progress.videoId === videoId)}
      onSaveProgress={saveProgress}
      videoId={videoId}
      requestedMode={requestedMode}
      transcriptData={transcriptQuery.data}
      isTranscriptPending={transcriptQuery.isPending}
      isTranscriptError={transcriptQuery.isError}
      transcriptErrorCode={transcriptQuery.error?.name ?? ""}
      onRetryTranscript={() => void transcriptQuery.refetch()}
     />
    )}

    <DialogContent size="sm" closeLabel={t("changeVideoDialog.close")}>
     <DialogHeader className="bg-transparent py-2.5 sm:py-3 sm:pl-5">
      <DialogTitle icon={<Link2 aria-hidden="true" />}>{t("changeVideoDialog.title")}</DialogTitle>
      <DialogDescription className="text-sm font-normal">
       {t("changeVideoDialog.description")}
      </DialogDescription>
     </DialogHeader>
     <DialogBody className="px-4 py-3 sm:px-5 sm:py-4">
      <YoutubeLinkForm
       key={videoId}
       formId={changeVideoFormId}
       onSubmitted={() => setChangeVideoOpen(false)}
      />
     </DialogBody>
     <DialogFooter className="flex-row flex-wrap justify-end px-4 py-2 sm:px-5 sm:py-2.5">
      <DialogClose asChild>
       <Button type="button" variant="outline" size="compact">
        {t("changeVideoDialog.cancel")}
       </Button>
      </DialogClose>
      <Button type="submit" form={changeVideoFormId} size="compact">
       {t("changeVideoDialog.submit")}
       <ArrowRight data-icon="inline-end" aria-hidden="true" />
      </Button>
     </DialogFooter>
    </DialogContent>
   </Dialog>
  </div>
 );
}
