"use client";

import { useCallback, useId, useRef, useState } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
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
import { useClientSession } from "@/components/providers/QueryProvider";
import { Button } from "@/components/ui/actions/button";
import { Link } from "@/i18n/navigation";
import { decodeJson, encodeJson } from "@/lib/schema/storage";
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
import { useSegmentPlayback } from "./hooks/useSegmentPlayback";
import { useShadowingSession } from "./hooks/useShadowingSession";
import { useVideoDictation } from "./hooks/useVideoDictation";
import { useYoutubePlayer } from "./hooks/useYoutubePlayer";
import { useShadowingSupport, useYoutubeTranscript } from "./hooks/useYoutubeTranscript";
import { formatTimestampMs } from "./model/time-format";
import type { ParsedManualScript } from "./model/manual-script";
import { parsePracticeMode, practiceModeSchema, type PracticeMode } from "./model/practice-mode";
import {
 MAX_SHADOWING_VIDEO_SECONDS,
 shadowingHistorySchema,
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

function ScriptLoadingSkeleton() {
 return (
  <Card
   variant="section"
   padding="md"
   className="grid h-full min-h-0 min-w-0 content-start gap-3 overflow-y-auto"
   aria-busy="true"
  >
   <div className="h-9 w-2/3 animate-pulse rounded-lg bg-bg-subtle" />
   <div className="grid gap-2">
    <div className="h-12 w-full animate-pulse rounded-lg bg-bg-subtle" />
    <div className="h-12 w-full animate-pulse rounded-lg bg-bg-subtle" />
    <div className="h-12 w-full animate-pulse rounded-lg bg-bg-subtle" />
    <div className="h-12 w-full animate-pulse rounded-lg bg-bg-subtle" />
    <div className="h-12 w-full animate-pulse rounded-lg bg-bg-subtle" />
   </div>
  </Card>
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
 const canUseDictation = isTimed && effectiveSegments.length > 0;
 const isDictationMode = requestedMode === practiceModeSchema.enum.dictation && canUseDictation;
 const effectiveMode = isDictationMode ? requestedMode : practiceModeSchema.enum.shadowing;
 const playback = useSegmentPlayback({
  player,
  segments: effectiveSegments,
  isTimed,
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
 const handleApplyManualScript = useCallback(
  (parsed: ParsedManualScript) => {
   setManualScript(parsed);
   resetManualAndLoop();
   resetDictation();
  },
  [resetDictation, resetManualAndLoop],
 );

 const stopShadowing = session.stopShadowing;
 const isShadowingOrRecording = session.isShadowing || session.isRecording;
 const disableLoop = playback.disableLoop;
 const cancelAutoStop = playback.cancelAutoStop;
 const handleBeforeModeChange = useCallback(
  (nextMode: PracticeMode) => {
   if (nextMode === practiceModeSchema.enum.dictation) {
    if (isShadowingOrRecording) stopShadowing();
    disableLoop();
   } else {
    cancelAutoStop();
   }
  },
  [cancelAutoStop, disableLoop, isShadowingOrRecording, stopShadowing],
 );

 const openManualDialog = useCallback(() => setManualDialogOpen(true), []);
 const openRecordingsDialog = useCallback(() => setRecordingsDialogOpen(true), []);

 const sentenceIndex = Math.max(0, isDictationMode ? dictation.currentIndex : playback.activeIndex);
 const title =
  videoId === CCTV_SAMPLE_ID
   ? t("progress.sampleTitle")
   : transcriptData?.title || savedProgress?.title || videoId;
 const handleSaveProgress = () => {
  const saved = onSaveProgress({
   videoId,
   title,
   positionMs: Math.round(player.getCurrentMs()),
   sentenceIndex,
   mode: effectiveMode,
   savedAt: new Date().toISOString(),
   source,
   isTimed,
   segments: effectiveSegments,
   translations,
  });
  setSaveMessage(saved ? t("progress.saved") : t("progress.saveFailed"));
 };
 const resumeProgress = () => {
  if (!savedProgress) return;
  if (isDictationMode) dictation.goTo(savedProgress.sentenceIndex);
  else if (isTimed) player.seekTo(savedProgress.positionMs);
  else playback.selectSegment(savedProgress.sentenceIndex);
 };
 const videoDurationMs =
  player.durationMs > 0 ? player.durationMs : (transcriptData?.lengthSeconds ?? 0) * 1000;

 const canGenerate = videoDurationMs <= MAX_SHADOWING_VIDEO_SECONDS * 1000;

 return (
  <>
   <header className="flex shrink-0 items-center justify-between gap-3 py-1 sm:gap-4">
    <div className="min-w-0 flex-1">
     <Typography as="h1" variant="sectionTitle" clamp="one">
      {title}
     </Typography>
     <Typography as="p" variant="caption" tone="muted" aria-live="polite">
      {saveMessage ||
       (effectiveSegments.length > 0
        ? t("progress.position", { current: sentenceIndex + 1, total: effectiveSegments.length })
        : videoId === CCTV_SAMPLE_ID
          ? t("progress.sampleDescription")
          : "")}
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
       disabled={isTimed && !player.isReady}
       onClick={resumeProgress}
      >
       <Play data-icon="inline-start" aria-hidden="true" />
       <span className="sr-only sm:not-sr-only">
        {t("progress.resume", {
         time: isTimed
          ? formatTimestampMs(savedProgress.positionMs)
          : String(savedProgress.sentenceIndex + 1),
        })}
       </span>
      </Button>
     ) : null}
     {effectiveSegments.length > 0 ? (
      <Button variant="outline" size="compact" onClick={handleSaveProgress}>
       <Bookmark data-icon="inline-start" aria-hidden="true" />
       <span className="sr-only sm:not-sr-only">{t("progress.save")}</span>
      </Button>
     ) : null}
    </div>
   </header>
   <div className="grid min-w-0 gap-3 lg:min-h-0 lg:flex-1 lg:grid-cols-[minmax(0,5fr)_minmax(0,7fr)] lg:grid-rows-1 lg:gap-4">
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
       canUseDictation={canUseDictation}
       showUntimedHint={effectiveSegments.length > 0 && !isTimed}
       onBeforeChange={handleBeforeModeChange}
      />
     }
     dictationSlot={
      isDictationMode ? (
       <VideoDictationPanel
        currentIndex={dictation.currentIndex}
        totalSegments={effectiveSegments.length}
        expectedText={dictation.currentSegment?.text ?? ""}
        draft={dictation.draft}
        checked={dictation.checked}
        currentScore={dictation.currentResult?.score ?? 0}
        attemptedCount={dictation.summary.attempted}
        averageScore={dictation.summary.averageScore}
        playbackRate={playbackRate}
        hasPlayerError={player.errorCode !== 0}
        onDraftChange={dictation.setDraft}
        onCheck={dictation.check}
        onRetry={dictation.retry}
        onListen={dictation.listen}
        onPrevious={dictation.previous}
        onNext={dictation.next}
        onPlaybackRateChange={handlePlaybackRateChange}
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
       activeIndex={isDictationMode ? dictation.currentIndex : playback.activeIndex}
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
       onSelectSegment={isDictationMode ? dictation.goTo : playback.selectSegment}
       onOpenManualDialog={openManualDialog}
       onStepManual={playback.stepManual}
      />
     ) : isTranscriptPending ? (
      <ScriptLoadingSkeleton />
     ) : (
      <div className="h-full min-h-0 overflow-y-auto overscroll-contain scrollbar-soft">
       <ShadowingNoScriptPanel
        variant={
         isTranscriptError
          ? noScriptPanelVariantSchema.enum["fetch-error"]
          : noScriptPanelVariantSchema.enum["no-captions"]
        }
        errorCode={transcriptErrorCode}
        availableLanguages={transcriptData?.availableLanguages ?? []}
        onOpenManualDialog={openManualDialog}
        onRetry={onRetryTranscript}
        aiPending={support.transcriptionPending}
        aiError={support.transcriptionError}
        onGenerate={canGenerate ? support.generate : undefined}
       />
      </div>
     )}
    </div>
   </div>

   <ManualScriptDialog
    open={manualDialogOpen}
    onOpenChange={setManualDialogOpen}
    durationMs={videoDurationMs}
    onApply={handleApplyManualScript}
   />

   <Dialog open={recordingsDialogOpen} onOpenChange={setRecordingsDialogOpen}>
    <DialogContent size="md" scrollMode="content" closeLabel={t("recordings.dialogClose")}>
     <DialogHeader>
      <DialogTitle>{t("recordings.dialogTitle")}</DialogTitle>
     </DialogHeader>
     <DialogBody>
      <Typography as="p" variant="caption" tone="muted" className="flex items-center gap-2">
       <Headphones aria-hidden="true" className="size-4 shrink-0" />
       <span>{t("hints.headphones")}</span>
      </Typography>
      <ShadowingRecordings recordings={session.recordings} onDelete={session.deleteRecording} />
     </DialogBody>
    </DialogContent>
   </Dialog>
  </>
 );
}

export function YoutubeShadowingWorkspace() {
 const t = useTranslations("YoutubeShadowing");
 const searchParams = useSearchParams();
 const linkInputRef = useRef<HTMLInputElement>(null);
 const [changeVideoOpen, setChangeVideoOpen] = useState(false);
 const changeVideoFormId = useId();
 const { userId, isResolved } = useClientSession();
 const queryClient = useQueryClient();
 const storageKey = `hanzihome:shadowing-progress:v1:${userId ?? "guest"}`;
 const historyKey = ["youtube-shadowing", "progress", storageKey];
 const { data: progressHistory, isPending: isHistoryPending } = useQuery({
  queryKey: historyKey,
  enabled: isResolved,
  staleTime: Number.POSITIVE_INFINITY,
  queryFn: () => {
   try {
    return decodeJson(window.localStorage.getItem(storageKey) ?? "", shadowingHistorySchema) ?? [];
   } catch {
    return [];
   }
  },
 });
 const saveProgress = (progress: ShadowingProgress) => {
  if (!isResolved) return false;
  try {
   const current =
    decodeJson(window.localStorage.getItem(storageKey) ?? "", shadowingHistorySchema) ?? [];
   const history = [progress, ...current.filter((item) => item.videoId !== progress.videoId)];
   const encoded = encodeJson(history, shadowingHistorySchema);
   if (!encoded) return false;
   window.localStorage.setItem(storageKey, encoded);
   queryClient.setQueryData(historyKey, history);
   return true;
  } catch {
   return false;
  }
 };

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
    <div className="grid min-w-0 gap-5">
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
     <Card variant="section" padding="md" className="grid gap-2">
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
     </Card>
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
     <ScriptLoadingSkeleton />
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
