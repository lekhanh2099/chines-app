"use client";

import { memo } from "react";
import { AudioLines, Pause, Play } from "lucide-react";
import { useTranslations } from "next-intl";

import { Button } from "@/components/ui/actions/button";
import { Typography } from "@/components/ui/display/typography";
import { HanziText } from "@/features/hanzihome/components/lesson-overview/hanzi-typography";

import { listeningTrackKindSchema, type ListeningTrack } from "../../model/listening-track.schemas";
import { ListeningCoverTile } from "../ListeningCoverTile";
import { useTrackTime } from "./listening-time";
import { AddToPlaylistMenu, TrackMoreMenu, type OwnPlaylistPlace } from "./ListeningTrackMenus";
import type { PlaylistCommands } from "./usePlaylistCommands";

/**
 * One track. The whole row plays it, and only the two menus lie above that button. It renders again
 * only when something about this track changes, because a list can have a hundred rows.
 */
export const ListeningTrackRow = memo(function ListeningTrackRow({
 track,
 number,
 showBook,
 isCurrent,
 isPlaying,
 onPlay,
 commands,
 ...place
}: {
 track: ListeningTrack;
 number: number;
 /** For a list with more than one textbook. */
 showBook: boolean;
 /** It is the track in the player, playing or paused. */
 isCurrent: boolean;
 isPlaying: boolean;
 onPlay: (track: ListeningTrack) => void;
 commands: PlaylistCommands;
} & Partial<OwnPlaylistPlace>) {
 const t = useTranslations("PassiveListening");
 const goesOn = isCurrent && isPlaying;
 const label = goesOn ? "row.pause" : isCurrent ? "row.resume" : "row.play";
 const ActionIcon = goesOn ? Pause : Play;
 const time = useTrackTime()(track);
 const words =
  track.wordCount === undefined ? undefined : t("track.words", { count: track.wordCount });

 return (
  <li
   data-current={isCurrent ? true : undefined}
   aria-current={isCurrent ? "true" : undefined}
   className="group/track relative flex min-h-15.5 min-w-0 items-center gap-3 pl-2 sm:min-h-14.5 sm:gap-3.5 sm:pr-1.5 sm:pl-2.5"
  >
   <Button
    variant="tactileNav"
    size="toolbar"
    data-active={isCurrent ? true : undefined}
    aria-label={t(label, { title: track.title })}
    className="absolute inset-0 size-full"
    onClick={() => onPlay(track)}
   />
   <div className="pointer-events-none relative flex min-w-0 flex-1 items-center gap-3 sm:gap-3.5">
    <span className="hidden w-7 shrink-0 justify-center sm:flex">
     {isCurrent ? (
      <AudioLines aria-hidden="true" className="size-4.5 text-primary group-hover/track:hidden" />
     ) : (
      <Typography
       as="span"
       variant="bodySmall"
       tone="muted"
       weight="normal"
       className="tabular-nums group-hover/track:hidden"
      >
       {number}
      </Typography>
     )}
     <ActionIcon
      aria-hidden="true"
      className="hidden size-4 fill-current text-text-primary group-hover/track:block"
     />
    </span>
    <ListeningCoverTile covers={[track.cover]} className="w-11 sm:w-10.5" />
    <div className="grid min-w-0 flex-1">
     <HanziText
      size="inherit"
      variant="sectionTitle"
      weight="normal"
      leading="tight"
      tracking="normal"
      clamp="one"
      tone={isCurrent ? "primary" : "default"}
     >
      {track.title}
     </HanziText>
     <Typography
      as="span"
      variant="caption"
      tone="secondary"
      weight="normal"
      leading="snug"
      className="flex min-w-0 tabular-nums"
     >
      {showBook ? <span className="truncate">{track.bookTitle}</span> : null}
      <span className="shrink-0 whitespace-pre">
       {showBook ? " · " : ""}
       {t("track.lesson", { number: track.lessonNumber })}
       {track.kind === listeningTrackKindSchema.enum.text ? null : (
        <span className="@2xl:hidden">{` · ${words ?? t(`row.shortKinds.${track.kind}`)}`}</span>
       )}
       <span className="sm:hidden">{` · ${time}`}</span>
      </span>
     </Typography>
    </div>
    <Typography
     as="span"
     variant="bodySmall"
     tone="secondary"
     weight="normal"
     className="hidden w-32.5 shrink-0 @2xl:block"
    >
     {words ?? t(`kinds.${track.kind}`)}
    </Typography>
    <Typography
     as="span"
     variant="bodySmall"
     tone="secondary"
     weight="normal"
     align="right"
     className="hidden min-w-12 shrink-0 tabular-nums sm:block"
    >
     {time}
    </Typography>
    {isCurrent ? (
     <AudioLines aria-hidden="true" className="size-4.5 shrink-0 text-primary sm:hidden" />
    ) : null}
   </div>
   <div className="relative flex shrink-0 text-text-secondary">
    <AddToPlaylistMenu track={track} commands={commands} />
    <TrackMoreMenu track={track} commands={commands} {...place} />
   </div>
  </li>
 );
});
