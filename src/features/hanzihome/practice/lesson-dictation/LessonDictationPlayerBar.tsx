"use client";

import {
 CircleCheck,
 Pause,
 Play,
 Repeat,
 RotateCcw,
 SkipBack,
 SkipForward,
 Sparkles,
} from "lucide-react";
import { useTranslations } from "next-intl";

import { Button } from "@/components/ui/actions/button";
import { Typography } from "@/components/ui/display/typography";
import { SegmentedControl } from "@/components/ui/forms/segmented-control";
import {
 DropdownMenu,
 DropdownMenuContent,
 DropdownMenuLabel,
 DropdownMenuRadioGroup,
 DropdownMenuRadioItem,
 DropdownMenuTrigger,
} from "@/components/ui/overlays/dropdown-menu";
import { Spinner } from "@/components/ui/feedback/spinner";
import { cn } from "@/lib/utils";

import {
 DICTATION_PLAYBACK_RATES,
 LessonDictationMode,
 PASSAGE_SEEK_SECONDS,
 SENTENCE_SEEK_SECONDS,
 formatPlaybackClock,
 timelineWeights,
 type LessonDictationEntry,
} from "./lesson-dictation-model";
import { LessonDictationShortcutLegend } from "./LessonDictationShortcutLegend";
import { LessonDictationMobileMenu } from "./LessonDictationMobileMenu";
import type { useDictationTtsPrefetch } from "./useDictationTtsPrefetch";
import type { LessonDictationPlayback } from "./useLessonDictationPlayback";

export type LessonDictationEntryStatus = {
 checked: boolean;
 perfect: boolean;
};

/**
 * Transport for lesson dictation: play/pause, sentence and seek steps, mode,
 * loop and rate, over a timeline whose segments are the section's sentences.
 */
export function LessonDictationPlayerBar({
 entries,
 activeIndex,
 mode,
 playback,
 ttsPrefetch,
 statusById,
 onModeChange,
 onPrevious,
 onNext,
}: {
 entries: readonly LessonDictationEntry[];
 activeIndex: number;
 mode: LessonDictationMode;
 playback: LessonDictationPlayback;
 ttsPrefetch: ReturnType<typeof useDictationTtsPrefetch>;
 statusById: ReadonlyMap<string, LessonDictationEntryStatus>;
 onModeChange: (mode: LessonDictationMode) => void;
 onPrevious: () => void;
 onNext: () => void;
}) {
 const t = useTranslations("Dictation.lesson");
 const seekSeconds =
  mode === LessonDictationMode.Sentence ? SENTENCE_SEEK_SECONDS : PASSAGE_SEEK_SECONDS;
 const weights = timelineWeights(entries);
 const activeClip = entries[activeIndex]?.audio;
 const activeProgress =
  playback.usesRecording && mode === LessonDictationMode.Sentence && activeClip
   ? Math.min(1, Math.max(0, playback.elapsedSec / Math.max(0.1, playback.durationSec)))
   : 0;

 return (
  <section
   aria-label={t("overline")}
   className="grid min-w-0 gap-3 rounded-xl border border-border-default bg-surface px-3 py-3 shadow-theme-sm in-data-[room=open]:hidden max-sm:sticky max-sm:bottom-0 max-sm:order-last sm:sticky sm:top-0 sm:px-4 z-20"
  >
   <div className="flex min-w-0 flex-wrap items-center gap-x-4 gap-y-2">
    <div className="flex min-w-0 items-center gap-1.5 max-sm:grid max-sm:w-full max-sm:grid-cols-[1fr_auto_1fr]">
     <div className="justify-self-start sm:hidden">
      <LessonDictationMobileMenu
       mode={mode}
       playback={playback}
       ttsPrefetch={ttsPrefetch}
       onModeChange={onModeChange}
      />
     </div>
     <div className="flex min-w-0 items-center gap-1.5">
      <Button
       type="button"
       size="icon-toolbar"
       variant="outline"
       aria-label={t("previous")}
       disabled={activeIndex === 0}
       onClick={onPrevious}
      >
       <SkipBack aria-hidden="true" />
      </Button>
      {playback.usesRecording ? (
       <Button
        type="button"
        size="toolbar"
        variant="outline"
        aria-label={t("seekBack", { seconds: seekSeconds })}
        onClick={playback.seekBack}
        className="tabular-nums"
       >
        {t("seekBackShort", { seconds: seekSeconds })}
       </Button>
      ) : null}
      <Button
       type="button"
       size="icon-round"
       variant="default"
       aria-label={playback.isPlaying ? t("pause") : t("play")}
       aria-pressed={playback.isPlaying}
       disabled={playback.isLoading && !playback.isPlaying}
       onClick={playback.togglePlayback}
      >
       {playback.isLoading ? (
        <Spinner aria-label={t("loading")} />
       ) : playback.isPlaying ? (
        <Pause aria-hidden="true" />
       ) : (
        <Play aria-hidden="true" />
       )}
      </Button>
      {playback.usesRecording ? (
       <Button
        type="button"
        size="toolbar"
        variant="outline"
        aria-label={t("seekForward", { seconds: seekSeconds })}
        onClick={playback.seekForward}
        className="tabular-nums"
       >
        {t("seekForwardShort", { seconds: seekSeconds })}
       </Button>
      ) : null}
      <Button
       type="button"
       size="icon-toolbar"
       variant="outline"
       aria-label={t("next")}
       disabled={activeIndex >= entries.length - 1}
       onClick={onNext}
      >
       <SkipForward aria-hidden="true" />
      </Button>
     </div>
     <div className="justify-self-end sm:hidden">
      <Button
       type="button"
       size="icon-toolbar"
       variant="outline"
       aria-label={t("replay")}
       onClick={playback.replay}
      >
       <RotateCcw aria-hidden="true" />
      </Button>
     </div>
     <div className="grid min-w-0 gap-0.5 pl-1.5 max-sm:hidden">
      <Typography variant="label" clamp="one">
       {mode === LessonDictationMode.Sentence
        ? t("sentenceCounter", { current: activeIndex + 1, total: entries.length })
        : t("passageCounter", { current: activeIndex + 1 })}
      </Typography>
      <Typography variant="caption" tone="muted" className="tabular-nums" clamp="one">
       {playback.usesRecording
        ? t("clock", {
           elapsed: formatPlaybackClock(playback.elapsedSec),
           total: formatPlaybackClock(playback.durationSec),
          })
        : t("ttsClock")}
      </Typography>
     </div>
    </div>

    <div className="flex min-w-0 flex-wrap items-center gap-2 max-sm:hidden sm:ml-auto">
     <SegmentedControl<LessonDictationMode>
      className="w-auto"
      value={mode}
      items={[
       { key: LessonDictationMode.Sentence, label: t("sentenceMode") },
       { key: LessonDictationMode.Passage, label: t("passageMode") },
      ]}
      onChange={onModeChange}
      aria-label={t("modeAria")}
     />
     {mode === LessonDictationMode.Sentence ? (
      <Button
       type="button"
       size="toolbar"
       variant={playback.loop ? "active" : "outline"}
       aria-pressed={playback.loop}
       onClick={playback.toggleLoop}
      >
       <Repeat data-icon="inline-start" aria-hidden="true" />
       {t("loop")}
      </Button>
     ) : (
      <Button
       type="button"
       size="toolbar"
       variant={playback.pauseAfterSentence ? "active" : "outline"}
       aria-pressed={playback.pauseAfterSentence}
       onClick={playback.togglePauseAfterSentence}
      >
       {t("pauseAfter")}
      </Button>
     )}
     <DropdownMenu>
      <DropdownMenuTrigger asChild>
       <Button
        type="button"
        size="toolbar"
        variant="outline"
        aria-label={t("rateAria")}
        className="tabular-nums"
       >
        {t("rateValue", { rate: playback.rate })}
       </Button>
      </DropdownMenuTrigger>
      <DropdownMenuContent align="end">
       <DropdownMenuLabel>{t("rateAria")}</DropdownMenuLabel>
       <DropdownMenuRadioGroup
        value={String(playback.rate)}
        onValueChange={(value) => playback.changeRate(Number(value))}
       >
        {DICTATION_PLAYBACK_RATES.map((rate) => (
         <DropdownMenuRadioItem key={rate} value={String(rate)}>
          {t("rateValue", { rate })}
         </DropdownMenuRadioItem>
        ))}
       </DropdownMenuRadioGroup>
      </DropdownMenuContent>
     </DropdownMenu>
     {ttsPrefetch.total > 0 ? (
      <Button
       type="button"
       size="toolbar"
       variant={ttsPrefetch.ready ? "success" : "outline"}
       disabled={ttsPrefetch.running || ttsPrefetch.ready}
       title={t("prefetchHint")}
       onClick={ttsPrefetch.start}
      >
       {ttsPrefetch.running ? (
        <Spinner data-icon="inline-start" />
       ) : ttsPrefetch.ready ? (
        <CircleCheck data-icon="inline-start" aria-hidden="true" />
       ) : (
        <Sparkles data-icon="inline-start" aria-hidden="true" />
       )}
       {ttsPrefetch.running
        ? t("prefetchRunning", { done: ttsPrefetch.done, total: ttsPrefetch.total })
        : ttsPrefetch.ready
          ? t("prefetchReady")
          : t("prefetch", { count: ttsPrefetch.total })}
      </Button>
     ) : null}
     <div className="max-sm:hidden">
      <LessonDictationShortcutLegend />
     </div>
    </div>
   </div>

   <div
    aria-label={t("timelineAria")}
    role="img"
    className="flex h-2 min-w-0 items-stretch gap-0.5"
   >
    {entries.map((entry, index) => {
     const status = statusById.get(entry.id);
     const active = index === activeIndex;
     return (
      <div
       key={entry.id}
       className={cn(
        "relative min-w-0.5 overflow-hidden rounded-full",
        active
         ? "bg-primary/35"
         : status?.checked
           ? status.perfect
            ? "bg-success/70"
            : "bg-warning/70"
           : "bg-surface-muted",
       )}
       style={{ flexGrow: weights[index] ?? 1, flexBasis: 0 }}
      >
       {active ? (
        <div
         className="absolute inset-y-0 left-0 bg-primary"
         style={{
          width: `${(mode === LessonDictationMode.Passage || !playback.usesRecording ? 1 : activeProgress) * 100}%`,
         }}
        />
       ) : null}
      </div>
     );
    })}
   </div>
  </section>
 );
}
