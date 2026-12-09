"use client";

import { useCallback, useMemo, useSyncExternalStore } from "react";
import { useTranslations } from "next-intl";

import { Chip } from "@/components/ui/actions/chip";
import { Typography } from "@/components/ui/display/typography";
import {
 HanziText,
 PinyinText,
} from "@/features/hanzihome/components/lesson-overview/hanzi-typography";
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

/** The sentence beside the video: text, pinyin, meaning, and the word the speaker is on. */
export function PracticeSentenceCard({
 sentenceIndex,
 sentenceCount,
 segment,
 isTimed,
 support,
 displayMode,
 playbackRate,
 player,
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
 player: Pick<YoutubePlayerController, "getCurrentMs" | "subscribeTime">;
 onDisplayModeChange: (mode: ScriptDisplayMode) => void;
 onPlaybackRateChange: (rate: PlaybackRateKey) => void;
}) {
 const t = useTranslations("YoutubeShadowing");
 const { getCurrentMs, subscribeTime } = player;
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
  <div className="flex h-full min-w-0 flex-col justify-between gap-3">
   <div className="grid min-w-0 content-start gap-2.5">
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
       title={translationError || undefined}
       onClick={support.toggleTranslation}
      >
       {translationPending && !translation
        ? t("ai.translating")
        : translationError && !translation
          ? t("echo.translationFailed")
          : t("echo.showMeaning")}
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
    </div>
   </div>

   <div
    role="group"
    aria-label={t("controls.speedAria")}
    className="flex min-w-0 shrink-0 flex-wrap items-center gap-1.5"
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
