"use client";

import { useSelector } from "@tanstack/react-store";
import { Captions, CloudOff, LocateFixed } from "lucide-react";
import { useTranslations } from "next-intl";
import { Fragment, memo, useCallback } from "react";

import { EmptyState } from "@/components/patterns/empty-state";
import { Button } from "@/components/ui/actions/button";
import { Typography } from "@/components/ui/display/typography";
import { AppLoading } from "@/components/ui/feedback/app-loading";
import {
 HanziText,
 PinyinText,
 TranslationText,
} from "@/features/hanzihome/components/lesson-overview/hanzi-typography";
import { cn } from "@/lib/utils";

import type { LineWord } from "../../model/line-pinyin";
import { listeningTrackKindSchema, type ListeningTrack } from "../../model/listening-track.schemas";
import { lineIndexAt, type TrackLine } from "../../model/track-lines";
import { listeningPlayer } from "../../runtime/listening-player";
import { listeningPlayerStore } from "../../runtime/listening-player-store";
import { listeningTextStore } from "../../runtime/listening-text-store";
import { useFollowedLine } from "./useFollowedLine";
import { useLineWords, useTrackLines } from "./useTrackText";

const kinds = listeningTrackKindSchema.enum;

function HanziWithPinyin({ words }: { words: readonly LineWord[] }) {
 return words.map(({ text, pinyin }, index) =>
  pinyin ? (
   <Fragment key={index}>
    <wbr />
    <ruby className="whitespace-nowrap">
     {text}
     <rt className="px-0.5 pt-1">
      <PinyinText variant="caption" tone="inherit" weight="normal">
       {pinyin}
      </PinyinText>
     </rt>
    </ruby>
   </Fragment>
  ) : (
   text
  ),
 );
}

/** One line of the text. A tap reads on from it. */
const TextLine = memo(function TextLine({
 line,
 words,
 isCurrent,
 showMeaning,
 isLarge,
 onPick,
}: {
 line: TrackLine;
 words?: readonly LineWord[];
 isCurrent: boolean;
 showMeaning: boolean;
 isLarge: boolean;
 onPick: (line: TrackLine) => void;
}) {
 const { hanzi, pinyin, translation, speaker, startsParagraph } = line;
 // A word is there to be learned, so it always has all of its parts.
 const shownWords = pinyin ? [{ text: hanzi, pinyin }] : words;
 const shownTranslation = pinyin || showMeaning ? translation : "";
 return (
  <li
   data-current={isCurrent}
   className={cn("min-w-0", startsParagraph && "not-first:pt-3 @3xl:not-first:pt-4")}
  >
   <Button
    variant="ghost"
    size="menu"
    align="start"
    wrap="normal"
    layout="grid"
    className="w-full gap-0.5"
    aria-current={isCurrent ? "true" : undefined}
    onClick={() => onPick(line)}
   >
    {speaker ? (
     <HanziText size="small" tone={isCurrent ? "accent" : "muted"} weight="semibold">
      {speaker}
     </HanziText>
    ) : null}
    <HanziText
     size={isLarge ? "card" : "large"}
     tone={isCurrent ? "default" : "muted"}
     weight="normal"
     leading="compactLearner"
    >
     {shownWords ? <HanziWithPinyin words={shownWords} /> : hanzi}
    </HanziText>
    {shownTranslation ? (
     <TranslationText
      as="span"
      variant={isLarge ? "body" : "bodySmall"}
      tone={isCurrent ? "secondary" : "muted"}
      weight="normal"
     >
      {shownTranslation}
     </TranslationText>
    ) : null}
   </Button>
  </li>
 );
});

/** The lines of a track, which move along with the sound. */
function FollowedLines({
 track,
 lines,
 isLarge,
}: {
 track: ListeningTrack;
 lines: readonly TrackLine[];
 isLarge: boolean;
}) {
 const t = useTranslations("PassiveListening.text");
 const currentIndex = useSelector(listeningPlayerStore, ({ positionSec }) =>
  lineIndexAt(lines, positionSec),
 );
 const { isAway, release, follow, regionProps } = useFollowedLine(currentIndex);
 const { showPinyin, showMeaning } = useSelector(listeningTextStore);
 const lineWords = useLineWords(track.id, lines, showPinyin && track.kind !== kinds.vocab);
 const pick = useCallback(
  ({ startSec }: TrackLine) => {
   release();
   listeningPlayer.playFrom(startSec);
  },
  [release],
 );
 return (
  <div className="relative min-h-0 flex-1">
   <div
    {...regionProps}
    className="relative h-full overflow-y-auto overscroll-contain mask-y-from-[calc(100%-1.5rem)] scrollbar-soft"
   >
    <ol aria-label={t("linesAria", { title: track.title })} className="grid min-w-0 py-6">
     {lines.map((line, index) => (
      <TextLine
       key={line.startSec}
       line={line}
       words={lineWords?.[index]}
       isCurrent={index === currentIndex}
       showMeaning={showMeaning}
       isLarge={isLarge}
       onPick={pick}
      />
     ))}
    </ol>
   </div>
   {isAway ? (
    <Button
     size={isLarge ? "toolbar" : "touch"}
     className="absolute bottom-3 left-1/2 -translate-x-1/2"
     onClick={follow}
    >
     <LocateFixed data-icon="inline-start" aria-hidden="true" />
     <Typography as="span" variant="label" tone="inherit" weight="semibold">
      {t("backToCurrent")}
     </Typography>
    </Button>
   ) : null}
  </div>
 );
}

/**
 * What a track says, in the room that the parent leaves for it: the line that is read stands out and
 * stays in sight. The words of the vocabulary are its lines too.
 */
export function TrackText({
 track,
 isLarge = false,
}: {
 track: ListeningTrack;
 /** For a computer, where the text is read from further away. */
 isLarge?: boolean;
}) {
 const t = useTranslations("PassiveListening.text");
 const { data: lines, isFetching, refetch } = useTrackLines(track);
 if (lines && lines.length > 0) {
  return <FollowedLines key={track.id} track={track} lines={lines} isLarge={isLarge} />;
 }
 return (
  <div className="grid min-h-0 flex-1 place-content-center">
   {isFetching ? (
    <AppLoading />
   ) : lines ? (
    <EmptyState
     icon={<Captions aria-hidden="true" />}
     title={t("noneTitle")}
     description={t("noneDescription")}
    />
   ) : (
    <EmptyState
     icon={<CloudOff aria-hidden="true" />}
     title={t("errorTitle")}
     description={t("errorDescription")}
     actions={
      <Button variant="outline" size="touch" onClick={() => void refetch()}>
       <Typography as="span" variant="label" tone="inherit" weight="semibold">
        {t("retry")}
       </Typography>
      </Button>
     }
    />
   )}
  </div>
 );
}
