import { useSelector } from "@tanstack/react-store";
import { useTranslations } from "next-intl";

import { Typography } from "@/components/ui/display/typography";
import {
 HanziText,
 PinyinText,
 TranslationText,
} from "@/features/hanzihome/components/lesson-overview/hanzi-typography";

import type { ListeningTrack } from "../../model/listening-track.schemas";
import { listeningPlayerStore } from "../../runtime/listening-player-store";

/**
 * The word that is being read, in the place that other tracks have for their cover, and that cover
 * until the first word is there. The parent is a container: the word fills it in one line.
 */
export function WordCard({ track }: { track: ListeningTrack }) {
 const t = useTranslations("PassiveListening.player");
 const word = useSelector(listeningPlayerStore, (state) => state.word);
 const hanzi = word?.hanzi ?? track.cover.glyph;
 return (
  <div className="relative grid h-[min(100cqh,20rem)] w-full place-content-center justify-items-center gap-2 rounded-xl bg-success-subtle px-4 text-center text-success-text">
   {word ? (
    <PinyinText variant="sectionTitle" tone="inherit" weight="medium" tracking="normal">
     {word.pinyin}
    </PinyinText>
   ) : null}
   <span style={{ fontSize: `min(6rem, 40cqh, ${84 / hanzi.length}cqw)` }}>
    <HanziText
     className="text-[length:inherit]"
     tone="inherit"
     weight="normal"
     leading="tight"
     wrapping="normal"
    >
     {hanzi}
    </HanziText>
   </span>
   {word ? (
    <>
     <TranslationText as="span" variant="body" tone="inherit" leading="snug" clamp="three">
      {word.meaning}
     </TranslationText>
     <Typography
      as="span"
      variant="caption"
      tone="inherit"
      weight="medium"
      className="absolute top-2.5 right-3.5 tabular-nums"
     >
      {t("wordPlace", { number: word.number, count: track.wordCount ?? 0 })}
     </Typography>
    </>
   ) : null}
  </div>
 );
}
