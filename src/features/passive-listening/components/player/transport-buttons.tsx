"use client";

import { useSelector } from "@tanstack/react-store";
import { Pause, Play, SkipBack, SkipForward, X } from "lucide-react";
import { useTranslations } from "next-intl";

import { Button } from "@/components/ui/actions/button";
import { Spinner } from "@/components/ui/feedback/spinner";
import { cn } from "@/lib/utils";

import { listeningPlayer } from "../../runtime/listening-player";
import { listeningPlayerStore, listeningStatusSchema } from "../../runtime/listening-player-store";

type TransportButtonProps = {
 className?: string;
 iconClassName: string;
 /** The key that does the same on the page of this button, for its tooltip. */
 shortcut?: string;
};

/** Most recordings start at once: without this pause the button would blink at every new track. */
const AFTER_A_MOMENT = "delay-200 duration-0 fill-mode-both";

function withShortcut(label: string, shortcut?: string) {
 return shortcut ? `${label} (${shortcut})` : label;
}

/** Plays and pauses, and turns while a recording that was started has no sound yet. */
export function PlayButton({ className, iconClassName, shortcut }: TransportButtonProps) {
 const t = useTranslations("PassiveListening.player");
 const status = useSelector(listeningPlayerStore, (state) => state.status);
 const isPaused = status === listeningStatusSchema.enum.paused;
 const isLoading = status === listeningStatusSchema.enum.loading;
 const label = t(isPaused ? "play" : "pause");
 const Icon = isPaused ? Play : Pause;
 return (
  <Button
   size="icon-round"
   className={className}
   aria-label={label}
   aria-busy={isLoading}
   title={withShortcut(label, shortcut)}
   onClick={() => listeningPlayer.toggle()}
  >
   <Icon
    aria-hidden="true"
    className={cn(
     "fill-current",
     iconClassName,
     isLoading && `animate-out fade-out-0 ${AFTER_A_MOMENT}`,
    )}
   />
   {isLoading ? (
    <span className={cn("absolute animate-in fade-in-0", AFTER_A_MOMENT)}>
     <Spinner aria-hidden="true" className={iconClassName} />
    </span>
   ) : null}
  </Button>
 );
}

export function PreviousButton({ className, iconClassName, shortcut }: TransportButtonProps) {
 const label = useTranslations("PassiveListening.player")("previous");
 return (
  <Button
   variant="ghost"
   size="icon-sm"
   className={className}
   aria-label={label}
   title={withShortcut(label, shortcut)}
   onClick={() => listeningPlayer.previous()}
  >
   <SkipBack aria-hidden="true" className={cn("fill-current", iconClassName)} />
  </Button>
 );
}

export function NextButton({ className, iconClassName, shortcut }: TransportButtonProps) {
 const label = useTranslations("PassiveListening.player")("next");
 return (
  <Button
   variant="ghost"
   size="icon-sm"
   className={className}
   aria-label={label}
   title={withShortcut(label, shortcut)}
   onClick={() => listeningPlayer.next()}
  >
   <SkipForward aria-hidden="true" className={cn("fill-current", iconClassName)} />
  </Button>
 );
}

/** Stops the sound and takes every player away; playlists stay. */
export function CloseButton({ className, iconClassName }: Omit<TransportButtonProps, "shortcut">) {
 const label = useTranslations("PassiveListening.player")("close");
 return (
  <Button
   variant="ghost"
   size="icon-sm"
   className={className}
   aria-label={label}
   title={label}
   onClick={() => listeningPlayer.close()}
  >
   <X aria-hidden="true" className={cn("text-text-muted", iconClassName)} />
  </Button>
 );
}
