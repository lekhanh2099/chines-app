"use client";

import { useCallback, useMemo, useSyncExternalStore } from "react";
import { KeyRound, TriangleAlert } from "lucide-react";
import { useTranslations } from "next-intl";

import { Button } from "@/components/ui/actions/button";
import { Chip } from "@/components/ui/actions/chip";
import { Typography } from "@/components/ui/display/typography";
import {
 HanziText,
 PinyinText,
} from "@/features/hanzihome/components/lesson-overview/hanzi-typography";
import { Link } from "@/i18n/navigation";
import { generateSmartPinyin } from "@/lib/pronunciation/pinyin-engine";

import type { YoutubePlayerController } from "../hooks/useYoutubePlayer";
import type { useShadowingSupport } from "../hooks/useYoutubeTranscript";
import { scriptDisplayModeSchema, type ScriptDisplayMode } from "../model/script-display";
import { estimateWordTimings } from "../model/transcript-segments";
import type { TranscriptSegment } from "../model/youtube-transcript.schemas";
import { playbackRateKeySchema, type PlaybackRateKey } from "./ShadowingPlayerPanel";

const SPEED_ORDER = [
 playbackRateKeySchema.enum["0.5"],
 playbackRateKeySchema.enum["0.75"],
 playbackRateKeySchema.enum["1"],
];

/** The sentence being practised: text, pinyin, meaning, and the word the speaker is on. */
export function PracticeSentenceCard({
 sentenceIndex,
 sentenceCount,
 segment,
 isTimed,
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
 isTimed: boolean;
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

 // Captions with per-word marks are exact; other timed scripts get an even spread by length.
 const wordTimings = useMemo(() => {
  if (isHidden || !isTimed) return undefined;
  return segment.wordTimings ?? estimateWordTimings(segment);
 }, [isHidden, isTimed, segment]);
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

 const rates = playbackRateKeySchema.enum;
 const speedLabels: Readonly<Record<PlaybackRateKey, string>> = {
  [rates["0.5"]]: t("controls.speed05"),
  [rates["0.75"]]: t("controls.speed075"),
  [rates["1"]]: t("echo.speedReal"),
 };

 return (
  <div className="flex min-w-0 flex-col gap-3">
   <div className="flex min-w-0 shrink-0 flex-wrap items-center justify-between gap-2">
    <Typography as="p" variant="label">
     {t("dictationMode.sentenceCounter", { current: sentenceIndex + 1, total: sentenceCount })}
    </Typography>
    <div role="group" aria-label={t("script.displayModeAria")} className="flex gap-1.5">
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
      disabled={translationPending && !translation}
      aria-busy={translationPending}
      onClick={support.toggleTranslation}
     >
      {translationPending && !translation ? t("ai.translating") : t("echo.showMeaning")}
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

   <div className="grid min-w-0 content-start gap-2" aria-live="polite">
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
     <div role="alert" className="flex min-w-0 items-start gap-2">
      <TriangleAlert aria-hidden="true" className="mt-0.5 size-4 shrink-0 text-warning-text" />
      <Typography as="p" variant="caption" tone="warning" className="min-w-0 flex-1">
       {translationError}
      </Typography>
      <Button variant="ghost" size="toolbar" className="shrink-0" asChild>
       <Link href="/settings?section=ai&panel=providers" prefetch={false}>
        <KeyRound data-icon="inline-start" aria-hidden="true" />
        {t("noScript.openKeySettings")}
       </Link>
      </Button>
     </div>
    ) : null}
   </div>

   <div
    role="group"
    aria-label={t("controls.speedAria")}
    className="mt-auto flex min-w-0 shrink-0 flex-wrap items-center gap-1.5"
   >
    <Typography as="span" variant="bodySmall" tone="muted">
     {t("controls.speedLabel")}
    </Typography>
    {SPEED_ORDER.map((rate) => (
     <Chip
      key={rate}
      size="sm"
      pressed={playbackRate === rate}
      onClick={() => onPlaybackRateChange(rate)}
     >
      {speedLabels[rate]}
     </Chip>
    ))}
   </div>
  </div>
 );
}
