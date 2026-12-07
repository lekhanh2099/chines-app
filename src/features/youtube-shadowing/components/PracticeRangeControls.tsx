"use client";

import { Repeat, X } from "lucide-react";
import { useTranslations } from "next-intl";

import { Button } from "@/components/ui/actions/button";
import { Typography } from "@/components/ui/display/typography";
import {
 SegmentedControl,
 type SegmentedControlItem,
} from "@/components/ui/forms/segmented-control";

import { echoRatingSchema, type EchoRating } from "../model/echo-practice";
import { chaseLengthSchema, type ChaseLength, type PracticeRange } from "../model/practice-review";
import { formatTimestampMs } from "../model/time-format";

const MS_PER_SECOND = 1000;

function rangeSeconds(range: PracticeRange) {
 return Math.round((range.endMs - range.startMs) / MS_PER_SECOND);
}

/** Speak-along over a stretch of sentences: how long the stretch is, then a rating for all of it. */
export function ChaseRangeControls({
 range,
 length,
 isBusy,
 awaitingRating,
 onLengthChange,
 onRate,
}: {
 /** The stretch being recorded, or the one the next recording will cover. */
 range?: PracticeRange;
 length: ChaseLength;
 /** Recording or asking for the mic: the stretch cannot change now. */
 isBusy: boolean;
 awaitingRating: boolean;
 onLengthChange: (length: ChaseLength) => void;
 onRate: (rating: EchoRating) => void;
}) {
 const t = useTranslations("YoutubeShadowing.chase");
 const lengthItems: SegmentedControlItem<ChaseLength>[] = chaseLengthSchema.options.map(
  (option) => ({
   key: option,
   label:
    option === chaseLengthSchema.enum.all
     ? t("lengthAll")
     : t("lengthSentences", { count: option }),
   disabled: isBusy,
  }),
 );

 return (
  <div className="grid min-w-0 gap-2">
   <div className="flex min-w-0 flex-wrap items-center justify-between gap-2">
    <Typography as="p" variant="bodySmall" tone="secondary" aria-live="polite">
     {range
      ? t("range", {
         first: range.firstIndex + 1,
         last: range.lastIndex + 1,
         seconds: rangeSeconds(range),
        })
      : t("noRange")}
    </Typography>
    <SegmentedControl
     value={length}
     items={lengthItems}
     density="toolbar"
     layout="wrap"
     aria-label={t("lengthAria")}
     onChange={onLengthChange}
    />
   </div>
   {awaitingRating ? (
    <div className="flex min-w-0 flex-wrap items-center justify-between gap-2">
     <Typography as="p" variant="bodySmall">
      {t("ratePrompt")}
     </Typography>
     <div role="group" aria-label={t("ratePrompt")} className="flex min-w-0 flex-wrap gap-2">
      <Button
       type="button"
       variant="outline"
       size="toolbar"
       onClick={() => onRate(echoRatingSchema.enum.again)}
      >
       <span aria-hidden="true" className="size-2 shrink-0 rounded-full bg-danger" />
       {t("ratings.again")}
      </Button>
      <Button
       type="button"
       variant="outline"
       size="toolbar"
       onClick={() => onRate(echoRatingSchema.enum.ok)}
      >
       <span aria-hidden="true" className="size-2 shrink-0 rounded-full bg-warning" />
       {t("ratings.ok")}
      </Button>
      <Button type="button" size="toolbar" onClick={() => onRate(echoRatingSchema.enum.good)}>
       {t("ratings.good")}
      </Button>
     </div>
    </div>
   ) : (
    <Typography as="p" variant="caption" tone="muted">
     {t("hint")}
    </Typography>
   )}
  </div>
 );
}

/**
 * Free practice for a video without timed sentences: the learner marks where a stretch starts
 * and ends while watching, then loops it or speaks along with it.
 */
export function MarkedRangeControls({
 startMs,
 endMs,
 range,
 isBusy,
 isLooping,
 onMarkStart,
 onMarkEnd,
 onToggleLoop,
 onClear,
}: {
 /** -1 while a mark is not set. */
 startMs: number;
 endMs: number;
 range?: PracticeRange;
 isBusy: boolean;
 isLooping: boolean;
 onMarkStart: () => void;
 onMarkEnd: () => void;
 onToggleLoop: () => void;
 onClear: () => void;
}) {
 const t = useTranslations("YoutubeShadowing.freePractice");
 const hasMark = startMs >= 0 || endMs >= 0;

 return (
  <div className="grid min-w-0 gap-2">
   <div className="flex min-w-0 flex-wrap items-center gap-2">
    <Button type="button" variant="outline" size="toolbar" disabled={isBusy} onClick={onMarkStart}>
     {startMs >= 0 ? t("startAt", { time: formatTimestampMs(startMs) }) : t("markStart")}
    </Button>
    <Button type="button" variant="outline" size="toolbar" disabled={isBusy} onClick={onMarkEnd}>
     {endMs >= 0 ? t("endAt", { time: formatTimestampMs(endMs) }) : t("markEnd")}
    </Button>
    <Button
     type="button"
     variant={isLooping ? "active" : "outline"}
     size="toolbar"
     aria-pressed={isLooping}
     disabled={!range || isBusy}
     onClick={onToggleLoop}
    >
     <Repeat data-icon="inline-start" aria-hidden="true" />
     {t("loop")}
    </Button>
    {hasMark ? (
     <Button
      type="button"
      variant="ghost"
      size="icon-toolbar"
      aria-label={t("clear")}
      title={t("clear")}
      disabled={isBusy}
      onClick={onClear}
     >
      <X aria-hidden="true" />
     </Button>
    ) : null}
   </div>
   <Typography as="p" variant="caption" tone="muted" aria-live="polite">
    {range
     ? t("rangeReady", { seconds: rangeSeconds(range) })
     : startMs >= 0 && endMs >= 0
       ? t("rangeInvalid")
       : t("hint")}
   </Typography>
  </div>
 );
}
