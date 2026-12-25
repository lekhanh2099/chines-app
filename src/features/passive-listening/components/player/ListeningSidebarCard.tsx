"use client";

import { useSelector } from "@tanstack/react-store";
import { X } from "lucide-react";
import { useTranslations } from "next-intl";

import { Button } from "@/components/ui/actions/button";
import { Tooltip, TooltipContent, TooltipTrigger } from "@/components/ui/overlays/tooltip";
import { Link } from "@/i18n/navigation";
import { sidebarStore } from "@/stores/shell/sidebar-store";

import { listeningListHref } from "../../model/listening-lists";
import { listeningPlayer } from "../../runtime/listening-player";
import { listeningPlayerStore } from "../../runtime/listening-player-store";
import { ListeningCoverTile } from "../ListeningCoverTile";
import { ProgressLine } from "./PlaybackPosition";
import { PlaybackError, TrackCaption } from "./TrackCaption";
import { NextButton, PlayButton, PreviousButton } from "./transport-buttons";
import { usePlayingTrack } from "./usePlayingTrack";

/** What is playing, for the sidebar of a computer: a card, or cover and play in the narrow one. */
export function ListeningSidebarCard() {
 const t = useTranslations("PassiveListening.player");
 const isCollapsed = useSelector(sidebarStore, (state) => state.isCollapsed);
 const hasError = useSelector(listeningPlayerStore, (state) => state.hasError);
 const playing = usePlayingTrack();
 if (!playing) return null;
 const { queue, track } = playing;
 const cover = <ListeningCoverTile covers={[track.cover]} className="w-10 font-normal" />;

 if (isCollapsed) {
  return (
   <section aria-label={t("label")} className="flex flex-col items-center gap-2 pb-2">
    <Tooltip>
     <TooltipTrigger asChild>
      <Button variant="ghost" size="icon-sm" asChild aria-label={track.title}>
       <Link href={listeningListHref(queue.listId)}>{cover}</Link>
      </Button>
     </TooltipTrigger>
     <TooltipContent side="right">{track.title}</TooltipContent>
    </Tooltip>
    <PlayButton iconClassName="size-4.5" />
   </section>
  );
 }

 return (
  <div className="pb-2.5">
   <section
    aria-label={t("label")}
    className="grid rounded-xl border border-border-default bg-surface-raised shadow-tactile-pill"
   >
    <Button
     variant="ghost"
     size="menu"
     align="start"
     asChild
     className="min-w-0"
     title={t("showPlayingList")}
    >
     <Link href={listeningListHref(queue.listId)}>
      {cover}
      <TrackCaption track={track} />
     </Link>
    </Button>
    <div className="flex px-3 pt-0.5 pb-1">
     {hasError ? <PlaybackError /> : <ProgressLine className="h-0.75 flex-1 rounded-full" />}
    </div>
    <div className="flex items-center justify-between px-2 pb-1.5">
     <PreviousButton className="pointer-coarse:size-11" iconClassName="size-4.5" />
     <PlayButton className="pointer-coarse:size-11" iconClassName="size-4.5" />
     <NextButton className="pointer-coarse:size-11" iconClassName="size-4.5" />
     <Button
      variant="ghost"
      size="icon-sm"
      className="pointer-coarse:size-11"
      aria-label={t("close")}
      title={t("close")}
      onClick={() => listeningPlayer.close()}
     >
      <X aria-hidden="true" className="text-text-muted" />
     </Button>
    </div>
   </section>
  </div>
 );
}
