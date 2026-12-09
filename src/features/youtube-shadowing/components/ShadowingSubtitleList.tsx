"use client";

import { memo, useCallback, useEffect, useRef } from "react";
import { ChevronLeft, ChevronRight } from "lucide-react";
import { useTranslations } from "next-intl";

import { Button } from "@/components/ui/actions/button";
import { Typography } from "@/components/ui/display/typography";
import { HanziText } from "@/features/hanzihome/components/lesson-overview/hanzi-typography";

import { echoRatingSchema, type EchoRating } from "../model/echo-practice";
import { formatTimestampMs } from "../model/time-format";
import type { ShadowingProgress, TranscriptSegment } from "../model/youtube-transcript.schemas";

const USER_SCROLL_COOLDOWN_MS = 3000;

const RATING_DOT_CLASS: Readonly<Record<EchoRating, string>> = {
 [echoRatingSchema.enum.good]: "bg-success",
 [echoRatingSchema.enum.ok]: "bg-warning",
 [echoRatingSchema.enum.again]: "bg-danger",
};

const SubtitleRow = memo(function SubtitleRow({
 index,
 isActive,
 marker,
 text,
 rating,
 dictationScore,
 onSelect,
 onMountRow,
 onUnmountRow,
}: {
 index: number;
 isActive: boolean;
 marker: string;
 text: string;
 rating?: EchoRating;
 /** Negative when the sentence has no dictation score to show. */
 dictationScore: number;
 onSelect: (index: number) => void;
 onMountRow: (index: number, node: HTMLButtonElement) => void;
 onUnmountRow: (index: number) => void;
}) {
 const scoreTone = dictationScore === 100 ? "success" : dictationScore >= 60 ? "warning" : "danger";
 return (
  <li className="min-w-0">
   <Button
    ref={(node) => {
     if (node) onMountRow(index, node);
     else onUnmountRow(index);
    }}
    type="button"
    variant={isActive ? "active" : "navigation"}
    size="tabRail"
    align="start"
    wrap="normal"
    aria-current={isActive ? "true" : undefined}
    className="h-auto w-full py-2 [@media(pointer:coarse)]:h-auto"
    onClick={() => onSelect(index)}
   >
    <span
     aria-hidden="true"
     className={
      isActive
       ? "size-2 shrink-0 rounded-full bg-primary"
       : rating
         ? `size-2 shrink-0 rounded-full ${RATING_DOT_CLASS[rating]}`
         : "size-2 shrink-0 rounded-full border border-border-strong"
     }
    />
    <span className="w-9 shrink-0">
     <Typography as="span" variant="caption" tone="muted">
      {marker}
     </Typography>
    </span>
    <span className="min-w-0 flex-1">
     <HanziText as="span" size="medium" wrapping="breakWords" clamp="two">
      {text}
     </HanziText>
    </span>
    {dictationScore >= 0 ? (
     <Typography as="span" variant="caption" tone={scoreTone} className="shrink-0">
      {`${dictationScore}%`}
     </Typography>
    ) : null}
   </Button>
  </li>
 );
});

/** The subtitle column: one row per sentence, with how the learner rated it. */
export function ShadowingSubtitleList({
 segments,
 isTimed,
 source,
 activeIndex,
 isTextHidden,
 ratings,
 ratedCount,
 dictationScores,
 statusText,
 onSelectSegment,
 onStepManual,
}: {
 segments: TranscriptSegment[];
 isTimed: boolean;
 source: ShadowingProgress["source"];
 activeIndex: number;
 /** Hides every sentence; in dictation a sentence shows again once it has a score. */
 isTextHidden: boolean;
 ratings: Readonly<Record<string, EchoRating>>;
 ratedCount: number;
 dictationScores: number[];
 /** Replaces the practised count while something is running, for example a new transcript. */
 statusText: string;
 onSelectSegment: (index: number) => void;
 onStepManual: (delta: number) => void;
}) {
 const t = useTranslations("YoutubeShadowing");
 const listPaneRef = useRef<HTMLOListElement>(null);
 const rowRefs = useRef<Map<number, HTMLButtonElement>>(new Map());
 const lastUserScrollAtRef = useRef(0);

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
  return () => {
   pane.removeEventListener("wheel", markUserScroll);
   pane.removeEventListener("touchmove", markUserScroll);
  };
 }, []);

 // Keeps the current sentence in view unless the learner has just scrolled the list.
 useEffect(() => {
  if (activeIndex < 0) return;
  if (Date.now() - lastUserScrollAtRef.current < USER_SCROLL_COOLDOWN_MS) return;
  const pane = listPaneRef.current;
  const activeRow = rowRefs.current.get(activeIndex);
  if (!pane || !activeRow) return;
  const reduceMotion = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  pane.scrollTo({
   top: Math.max(0, activeRow.offsetTop - (pane.clientHeight - activeRow.offsetHeight) / 2),
   behavior: reduceMotion ? "auto" : "smooth",
  });
 }, [activeIndex]);

 const hiddenMask = t("script.hiddenMask");
 const sourceLabel =
  source === "manual"
   ? t("script.manualSource")
   : source === "gemini"
     ? t("script.geminiSource")
     : t("script.youtubeSource");

 return (
  <div className="flex min-h-0 min-w-0 flex-1 flex-col gap-0.5">
   <div className="flex min-w-0 shrink-0 items-center justify-between gap-3 px-2.5 pb-2.5">
    <Typography as="span" variant="bodySmall" tone="muted" clamp="one">
     {t("script.summary", { count: segments.length, source: sourceLabel })}
    </Typography>
    <Typography as="span" variant="bodySmall" tone="muted" className="shrink-0" aria-live="polite">
     {statusText || t("script.ratedCount", { count: ratedCount })}
    </Typography>
   </div>

   {!isTimed ? (
    <div className="flex min-w-0 shrink-0 items-center justify-between gap-2 px-2.5 pb-2">
     <Typography as="p" variant="caption" tone="muted" className="min-w-0 flex-1">
      {t("script.untimedBanner")}
     </Typography>
     <div className="flex shrink-0 items-center gap-1">
      <Button
       type="button"
       variant="outline"
       size="icon-toolbar"
       disabled={activeIndex <= 0}
       aria-label={t("script.previousSentence")}
       onClick={() => onStepManual(-1)}
      >
       <ChevronLeft aria-hidden="true" />
      </Button>
      <Button
       type="button"
       variant="outline"
       size="icon-toolbar"
       disabled={activeIndex >= segments.length - 1}
       aria-label={t("script.nextSentence")}
       onClick={() => onStepManual(1)}
      >
       <ChevronRight aria-hidden="true" />
      </Button>
     </div>
    </div>
   ) : null}

   <ol
    ref={listPaneRef}
    tabIndex={0}
    aria-label={t("script.listAria")}
    className="relative grid max-h-96 min-h-0 flex-1 content-start gap-0.5 overflow-y-auto scrollbar-soft lg:max-h-none lg:overscroll-contain"
   >
    {segments.map((segment, index) => {
     const dictationScore = dictationScores[index] ?? -1;
     return (
      <SubtitleRow
       key={`${segment.startMs}-${index}`}
       index={index}
       isActive={index === activeIndex}
       marker={isTimed ? formatTimestampMs(segment.startMs) : `${index + 1}`}
       text={isTextHidden && dictationScore < 0 ? hiddenMask : segment.text}
       rating={ratings[String(index)]}
       dictationScore={dictationScore}
       onSelect={onSelectSegment}
       onMountRow={handleMountRow}
       onUnmountRow={handleUnmountRow}
      />
     );
    })}
   </ol>
  </div>
 );
}
