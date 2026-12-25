"use client";

import { useSelector } from "@tanstack/react-store";
import { Repeat, Repeat1, Shuffle } from "lucide-react";
import { useTranslations } from "next-intl";
import type { ReactNode } from "react";

import { Button } from "@/components/ui/actions/button";

import { listeningRepeatSchema, type ListeningRepeat } from "../../model/listening-queue";
import { listeningPlayer } from "../../runtime/listening-player";
import { LISTENING_RATES, listeningPlayerStore } from "../../runtime/listening-player-store";

const nextRepeat: Record<ListeningRepeat, ListeningRepeat> = { all: "one", one: "off", off: "all" };

type SettingButtonProps = {
 /** The big player of a phone: a larger button whose dot, and not a tile, says that it is on. */
 large?: boolean;
};

function SettingButton({
 large = false,
 isOn,
 isPressed,
 label,
 onClick,
 children,
}: SettingButtonProps & {
 isOn: boolean;
 isPressed?: boolean;
 label: string;
 onClick: () => void;
 children: ReactNode;
}) {
 return (
  <Button
   variant={isOn && !large ? "active" : "ghost"}
   size={large ? "icon" : "icon-sm"}
   className={large ? "relative size-12" : "pointer-coarse:size-11"}
   aria-label={label}
   aria-pressed={isPressed}
   title={label}
   onClick={onClick}
  >
   {large ? (
    <span className={isOn ? "text-primary" : "text-text-secondary"}>{children}</span>
   ) : (
    children
   )}
   {large && isOn ? (
    <span aria-hidden="true" className="absolute bottom-1.5 size-1 rounded-full bg-primary" />
   ) : null}
  </Button>
 );
}

export function ShuffleButton({ large = false }: SettingButtonProps) {
 const t = useTranslations("PassiveListening.player");
 const shuffle = useSelector(listeningPlayerStore, (state) => state.shuffle);
 return (
  <SettingButton
   large={large}
   isOn={shuffle}
   isPressed={shuffle}
   label={t("shuffle")}
   onClick={() => listeningPlayer.setShuffle(!shuffle)}
  >
   <Shuffle aria-hidden="true" className={large ? "size-5.5" : "size-4.5"} />
  </SettingButton>
 );
}

/** All, one, off. Its name says which of the three is on. */
export function RepeatButton({ large = false }: SettingButtonProps) {
 const t = useTranslations("PassiveListening.player.repeat");
 const repeat = useSelector(listeningPlayerStore, (state) => state.repeat);
 const Icon = repeat === listeningRepeatSchema.enum.one ? Repeat1 : Repeat;
 return (
  <SettingButton
   large={large}
   isOn={repeat !== listeningRepeatSchema.enum.off}
   label={t(repeat)}
   onClick={() => listeningPlayer.setRepeat(nextRepeat[repeat])}
  >
   <Icon aria-hidden="true" className={large ? "size-5.5" : "size-4.5"} />
  </SettingButton>
 );
}

/** The speed, and the step to the next one; after the fastest comes the slowest. */
export function usePlaybackRate() {
 const rate = useSelector(listeningPlayerStore, (state) => state.rate);
 const next = LISTENING_RATES[(LISTENING_RATES.indexOf(rate) + 1) % LISTENING_RATES.length] ?? 1;
 return { rate, setNextRate: () => listeningPlayer.setRate(next) };
}
