"use client";

import { useSelector } from "@tanstack/react-store";
import { useTranslations } from "next-intl";
import { useState } from "react";

import { Button } from "@/components/ui/actions/button";
import { Dialog, DialogTrigger } from "@/components/ui/overlays/dialog";
import { useCloseRequest } from "@/hooks/useCloseRequest";
import { usePathname } from "@/i18n/navigation";

import { listeningPlayerStore } from "../../runtime/listening-player-store";
import { ListeningCoverTile } from "../ListeningCoverTile";
import { usePrefetchTrackLines } from "../text/useTrackText";
import { ListeningPhonePlayer } from "./ListeningPhonePlayer";
import { ProgressLine } from "./PlaybackPosition";
import { PlaybackError, TrackCaption } from "./TrackCaption";
import { CloseButton, NextButton, PlayButton } from "./transport-buttons";
import { usePlayingTrack } from "./usePlayingTrack";

/** What is playing, in one row above the bottom navigation; its title opens the big player. */
export function ListeningPhoneStrip() {
 const t = useTranslations("PassiveListening.player");
 const hasError = useSelector(listeningPlayerStore, (state) => state.hasError);
 const playing = usePlayingTrack();
 usePrefetchTrackLines(playing?.track);
 const pathname = usePathname();
 // Where the big player was opened: it folds when the page below it is left some other way.
 const [openedOn, setOpenedOn] = useState<string>();
 const isOpen = openedOn === pathname;
 useCloseRequest(isOpen, () => setOpenedOn(undefined));
 if (!playing) return null;
 const { queue, track } = playing;
 return (
  <Dialog open={isOpen} onOpenChange={(open) => setOpenedOn(open ? pathname : undefined)}>
   <section
    aria-label={t("label")}
    className="relative order-last flex h-15.5 shrink-0 items-center border-t border-border-default bg-surface-raised pr-1.5"
   >
    <ProgressLine className="absolute inset-x-0 -top-px h-0.5" />
    <DialogTrigger asChild>
     <Button
      variant="ghost"
      size="menu"
      align="start"
      wrap="normal"
      className="min-w-0 flex-1"
      aria-label={t("open", { title: track.title })}
     >
      <ListeningCoverTile covers={[track.cover]} className="w-10.5" />
      {hasError ? <PlaybackError /> : <TrackCaption track={track} />}
     </Button>
    </DialogTrigger>
    <PlayButton className="size-11.5" iconClassName="size-5" />
    <NextButton className="size-11" iconClassName="size-4.5" />
    <CloseButton className="size-11" iconClassName="size-4.5" />
   </section>
   <ListeningPhonePlayer queue={queue} track={track} />
  </Dialog>
 );
}
