import { useSelector } from "@tanstack/react-store";
import { useTranslations } from "next-intl";

import { Typography } from "@/components/ui/display/typography";
import {
 HanziText,
 PinyinText,
} from "@/features/hanzihome/components/lesson-overview/hanzi-typography";

import type { ListeningTrack } from "../../model/listening-track.schemas";
import { listeningPlayerStore } from "../../runtime/listening-player-store";

/**
 * What plays, beside the cover: the title of the track over its textbook and lesson, or the word that
 * is being read over its meaning.
 */
export function TrackCaption({ track }: { track: ListeningTrack }) {
 const t = useTranslations("PassiveListening.track");
 const word = useSelector(listeningPlayerStore, (state) => state.word);
 return (
  <span className="grid min-w-0 flex-1 text-left">
   <HanziText size="large" weight="normal" leading="tight" clamp="one">
    {word ? `${word.hanzi}\u2002` : track.title}
    {word ? (
     <PinyinText leading="tight" weight="normal">
      {word.pinyin}
     </PinyinText>
    ) : null}
   </HanziText>
   <Typography
    as="span"
    variant="caption"
    tone="secondary"
    weight="normal"
    leading="snug"
    clamp="one"
   >
    {word ? word.meaning : t("source", { book: track.bookTitle, number: track.lessonNumber })}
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
