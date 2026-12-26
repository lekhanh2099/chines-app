"use client";

import { BookOpen, ChevronDown, Ellipsis, ListMusic, Moon, X } from "lucide-react";
import { useTranslations } from "next-intl";
import type { ComponentProps, ReactNode } from "react";

import { Button } from "@/components/ui/actions/button";
import { Typography } from "@/components/ui/display/typography";
import { DialogClose, DialogContent, DialogTitle } from "@/components/ui/overlays/dialog";
import {
 DropdownMenu,
 DropdownMenuContent,
 DropdownMenuItem,
 DropdownMenuTrigger,
} from "@/components/ui/overlays/dropdown-menu";
import { HanziText } from "@/features/hanzihome/components/lesson-overview/hanzi-typography";
import { Link } from "@/i18n/navigation";

import { listeningListHref } from "../../model/listening-lists";
import type { ListeningQueue } from "../../model/listening-queue";
import type { ListeningTrack } from "../../model/listening-track.schemas";
import { isTextTrack } from "../../model/track-lines";
import { listeningPlayer } from "../../runtime/listening-player";
import { ListeningCoverTile } from "../ListeningCoverTile";
import { TextSettings } from "../text/TextSettings";
import { TrackText } from "../text/TrackText";
import { RepeatButton, ShuffleButton, usePlaybackRate } from "./playback-settings";
import { PlaybackPosition } from "./PlaybackPosition";
import { SleepMenu, useSleepLabel } from "./SleepMenu";
import { NextButton, PlayButton, PreviousButton } from "./transport-buttons";
import { WordCard } from "./WordCard";

function OptionTile(props: ComponentProps<typeof Button>) {
 return <Button variant="surface" size="tile" className="h-15 min-w-0 justify-center" {...props} />;
}

function OptionName({ children }: { children: ReactNode }) {
 return (
  <Typography as="span" variant="caption" tone="inherit" leading="tight" clamp="one">
   {children}
  </Typography>
 );
}

function RateTile() {
 const t = useTranslations("PassiveListening.player");
 const { rate, setNextRate } = usePlaybackRate();
 return (
  <OptionTile aria-label={t("speed", { rate })} onClick={setNextRate}>
   <Typography as="span" variant="cardTitle" tone="inherit" weight="semibold" leading="compact">
    {t("rate", { rate })}
   </Typography>
   <OptionName>{t("speedShort")}</OptionName>
  </OptionTile>
 );
}

function SleepTile() {
 const t = useTranslations("PassiveListening.player.sleep");
 const label = useSleepLabel();
 return (
  <SleepMenu align="center">
   <OptionTile variant={label ? "active" : "surface"} aria-label={label?.full ?? t("title")}>
    <Moon aria-hidden="true" className="size-5" />
    <OptionName>{label?.short ?? t("short")}</OptionName>
   </OptionTile>
  </SleepMenu>
 );
}

function PlayerHeader({ listTitle }: { listTitle: string }) {
 const t = useTranslations("PassiveListening.player");
 return (
  <div className="flex h-13 shrink-0 items-center px-2">
   <DialogTitle className="sr-only">{t("label")}</DialogTitle>
   <DialogClose asChild>
    <Button variant="ghost" size="icon" aria-label={t("collapse")} title={t("collapse")}>
     <ChevronDown aria-hidden="true" className="size-5.5" />
    </Button>
   </DialogClose>
   <div className="grid min-w-0 flex-1 text-center">
    <Typography as="span" variant="caption" tone="secondary" weight="normal" leading="snug">
     {t("playingFrom")}
    </Typography>
    <Typography as="span" variant="label" weight="semibold" clamp="one">
     {listTitle}
    </Typography>
   </div>
   <DropdownMenu>
    <DropdownMenuTrigger asChild>
     <Button variant="ghost" size="icon" aria-label={t("more")} title={t("more")}>
      <Ellipsis aria-hidden="true" className="size-5" />
     </Button>
    </DropdownMenuTrigger>
    <DropdownMenuContent align="end">
     <DropdownMenuItem onSelect={() => listeningPlayer.close()}>
      <X aria-hidden="true" />
      {t("close")}
     </DropdownMenuItem>
    </DropdownMenuContent>
   </DropdownMenu>
  </div>
 );
}

/** The name of the track, and which lesson it comes from. */
function TrackTitle({ track }: { track: ListeningTrack }) {
 const t = useTranslations("PassiveListening");
 const isText = isTextTrack(track);
 return (
  <div className="grid min-w-0">
   <HanziText
    as="h2"
    variant={isText ? "sectionTitle" : "display"}
    size="inherit"
    weight="normal"
    tracking="normal"
    leading="tight"
    clamp={isText ? "one" : "two"}
   >
    {track.title}
   </HanziText>
   <Typography as="span" variant="bodySmall" tone="secondary" weight="normal">
    {t("track.lesson", { number: track.lessonNumber })}
    {" · "}
    {track.wordCount === undefined
     ? t(`kinds.${track.kind}`)
     : t("track.words", { count: track.wordCount })}
   </Typography>
  </div>
 );
}

/**
 * The big player of a phone, over the whole screen. The text of the track, its word or its cover
 * takes the height that the controls leave, and on its side the phone shows it beside them.
 */
export function ListeningPhonePlayer({
 queue,
 track,
}: {
 queue: ListeningQueue;
 track: ListeningTrack;
}) {
 const t = useTranslations("PassiveListening");
 const isText = isTextTrack(track);
 return (
  <DialogContent
   placement="bottomSheet"
   className="h-dvh max-h-none"
   showCloseButton={false}
   aria-describedby={undefined}
  >
   <div className="flex h-full min-h-0 flex-col overflow-y-auto bg-surface pt-1.5 scrollbar-soft">
    <PlayerHeader listTitle={queue.listTitle} />
    <div className="mx-auto flex w-full max-w-md min-h-0 flex-1 flex-col px-3 pb-5 landscape:max-w-4xl landscape:flex-row landscape:gap-4 landscape:pb-3">
     {isText ? (
      <div className="flex min-h-48 flex-1 flex-col landscape:flex-3">
       <div className="flex shrink-0 items-center justify-between gap-3 px-3 pt-2 pb-1">
        <TrackTitle track={track} />
        <TextSettings />
       </div>
       <TrackText track={track} />
      </div>
     ) : (
      <div className="flex min-h-24 flex-1 px-2 py-4 landscape:flex-2 landscape:py-1">
       <div className="grid flex-1 place-items-center [container-type:size]">
        {track.wordCount === undefined ? (
         <ListeningCoverTile
          covers={[track.cover]}
          className="w-[min(100cqw,100cqh,18rem)] rounded-xl"
         />
        ) : (
         <WordCard track={track} />
        )}
       </div>
      </div>
     )}
     <div className="grid shrink-0 content-center gap-6 landscape:flex-3 landscape:gap-3">
      <div className="grid gap-3 landscape:gap-1">
       <div className="grid px-2">
        {isText ? null : <TrackTitle track={track} />}
        <PlaybackPosition />
       </div>
       <div className="flex items-center justify-between">
        <ShuffleButton large />
        <PreviousButton className="size-14" iconClassName="size-7" />
        <PlayButton className="size-18.5" iconClassName="size-7.5" />
        <NextButton className="size-14" iconClassName="size-7" />
        <RepeatButton large />
       </div>
      </div>
      <div className="grid grid-cols-4 gap-2 px-2">
       <RateTile />
       <SleepTile />
       <DialogClose asChild>
        <OptionTile asChild>
         <Link href={listeningListHref(queue.listId)}>
          <ListMusic aria-hidden="true" className="size-5" />
          <OptionName>{t("player.showList")}</OptionName>
         </Link>
        </OptionTile>
       </DialogClose>
       <DialogClose asChild>
        <OptionTile asChild>
         <Link href={track.href}>
          <BookOpen aria-hidden="true" className="size-5" />
          <OptionName>{t("player.openLesson")}</OptionName>
         </Link>
        </OptionTile>
       </DialogClose>
      </div>
     </div>
    </div>
   </div>
  </DialogContent>
 );
}
