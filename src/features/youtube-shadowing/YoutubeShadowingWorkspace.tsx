"use client";

import { useCallback, useId, useRef, useState, type ComponentProps, type ReactNode } from "react";
import { ArrowRight, AudioLines, Bookmark, Headphones, Link2, Play } from "lucide-react";
import { useTranslations } from "next-intl";
import { useSearchParams } from "next/navigation";
import { toast } from "sonner";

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
} from "@/components/ui/overlays/dialog";

import { ManualScriptDialog } from "./components/ManualScriptDialog";
import { PracticeModeSwitch } from "./components/PracticeModeSwitch";
import { PracticeSentenceCard } from "./components/PracticeSentenceCard";
import { ShadowingHeaderContext } from "./components/ShadowingHeaderContext";
import {
 ShadowingPlayerPanel,
 playbackRateKeySchema,
 type PlaybackRateKey,
} from "./components/ShadowingPlayerPanel";
import { ShadowingRecordings } from "./components/ShadowingRecordings";
import { ShadowingNoScriptPanel } from "./components/ShadowingNoScriptPanel";
import {
 ChaseSlot,
 DictationSlot,
 EchoPracticeSlot,
 EchoSummarySlot,
 FreeEchoSlot,
 ShadowingScriptSection,
} from "./components/ShadowingSessionSlots";
import { YoutubeLinkForm } from "./components/YoutubeLinkForm";
import { useChasePractice } from "./hooks/useChasePractice";
import { useEchoSession } from "./hooks/useEchoSession";
import { useSegmentPlayback } from "./hooks/useSegmentPlayback";
import { useShadowingProgressHistory } from "./hooks/useShadowingProgressHistory";
import { useShadowingSession } from "./hooks/useShadowingSession";
import { useVideoDictation } from "./hooks/useVideoDictation";
import { useYoutubePlayer } from "./hooks/useYoutubePlayer";
import { useShadowingSupport, useYoutubeTranscript } from "./hooks/useYoutubeTranscript";
import { formatTimestampMs } from "./model/time-format";
import type { ParsedManualScript } from "./model/manual-script";
import { parsePracticeMode, practiceModeSchema, type PracticeMode } from "./model/practice-mode";
import { scriptDisplayModeSchema, type ScriptDisplayMode } from "./model/script-display";
import {
 MAX_SHADOWING_VIDEO_SECONDS,
 youtubeVideoIdSchema,
 type ShadowingProgress,
 type YoutubeTranscriptResponse,
} from "./model/youtube-transcript.schemas";

const CCTV_SAMPLE_ID = "8cKDQuLMGXQ";

const RATE_VALUE_BY_KEY: Record<PlaybackRateKey, number> = {
 "0.5": 0.5,
 "0.75": 0.75,
 "1": 1,
};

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

/** Beside the video: the dictation form, the video's summary, the sentence, or the script status. */
function ShadowingSideSlot({
 isDictationMode,
 isEchoMode,
 echoSession,
 dictation,
 support,
 title,
 sentenceCard,
 playbackRate,
 hasPlayerError,
 isLoadingCaptions,
 isLongVideo,
 onPlaybackRateChange,
 onOpenManualDialog,
}: {
 isDictationMode: boolean;
 isEchoMode: boolean;
 echoSession: ReturnType<typeof useEchoSession>;
 dictation: ReturnType<typeof useVideoDictation>;
 support: ReturnType<typeof useShadowingSupport>;
 title: string;
 sentenceCard: ReactNode;
 playbackRate: PlaybackRateKey;
 hasPlayerError: boolean;
 isLoadingCaptions: boolean;
 isLongVideo: boolean;
 onPlaybackRateChange: (rate: PlaybackRateKey) => void;
 onOpenManualDialog: () => void;
}) {
 if (isDictationMode) {
  return (
   <DictationSlot
    dictation={dictation}
    totalSegments={support.effectiveSegments.length}
    playbackRate={playbackRate}
    hasPlayerError={hasPlayerError}
    onPlaybackRateChange={onPlaybackRateChange}
   />
  );
 }
 if (isEchoMode && echoSession.summaryOpen) {
  return (
   <EchoSummarySlot
    echoSession={echoSession}
    title={title}
    segments={support.effectiveSegments}
    isTimed={support.isTimed}
   />
  );
 }
 if (support.effectiveSegments.length > 0) return sentenceCard;
 return (
  <ShadowingNoScriptPanel
   isLoadingCaptions={isLoadingCaptions}
   aiPending={support.transcriptionPending}
   aiError={support.transcriptionError}
   isLongVideo={isLongVideo}
   onOpenManualDialog={onOpenManualDialog}
   onGenerate={support.generate}
  />
 );
}

function ShadowingActiveSession({
 videoId,
 requestedMode,
 transcriptData,
 isTranscriptPending,
 isTranscriptError,
 savedProgress,
 onSaveProgress,
 onChangeVideo,
}: {
 videoId: string;
 requestedMode: PracticeMode;
 transcriptData?: YoutubeTranscriptResponse;
 isTranscriptPending: boolean;
 isTranscriptError: boolean;
 savedProgress?: ShadowingProgress;
 onSaveProgress: (progress: ShadowingProgress) => boolean;
 onChangeVideo: () => void;
}) {
 const t = useTranslations("YoutubeShadowing");
 const player = useYoutubePlayer(videoId);

 const [manualScript, setManualScript] = useState<ParsedManualScript>();
 const support = useShadowingSupport({
  videoId,
  transcript: transcriptData,
  transcriptFailed: isTranscriptError,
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
 const hasScript = effectiveSegments.length > 0;
 const canUseDictation = isTimed && hasScript;
 const isDictationMode = requestedMode === practiceModeSchema.enum.dictation && canUseDictation;
 const wantsEcho = requestedMode === practiceModeSchema.enum.echo;
 // Listen and repeat runs on sentences; before there are any, on a stretch the learner marks.
 const isEchoMode = wantsEcho && hasScript;
 const effectiveMode =
  isDictationMode || wantsEcho ? requestedMode : practiceModeSchema.enum.shadowing;
 const playback = useSegmentPlayback({
  player,
  segments: effectiveSegments,
  isTimed,
 });

 const title =
  videoId === CCTV_SAMPLE_ID
   ? t("progress.sampleTitle")
   : transcriptData?.title || player.videoTitle || savedProgress?.title || videoId;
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

 const echoSession = useEchoSession({
  videoId,
  segments: effectiveSegments,
  isTimed,
  initialIndex: savedProgress?.sentenceIndex ?? 0,
  player,
  playback,
  saveProgressAt,
 });
 const { practice, echo } = echoSession;

 const session = useShadowingSession({ player, activeIndex: playback.activeIndex });
 const chase = useChasePractice({
  segments: effectiveSegments,
  isTimed,
  activeIndex: playback.activeIndex,
  isShadowing: session.isShadowing || session.isRecording || session.isRequestingMic,
  getCurrentMs: player.getCurrentMs,
  playRange: playback.playRange,
  cancelAutoStop: playback.cancelAutoStop,
  pauseVideo: player.pause,
  selectSegment: playback.selectSegment,
  startShadowing: session.startShadowing,
  stopShadowing: session.stopShadowing,
  rateSentence: practice.rate,
  saveProgressAt,
 });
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
 const stopChaseLoop = chase.stopLoop;
 const handleBeforeModeChange = useCallback(
  (nextMode: PracticeMode) => {
   settleEcho();
   stopChaseLoop();
   if (nextMode === practiceModeSchema.enum.shadowing) {
    cancelAutoStop();
   } else {
    if (isShadowingOrRecording) stopShadowing();
    disableLoop();
   }
  },
  [cancelAutoStop, disableLoop, isShadowingOrRecording, settleEcho, stopChaseLoop, stopShadowing],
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
  if (saved) toast.success(t("progress.saved"));
  else toast.error(t("progress.saveFailed"));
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

 const isLongVideo = videoDurationMs > MAX_SHADOWING_VIDEO_SECONDS * 1000;

 // The sentence being repeated, or the one the video is on when speaking along.
 const shownSentenceIndex = isEchoMode ? echo.currentIndex : Math.max(0, playback.activeIndex);
 const shownSegment = isEchoMode ? echo.currentSegment : effectiveSegments[shownSentenceIndex];
 const showSentence =
  !isDictationMode && shownSegment !== undefined && !(isEchoMode && echoSession.summaryOpen);

 const shortcutsEnabled = !manualDialogOpen && player.errorCode === 0;
 const selectSentence = isDictationMode
  ? dictation.goTo
  : isEchoMode
    ? echoSession.selectSentence
    : playback.selectSegment;
 const sentenceCard = showSentence ? (
  <PracticeSentenceCard
   sentenceIndex={shownSentenceIndex}
   sentenceCount={effectiveSegments.length}
   segment={shownSegment}
   isTimed={isTimed}
   support={support}
   displayMode={displayMode}
   playbackRate={playbackRate}
   player={player}
   onDisplayModeChange={setDisplayMode}
   onPlaybackRateChange={handlePlaybackRateChange}
  />
 ) : null;
 return (
  <>
   <ShadowingHeaderContext
    title={title}
    channelName={player.channelName}
    mode={effectiveMode}
    canUseDictation={canUseDictation}
    savedProgress={isTimed && !player.isReady ? undefined : savedProgress}
    canSave={effectiveSegments.length > 0}
    canTranscribeAgain={source === "gemini" && !support.transcriptionPending}
    recordingCount={session.recordings.length}
    actions={{
     beforeModeChange: handleBeforeModeChange,
     changeVideo: onChangeVideo,
     pasteScript: openManualDialog,
     transcribeAgain: support.generate,
     saveProgress: handleSaveProgress,
     resumeProgress,
     openRecordings: openRecordingsDialog,
    }}
   />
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
    hasSentenceCard={sentenceCard !== null}
    modeSwitchSlot={
     <PracticeModeSwitch
      value={effectiveMode}
      canUseDictation={canUseDictation}
      showUpcoming={false}
      onBeforeChange={handleBeforeModeChange}
     />
    }
    sideSlot={
     <ShadowingSideSlot
      isDictationMode={isDictationMode}
      isEchoMode={isEchoMode}
      echoSession={echoSession}
      dictation={dictation}
      support={support}
      title={title}
      sentenceCard={sentenceCard}
      playbackRate={playbackRate}
      hasPlayerError={player.errorCode !== 0}
      isLoadingCaptions={isTranscriptPending}
      isLongVideo={isLongVideo}
      onPlaybackRateChange={handlePlaybackRateChange}
      onOpenManualDialog={openManualDialog}
     />
    }
    practiceSlot={
     isEchoMode ? (
      <EchoPracticeSlot
       echoSession={echoSession}
       isTimed={isTimed}
       isVideoPlaying={player.isPlaying}
       shortcutsEnabled={shortcutsEnabled}
      />
     ) : wantsEcho ? (
      <FreeEchoSlot
       chase={chase}
       player={player}
       playback={playback}
       durationMs={videoDurationMs}
       shortcutsEnabled={shortcutsEnabled}
      />
     ) : null
    }
    rangeSlot={
     <ChaseSlot chase={chase} isBusy={isShadowingOrRecording || session.isRequestingMic} />
    }
    scriptSlot={
     <ShadowingScriptSection
      support={support}
      activeIndex={scriptActiveIndex}
      isTextHidden={isDictationMode || displayMode === scriptDisplayModeSchema.enum.hidden}
      ratings={practice.ratings}
      ratedCount={practice.ratedCount}
      dictationScores={isDictationMode ? dictation.scores : []}
      onSelectSegment={selectSentence}
      onStepManual={playback.stepManual}
     />
    }
    onStartShadowing={chase.start}
    onStopShadowing={session.stopShadowing}
    onReplaySentence={playback.replayActive}
    onToggleLoop={playback.toggleLoop}
    onPlaybackRateChange={handlePlaybackRateChange}
    onOpenRecordingsDialog={openRecordingsDialog}
   />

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

 return (
  <div
   data-page
   className="@container flex h-full min-h-0 w-full min-w-0 flex-col overflow-y-auto lg:overflow-hidden"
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
      onChangeVideo={() => setChangeVideoOpen(true)}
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
