"use client";

import { BookOpen, X } from "lucide-react";
import { useTranslations } from "next-intl";

import { Button } from "@/components/ui/actions/button";
import { Typography } from "@/components/ui/display/typography";
import { HanziText } from "@/features/hanzihome/components/lesson-overview/hanzi-typography";
import { Link } from "@/i18n/navigation";

import type { ListeningTrack } from "../../model/listening-track.schemas";
import { isTextTrack } from "../../model/track-lines";
import { ListeningCoverTile } from "../ListeningCoverTile";
import { TextSettings } from "./TextSettings";
import { TrackText } from "./TrackText";

/** The text of the track that plays, on a computer: it takes the place of the open list. */
export function ListeningTextPane({
 track,
 onClose,
}: {
 track: ListeningTrack;
 onClose: () => void;
}) {
 const t = useTranslations("PassiveListening");
 return (
  <section
   aria-label={t("text.title")}
   className="@container flex min-h-0 min-w-0 flex-1 flex-col px-3 pt-4 lg:pt-5.5"
  >
   <div className="flex min-w-0 shrink-0 items-center gap-3.5 px-3 pb-3">
    <ListeningCoverTile covers={[track.cover]} className="hidden w-14 @2xl:grid" />
    <div className="grid min-w-0 flex-1">
     <HanziText as="h1" weight="normal" leading="tight" clamp="one" title={track.title}>
      {track.title}
     </HanziText>
     <Typography as="p" variant="bodySmall" tone="secondary" weight="normal" clamp="one">
      {t("track.source", { book: track.bookTitle, number: track.lessonNumber })}
      {" · "}
      {t(`kinds.${track.kind}`)}
     </Typography>
    </div>
    {isTextTrack(track) ? <TextSettings /> : null}
    <Button asChild variant="outline" size="toolbar">
     <Link href={track.href} aria-label={t("player.openLesson")} title={t("player.openLesson")}>
      <BookOpen aria-hidden="true" />
      <Typography
       as="span"
       variant="label"
       tone="inherit"
       weight="semibold"
       className="hidden @2xl:inline"
      >
       {t("player.openLesson")}
      </Typography>
     </Link>
    </Button>
    <Button
     variant="ghost"
     size="icon-toolbar"
     aria-label={t("text.close")}
     title={t("text.close")}
     onClick={onClose}
    >
     <X aria-hidden="true" />
    </Button>
   </div>
   <TrackText track={track} isLarge />
  </section>
 );
}
