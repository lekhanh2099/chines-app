import { useTranslations } from "next-intl";

import { totalDurationSec } from "../../model/listening-lists";
import type { ListeningTrack } from "../../model/listening-track.schemas";

/** The length of one recording, as `5:07`. */
export function formatTrackTime(seconds: number) {
 const total = Math.round(seconds);
 return `${Math.floor(total / 60)}:${String(total % 60).padStart(2, "0")}`;
}

/** How long a list takes, in words and whole minutes. */
export function useListDuration() {
 const t = useTranslations("PassiveListening.duration");
 return (tracks: readonly ListeningTrack[]) => {
  const minutes = Math.max(1, Math.round(totalDurationSec(tracks) / 60));
  return minutes < 60
   ? t("minutes", { minutes })
   : t("hours", { hours: Math.floor(minutes / 60), minutes: minutes % 60 });
 };
}
