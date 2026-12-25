"use client";

import { useSelector } from "@tanstack/react-store";
import { useTranslations } from "next-intl";
import type { ComponentProps } from "react";

import {
 DropdownMenu,
 DropdownMenuContent,
 DropdownMenuItem,
 DropdownMenuLabel,
 DropdownMenuRadioGroup,
 DropdownMenuRadioItem,
 DropdownMenuTrigger,
} from "@/components/ui/overlays/dropdown-menu";

import { listeningPlayer } from "../../runtime/listening-player";
import {
 listeningPlayerStore,
 listeningSleepSchema,
 SLEEP_MINUTES,
} from "../../runtime/listening-player-store";

const { off, trackEnd } = listeningSleepSchema.enum;

/** What the running sleep timer says, in a long and a short form. */
export function useSleepLabel() {
 const t = useTranslations("PassiveListening.player.sleep");
 const sleep = useSelector(listeningPlayerStore, (state) => state.sleep);
 // Rounded up here, so that a surface renders again once a minute and not once a second.
 const minutes = useSelector(listeningPlayerStore, (state) => Math.ceil(state.sleepLeftSec / 60));
 if (sleep === off) return undefined;
 return sleep === trackEnd
  ? { full: t("atTrackEnd"), short: t("trackEnd") }
  : { full: t("minutesLeft", { minutes }), short: t("minutes", { minutes }) };
}

/** Opens the choices of the sleep timer from the button in `children`. */
export function SleepMenu({
 align,
 sideOffset,
 children,
}: Pick<ComponentProps<typeof DropdownMenuContent>, "align" | "sideOffset" | "children">) {
 const t = useTranslations("PassiveListening.player.sleep");
 const sleep = useSelector(listeningPlayerStore, (state) => state.sleep);
 return (
  <DropdownMenu>
   <DropdownMenuTrigger asChild>{children}</DropdownMenuTrigger>
   <DropdownMenuContent side="top" align={align} sideOffset={sideOffset}>
    <DropdownMenuLabel>{t("title")}</DropdownMenuLabel>
    {/* The minutes start the timer again, so none of them is ever the chosen one. */}
    {SLEEP_MINUTES.map((minutes) => (
     <DropdownMenuItem key={minutes} onSelect={() => listeningPlayer.sleepAfter(minutes)}>
      {t("minutes", { minutes })}
     </DropdownMenuItem>
    ))}
    <DropdownMenuRadioGroup value={sleep}>
     <DropdownMenuRadioItem
      value={trackEnd}
      indicator="end"
      onSelect={() => listeningPlayer.sleepAtTrackEnd()}
     >
      {t("trackEnd")}
     </DropdownMenuRadioItem>
     <DropdownMenuRadioItem
      value={off}
      indicator="end"
      onSelect={() => listeningPlayer.sleepAfter(0)}
     >
      {t("off")}
     </DropdownMenuRadioItem>
    </DropdownMenuRadioGroup>
   </DropdownMenuContent>
  </DropdownMenu>
 );
}
