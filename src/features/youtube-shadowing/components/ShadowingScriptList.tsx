"use client";

import { memo, useCallback, useEffect, useMemo, useRef, useSyncExternalStore } from "react";
import { ChevronLeft, ChevronRight, ClipboardPaste, Languages } from "lucide-react";
import { useTranslations } from "next-intl";
import { z } from "zod";

import { Button } from "@/components/ui/actions/button";
import { Badge } from "@/components/ui/display/badge";
import { Typography } from "@/components/ui/display/typography";
import {
 SegmentedControl,
 type SegmentedControlItem,
} from "@/components/ui/forms/segmented-control";
import { Card } from "@/components/ui/layout/card";
import {
 HanziText,
 PinyinText,
} from "@/features/hanzihome/components/lesson-overview/hanzi-typography";
import { generateSmartPinyin } from "@/lib/pronunciation/pinyin-engine";

import type { YoutubePlayerController } from "../hooks/useYoutubePlayer";
import { formatTimestampMs } from "../model/time-format";
import type { ShadowingProgress, TranscriptSegment } from "../model/youtube-transcript.schemas";

export const scriptDisplayModeSchema = z.enum(["hanzi", "pinyin", "hidden"]);
export type ScriptDisplayMode = z.infer<typeof scriptDisplayModeSchema>;

const USER_SCROLL_COOLDOWN_MS = 3000;

const ScriptRow = memo(function ScriptRow({
 index,
 isActive,
 marker,
 text,
 wordTimings,
 getCurrentMs,
 subscribeTime,
 pinyin,
 translation,
 displayMode,
 hiddenMask,
 dictationScore,
 isDictationMode,
 onSelect,
 onMountRow,
 onUnmountRow,
}: {
 index: number;
 isActive: boolean;
 marker: string;
 text: string;
 wordTimings: TranscriptSegment["wordTimings"];
 getCurrentMs: YoutubePlayerController["getCurrentMs"];
 subscribeTime: YoutubePlayerController["subscribeTime"];
 pinyin: string;
 translation: string;
 displayMode: ScriptDisplayMode;
 hiddenMask: string;
 dictationScore: number;
 isDictationMode: boolean;
 onSelect: (index: number) => void;
 onMountRow: (index: number, node: HTMLButtonElement) => void;
 onUnmountRow: (index: number) => void;
}) {
 const showMasked = isDictationMode
  ? dictationScore < 0
  : displayMode === scriptDisplayModeSchema.enum.hidden;
 const activeWordTimings = isActive && !showMasked ? wordTimings : undefined;
 const subscribeWord = useCallback(
  (listener: () => void) => (activeWordTimings ? subscribeTime(listener) : () => undefined),
  [subscribeTime, activeWordTimings],
 );
 const wordIndex = useSyncExternalStore(
  subscribeWord,
  () => {
   if (!activeWordTimings) return -1;
   const time = getCurrentMs();
   return activeWordTimings.findLastIndex((word) => word.startMs <= time && time < word.endMs);
  },
  () => -1,
 );
 const currentWord = activeWordTimings?.[wordIndex];

 const scoreTone = dictationScore === 100 ? "success" : dictationScore >= 60 ? "warning" : "danger";

 return (
  <div role="listitem" className="min-w-0">
   <Button
    ref={(node) => {
     if (node) onMountRow(index, node);
     else onUnmountRow(index);
    }}
    type="button"
    variant={isActive ? "active" : "navigation"}
    size="touch"
    align="start"
    wrap="normal"
    layout="grid"
    aria-current={isActive ? "true" : undefined}
    className="w-full"
    onClick={() => onSelect(index)}
   >
    <span
     className={
      isDictationMode
       ? "grid min-w-0 grid-cols-[auto_minmax(0,1fr)_auto] items-start gap-3"
       : "grid min-w-0 grid-cols-[auto_minmax(0,1fr)] items-start gap-3"
     }
    >
     <Typography as="span" variant="caption" tone="muted">
      {marker}
     </Typography>
     <span className={translation ? "grid min-w-0 gap-1" : "grid min-w-0 gap-0.5"}>
      {showMasked ? (
       <Typography as="span" variant="bodySmall" tone="muted">
        {hiddenMask}
       </Typography>
      ) : (
       <>
        <HanziText as="span" size="large" wrapping="breakWords">
         {currentWord ? (
          <>
           {text.slice(0, currentWord.startIndex)}
           <mark className="bg-transparent text-accent-text underline decoration-2 underline-offset-4">
            {text.slice(currentWord.startIndex, currentWord.endIndex)}
           </mark>
           {text.slice(currentWord.endIndex)}
          </>
         ) : (
          text
         )}
        </HanziText>
        {!isDictationMode && displayMode === scriptDisplayModeSchema.enum.pinyin && pinyin ? (
         <PinyinText as="span" variant="bodySmall" tone="secondary" wrapping="breakWords">
          {pinyin}
         </PinyinText>
        ) : null}
        {!isDictationMode && translation ? (
         <Typography as="span" variant="bodySmall" tone="secondary" lang="vi">
          {translation}
         </Typography>
        ) : null}
       </>
      )}
     </span>
     {isDictationMode && dictationScore >= 0 ? (
      <Typography as="span" variant="caption" tone={scoreTone}>
       {`${dictationScore}%`}
      </Typography>
     ) : null}
    </span>
   </Button>
  </div>
 );
});

export function ShadowingScriptList({
 segments,
 isTimed,
 source,
 activeIndex,
 isPlaying,
 getCurrentMs,
 subscribeTime,
 displayMode,
 isDictationMode = false,
 dictationScores = [],
 translations,
 translationPending,
 translationError,
 translationVisible,
 onToggleTranslation,
 onDisplayModeChange,
 onSelectSegment,
 onOpenManualDialog,
 onStepManual,
}: {
 segments: TranscriptSegment[];
 isTimed: boolean;
 source: ShadowingProgress["source"];
 activeIndex: number;
 isPlaying: boolean;
 getCurrentMs: YoutubePlayerController["getCurrentMs"];
 subscribeTime: YoutubePlayerController["subscribeTime"];
 displayMode: ScriptDisplayMode;
 isDictationMode?: boolean;
 dictationScores?: number[];
 translations: string[];
 translationPending: boolean;
 translationError: string;
 translationVisible: boolean;
 onToggleTranslation: () => void;
 onDisplayModeChange: (mode: ScriptDisplayMode) => void;
 onSelectSegment: (index: number) => void;
 onOpenManualDialog: () => void;
 onStepManual: (delta: number) => void;
}) {
 const t = useTranslations("YoutubeShadowing");
 const listPaneRef = useRef<HTMLDivElement>(null);
 const rowRefs = useRef<Map<number, HTMLButtonElement>>(new Map());
 const lastUserScrollAtRef = useRef(0);

 const displayItems: SegmentedControlItem<ScriptDisplayMode>[] = useMemo(
  () => [
   { key: "hanzi", label: t("script.modeHanzi") },
   { key: "pinyin", label: t("script.modePinyin") },
   { key: "hidden", label: t("script.modeHidden") },
  ],
  [t],
 );

 const pinyinList = useMemo(() => {
  if (isDictationMode || displayMode !== scriptDisplayModeSchema.enum.pinyin) return [];
  return segments.map((segment) => generateSmartPinyin(segment.text).pinyin);
 }, [displayMode, isDictationMode, segments]);

 const handleMountRow = useCallback((index: number, node: HTMLButtonElement) => {
  rowRefs.current.set(index, node);
 }, []);

 const handleUnmountRow = useCallback((index: number) => {
  rowRefs.current.delete(index);
 }, []);

 useEffect(() => {
  const pane = listPaneRef.current;
  if (!pane) return;

  const markUserScroll = () => {
   lastUserScrollAtRef.current = Date.now();
  };

  pane.addEventListener("wheel", markUserScroll, { passive: true });
  pane.addEventListener("touchmove", markUserScroll, { passive: true });
  pane.addEventListener("pointerdown", markUserScroll, { passive: true });
  return () => {
   pane.removeEventListener("wheel", markUserScroll);
   pane.removeEventListener("touchmove", markUserScroll);
   pane.removeEventListener("pointerdown", markUserScroll);
  };
 }, []);

 useEffect(() => {
  if (activeIndex < 0) return;
  if (!isDictationMode && (!isTimed || !isPlaying)) return;
  if (!isDictationMode && Date.now() - lastUserScrollAtRef.current < USER_SCROLL_COOLDOWN_MS) {
   return;
  }

  const pane = listPaneRef.current;
  const activeRow = rowRefs.current.get(activeIndex);
  if (!pane || !activeRow) return;

  const prefersReducedMotion =
   typeof window !== "undefined" && window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  const targetTop = Math.max(
   0,
   activeRow.offsetTop - (pane.clientHeight - activeRow.offsetHeight) / 2,
  );
  pane.scrollTo({
   top: targetTop,
   behavior: prefersReducedMotion ? "auto" : "smooth",
  });
 }, [activeIndex, isDictationMode, isPlaying, isTimed]);

 const hiddenMask = t("script.hiddenMask");
 const hasKaraokeTiming = isTimed && source === "youtube" && !isDictationMode;

 return (
  <Card
   variant="section"
   padding="sm"
   className="flex min-w-0 flex-col gap-3 lg:h-full lg:min-h-0 lg:overflow-hidden"
  >
   <div className="grid min-w-0 shrink-0 gap-2">
    <div className="flex min-w-0 items-center justify-between gap-2">
     {!isDictationMode ? (
      <div className="min-w-0">
       <SegmentedControl
        value={displayMode}
        items={displayItems}
        density="toolbar"
        layout="wrap"
        aria-label={t("script.displayModeAria")}
        onChange={onDisplayModeChange}
       />
      </div>
     ) : null}
     <Button
      type="button"
      variant="outline"
      size="toolbar"
      title={t("script.pasteAnother")}
      disabled={translationPending}
      onClick={onOpenManualDialog}
     >
      <ClipboardPaste data-icon="inline-start" aria-hidden="true" />
      <span className="sr-only sm:not-sr-only">{t("script.pasteAnother")}</span>
     </Button>
    </div>

    <div className="flex min-w-0 flex-wrap items-center gap-2">
     <Typography as="span" variant="caption" tone="muted">
      {t("script.segmentCount", { count: segments.length })}
     </Typography>
     <Badge variant="default" size="sm" casing="natural">
      {source === "manual"
       ? t("script.manualBadge")
       : source === "gemini"
         ? t("ai.generated")
         : t("script.youtubeBadge")}
     </Badge>
     {!isDictationMode && displayMode !== scriptDisplayModeSchema.enum.hidden ? (
      <Button
       type="button"
       variant={translationVisible ? "active" : "outline"}
       size="toolbar"
       disabled={translationPending}
       aria-busy={translationPending}
       aria-pressed={translationVisible}
       onClick={onToggleTranslation}
      >
       <Languages data-icon="inline-start" aria-hidden="true" />
       {translationPending
        ? t("ai.translating")
        : translationVisible
          ? t("ai.hideTranslation")
          : t("ai.translate")}
      </Button>
     ) : null}
    </div>
   </div>

   {translationError ? (
    <Typography as="p" variant="caption" tone="warning" role="alert">
     {translationError}
    </Typography>
   ) : null}

   {!isTimed ? (
    <div className="flex min-w-0 shrink-0 flex-wrap items-center justify-between gap-2">
     <Typography as="p" variant="caption" tone="muted">
      {t("script.untimedBanner")}
     </Typography>
     <div className="flex items-center gap-2">
      <Button
       type="button"
       variant="outline"
       size="toolbar"
       disabled={activeIndex <= 0}
       onClick={() => onStepManual(-1)}
      >
       <ChevronLeft data-icon="inline-start" aria-hidden="true" />
       {t("script.previousSentence")}
      </Button>
      <Button
       type="button"
       variant="outline"
       size="toolbar"
       disabled={activeIndex >= segments.length - 1}
       onClick={() => onStepManual(1)}
      >
       {t("script.nextSentence")}
       <ChevronRight data-icon="inline-end" aria-hidden="true" />
      </Button>
     </div>
    </div>
   ) : null}

   <div
    ref={listPaneRef}
    tabIndex={0}
    role="list"
    aria-label={t("script.listAria")}
    className="relative grid max-h-96 min-h-0 flex-1 content-start gap-1 overflow-y-auto scrollbar-soft lg:max-h-none lg:overscroll-contain"
   >
    {segments.map((segment, index) => (
     <ScriptRow
      key={`${segment.startMs}-${index}`}
      index={index}
      isActive={index === activeIndex}
      marker={isTimed ? formatTimestampMs(segment.startMs) : `${index + 1}`}
      text={segment.text}
      wordTimings={hasKaraokeTiming ? segment.wordTimings : undefined}
      getCurrentMs={getCurrentMs}
      subscribeTime={subscribeTime}
      pinyin={pinyinList[index] ?? ""}
      translation={translations[index] ?? ""}
      displayMode={displayMode}
      hiddenMask={hiddenMask}
      dictationScore={dictationScores[index] ?? -1}
      isDictationMode={isDictationMode}
      onSelect={onSelectSegment}
      onMountRow={handleMountRow}
      onUnmountRow={handleUnmountRow}
     />
    ))}
   </div>
  </Card>
 );
}
