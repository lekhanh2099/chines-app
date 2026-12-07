"use client";

import { useCallback, useMemo, useSyncExternalStore } from "react";
import { useTranslations } from "next-intl";

import { Chip } from "@/components/ui/actions/chip";
import { Typography } from "@/components/ui/display/typography";
import {
 SegmentedControl,
 type SegmentedControlItem,
} from "@/components/ui/forms/segmented-control";
import {
 HanziText,
 PinyinText,
} from "@/features/hanzihome/components/lesson-overview/hanzi-typography";
import { generateSmartPinyin } from "@/lib/pronunciation/pinyin-engine";

import type { YoutubePlayerController } from "../hooks/useYoutubePlayer";
import type { useShadowingSupport } from "../hooks/useYoutubeTranscript";
import type { TranscriptSegment } from "../model/youtube-transcript.schemas";
import type { PlaybackRateKey } from "./ShadowingPlayerPanel";
import { scriptDisplayModeSchema, type ScriptDisplayMode } from "./ShadowingScriptList";

export function EchoSentenceCard({
 sentenceIndex,
 sentenceCount,
 segment,
 support,
 displayMode,
 playbackRate,
 getCurrentMs,
 subscribeTime,
 onDisplayModeChange,
 onPlaybackRateChange,
}: {
 sentenceIndex: number;
 sentenceCount: number;
 segment: TranscriptSegment;
 support: ReturnType<typeof useShadowingSupport>;
 displayMode: ScriptDisplayMode;
 playbackRate: PlaybackRateKey;
 getCurrentMs: YoutubePlayerController["getCurrentMs"];
 subscribeTime: YoutubePlayerController["subscribeTime"];
 onDisplayModeChange: (mode: ScriptDisplayMode) => void;
 onPlaybackRateChange: (rate: PlaybackRateKey) => void;
}) {
 const t = useTranslations("YoutubeShadowing");
 const { translationVisible, translationPending, translationError } = support;
 const translation = support.translations[sentenceIndex] ?? "";
 const modes = scriptDisplayModeSchema.enum;
 const isHidden = displayMode === modes.hidden;
 const showPinyin = displayMode === modes.pinyin;
 const pinyin = useMemo(
  () => (showPinyin ? generateSmartPinyin(segment.text).pinyin : ""),
  [segment.text, showPinyin],
 );

 const wordTimings = isHidden ? undefined : segment.wordTimings;
 const subscribeWord = useCallback(
  (listener: () => void) => (wordTimings ? subscribeTime(listener) : () => undefined),
  [subscribeTime, wordTimings],
 );
 const wordIndex = useSyncExternalStore(
  subscribeWord,
  () => {
   if (!wordTimings) return -1;
   const time = getCurrentMs();
   return wordTimings.findLastIndex((word) => word.startMs <= time && time < word.endMs);
  },
  () => -1,
 );
 const currentWord = wordTimings?.[wordIndex];

 const speedItems: SegmentedControlItem<PlaybackRateKey>[] = [
  { key: "0.5", label: t("controls.speed05") },
  { key: "0.75", label: t("controls.speed075") },
  { key: "1", label: t("echo.speedReal") },
 ];

 return (
  <div className="grid min-w-0 content-start gap-3">
   <div className="flex min-w-0 flex-wrap items-center justify-between gap-2">
    <Typography as="p" variant="label">
     {t("dictationMode.sentenceCounter", { current: sentenceIndex + 1, total: sentenceCount })}
    </Typography>
    <div className="flex min-w-0 flex-wrap items-center gap-1.5">
     <Chip
      size="sm"
      pressed={showPinyin}
      onClick={() => onDisplayModeChange(showPinyin ? modes.hanzi : modes.pinyin)}
     >
      {t("echo.showPinyin")}
     </Chip>
     <Chip
      size="sm"
      pressed={translationVisible}
      disabled={translationPending}
      aria-busy={translationPending}
      onClick={support.toggleTranslation}
     >
      {translationPending ? t("ai.translating") : t("echo.showMeaning")}
     </Chip>
     <Chip
      size="sm"
      pressed={isHidden}
      onClick={() => onDisplayModeChange(isHidden ? modes.hanzi : modes.hidden)}
     >
      {t("echo.hideText")}
     </Chip>
    </div>
   </div>

   <div className="grid min-w-0 gap-2" aria-live="polite">
    {isHidden ? (
     <Typography as="p" variant="body" tone="muted">
      {t("echo.textHidden")}
     </Typography>
    ) : (
     <>
      {pinyin ? (
       <PinyinText as="p" variant="bodySmall" tone="accent" wrapping="breakWords">
        {pinyin}
       </PinyinText>
      ) : null}
      <HanziText as="p" size="card" wrapping="breakWords">
       {currentWord ? (
        <>
         {segment.text.slice(0, currentWord.startIndex)}
         <mark className="bg-transparent text-accent-text">
          {segment.text.slice(currentWord.startIndex, currentWord.endIndex)}
         </mark>
         {segment.text.slice(currentWord.endIndex)}
        </>
       ) : (
        segment.text
       )}
      </HanziText>
     </>
    )}
    {translationVisible && translation ? (
     <Typography as="p" variant="bodySmall" tone="secondary" lang="vi">
      {translation}
     </Typography>
    ) : null}
    {translationError ? (
     <Typography as="p" variant="caption" tone="warning" role="alert">
      {translationError}
     </Typography>
    ) : null}
   </div>

   <div className="flex min-w-0 flex-wrap items-center gap-2">
    <Typography as="span" variant="caption" tone="muted">
     {t("controls.speedLabel")}
    </Typography>
    <SegmentedControl
     value={playbackRate}
     items={speedItems}
     density="toolbar"
     layout="wrap"
     aria-label={t("controls.speedAria")}
     onChange={onPlaybackRateChange}
    />
   </div>
  </div>
 );
}
