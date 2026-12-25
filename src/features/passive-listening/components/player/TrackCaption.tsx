import { useTranslations } from "next-intl";

import { Typography } from "@/components/ui/display/typography";
import { HanziText } from "@/features/hanzihome/components/lesson-overview/hanzi-typography";

import type { ListeningTrack } from "../../model/listening-track.schemas";

/** The title of the playing track over its textbook and lesson, beside the cover. */
export function TrackCaption({ track }: { track: ListeningTrack }) {
 const t = useTranslations("PassiveListening.track");
 return (
  <span className="grid min-w-0 flex-1 text-left">
   <HanziText size="large" weight="normal" leading="tight" clamp="one">
    {track.title}
   </HanziText>
   <Typography
    as="span"
    variant="caption"
    tone="secondary"
    weight="normal"
    leading="snug"
    clamp="one"
   >
    {t("source", { book: track.bookTitle, number: track.lessonNumber })}
   </Typography>
  </span>
 );
}

/** Says that no recording can be loaded. The play button beside it tries again. */
export function PlaybackError() {
 const t = useTranslations("PassiveListening.player");
 return (
  <Typography
   as="span"
   role="alert"
   variant="caption"
   tone="danger"
   weight="medium"
   leading="tight"
   clamp="two"
   className="min-w-0 flex-1 text-left"
  >
   {t("error")}
  </Typography>
 );
}
