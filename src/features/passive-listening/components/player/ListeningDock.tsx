"use client";

import { Captions, Moon } from "lucide-react";
import { useTranslations } from "next-intl";

import { Button } from "@/components/ui/actions/button";
import { Typography } from "@/components/ui/display/typography";
import { useDesktopLayout } from "@/hooks/useDesktopLayout";
import { cn } from "@/lib/utils";

import { ListeningCoverTile } from "../ListeningCoverTile";
import { usePrefetchTrackLines } from "../text/useTrackText";
import { RepeatButton, ShuffleButton, usePlaybackRate } from "./playback-settings";
import { PlaybackPosition } from "./PlaybackPosition";
import { SleepMenu, useSleepLabel } from "./SleepMenu";
import { TrackCaption } from "./TrackCaption";
import { NextButton, PlayButton, PreviousButton } from "./transport-buttons";
import { usePlayingTrack } from "./usePlayingTrack";

function RateButton() {
 const t = useTranslations("PassiveListening.player");
 const { rate, setNextRate } = usePlaybackRate();
 const label = t("speed", { rate });
 return (
  <Button
   variant="ghost"
   size="icon-sm"
   className="w-auto min-w-11 pointer-coarse:h-11"
   aria-label={label}
   title={`${label} ([ / ])`}
   onClick={setNextRate}
  >
   <Typography as="span" variant="label" tone="inherit" weight="semibold">
    {t("rate", { rate })}
   </Typography>
  </Button>
 );
}

function SleepButton() {
 const t = useTranslations("PassiveListening.player.sleep");
 const label = useSleepLabel();
 return (
  <SleepMenu align="end" sideOffset={24}>
   <Button
    variant={label ? "active" : "ghost"}
    size={label ? "toolbar" : "icon-sm"}
    className={cn("h-10 pointer-coarse:h-11", !label && "pointer-coarse:w-11")}
    aria-label={label ? undefined : t("title")}
    title={t("title")}
   >
    <Moon aria-hidden="true" className={label ? "size-4" : "size-4.5"} />
    {label ? (
     <Typography as="span" variant="label" tone="inherit" weight="semibold">
      <span className="@4xl:hidden">{label.short}</span>
      <span className="hidden @4xl:inline">{label.full}</span>
     </Typography>
    ) : null}
   </Button>
  </SleepMenu>
 );
}

/** Shows the text of the track that plays, and hides it again. */
function TextButton({ isShown, onToggle }: { isShown: boolean; onToggle: () => void }) {
 const t = useTranslations("PassiveListening.text");
 return (
  <Button
   variant={isShown ? "active" : "ghost"}
   size="toolbar"
   className="h-10 min-w-10 pointer-coarse:h-11 pointer-coarse:min-w-11"
   aria-label={t("title")}
   aria-pressed={isShown}
   title={t("title")}
   onClick={onToggle}
  >
   <Captions aria-hidden="true" className="size-4.5" />
   <Typography
    as="span"
    variant="label"
    tone="inherit"
    weight="semibold"
    className="hidden @4xl:inline"
   >
    {t("title")}
   </Typography>
  </Button>
 );
}

/**
 * The full player at the bottom of the listening page on a computer; empty while nothing plays.
 * It fills the width it is given, down to about 45rem beside the app's sidebar.
 */
export function ListeningDock({
 onShowPlaying,
 showsText,
 onToggleText,
}: {
 onShowPlaying: () => void;
 showsText: boolean;
 onToggleText: () => void;
}) {
 const t = useTranslations("PassiveListening.player");
 const isDesktop = useDesktopLayout();
 const playing = usePlayingTrack();
 usePrefetchTrackLines(isDesktop ? playing?.track : undefined);
 if (!isDesktop || !playing) return null;
 return (
  <section
   aria-label={t("label")}
   className="@container rounded-xl border border-border-default bg-surface-raised shadow-tactile-dock"
  >
   <div className="flex h-17.5 items-center gap-2 pr-3.5 @4xl:gap-3.5">
    <Button
     variant="ghost"
     size="menu"
     align="start"
     className="w-50 min-w-0 @4xl:w-60 @5xl:w-72"
     title={t("showPlayingList")}
     onClick={onShowPlaying}
    >
     <ListeningCoverTile covers={[playing.track.cover]} className="w-12" />
     <TrackCaption track={playing.track} />
    </Button>
    {/* After a click on one of these, Space still plays and pauses (see the page's shortcuts). */}
    <div data-lesson-audio-transport="" className="flex shrink-0 items-center gap-1.5">
     <PreviousButton
      className="pointer-coarse:size-11"
      iconClassName="size-4.5"
      shortcut="Shift+←"
     />
     <PlayButton className="size-12" iconClassName="size-5" shortcut="Space" />
     <NextButton className="pointer-coarse:size-11" iconClassName="size-4.5" shortcut="Shift+→" />
    </div>
    <PlaybackPosition />
    <div className="flex shrink-0 items-center gap-0.5 text-text-secondary">
     <TextButton isShown={showsText} onToggle={onToggleText} />
     <ShuffleButton />
     <RepeatButton />
     <RateButton />
     <SleepButton />
    </div>
   </div>
  </section>
 );
}
