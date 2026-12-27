"use client";

import { Ellipsis, ListPlus, Pause, Pencil, Play, Shuffle, Trash2 } from "lucide-react";
import { useTranslations } from "next-intl";

import { Button } from "@/components/ui/actions/button";
import { Typography } from "@/components/ui/display/typography";
import {
 DropdownMenu,
 DropdownMenuContent,
 DropdownMenuItem,
 DropdownMenuSeparator,
 DropdownMenuTrigger,
} from "@/components/ui/overlays/dropdown-menu";
import { useDesktopLayout } from "@/hooks/useDesktopLayout";
import { cn } from "@/lib/utils";

import { totalWordCount, type ListeningList } from "../../model/listening-lists";
import { listeningTrackKindSchema, type ListeningTrack } from "../../model/listening-track.schemas";
import { ListeningCoverTile } from "../ListeningCoverTile";
import { useListDuration } from "./listening-time";
import { PlaylistNameField } from "./PlaylistNameField";

/** What the learner can do with a playlist of their own. */
export type PlaylistHeroActions = {
 isEditing: boolean;
 /** A new playlist opens with its whole name selected, ready for another one. */
 isNew: boolean;
 rename: (name: string) => void;
 edit: () => void;
 remove: () => void;
};

/** The open list: cover, name, length, and the buttons that play or keep what the page shows. */
export function ListeningListHero({
 list,
 tracks,
 isInQueue,
 isPlaying,
 onPlay,
 onShuffle,
 onSaveAsPlaylist,
 own,
}: {
 list: ListeningList;
 /** The tracks on the page: those of the list, or only one kind of them. */
 tracks: readonly ListeningTrack[];
 /** These very tracks are in the queue, so the main button goes on instead of starting over. */
 isInQueue: boolean;
 isPlaying: boolean;
 onPlay: () => void;
 onShuffle: () => void;
 onSaveAsPlaylist: () => void;
 own?: PlaylistHeroActions;
}) {
 const t = useTranslations("PassiveListening.list");
 const isDesktop = useDesktopLayout();
 const formatDuration = useListDuration();
 const isEmpty = tracks.length === 0;
 const goesOn = isInQueue && isPlaying;
 const summary = { count: tracks.length, duration: formatDuration(tracks) };

 return (
  <div className="flex min-w-0 items-center gap-4 sm:items-end sm:gap-6">
   <ListeningCoverTile covers={list.covers} className="w-29 rounded-xl sm:w-42" />
   <div className="grid min-w-0 flex-1 gap-3 sm:gap-4">
    <div className="grid min-w-0 gap-1">
     <Typography
      as="p"
      variant="bodySmall"
      tone="muted"
      weight="semibold"
      leading="compact"
      className="hidden sm:block"
     >
      {t(`kinds.${list.kind}`)}
     </Typography>
     {own?.isEditing && isDesktop ? (
      // The field stands out by its own padding, so the name keeps its place.
      <Typography as="div" variant="pageTitle" className="relative -left-2.75 max-w-105">
       <PlaylistNameField
        density="compact"
        name={list.title}
        onRename={own.rename}
        autoFocus={own.isNew}
        onFocus={(event) => {
         if (own.isNew) event.currentTarget.select();
        }}
       />
      </Typography>
     ) : (
      <Typography as="h1" variant="pageTitle" clamp="two" title={list.title}>
       {list.title}
      </Typography>
     )}
     <Typography as="p" variant="bodySmall" tone="secondary" weight="normal" leading="compact">
      {list.isPending
       ? t("loading")
       : isEmpty
         ? t("count", { count: 0 })
         : tracks.every((track) => track.kind === listeningTrackKindSchema.enum.vocab)
           ? t("vocabSummary", { ...summary, words: totalWordCount(tracks) })
           : t("summary", summary)}
     </Typography>
    </div>

    <Typography
     as="div"
     variant="label"
     weight="semibold"
     className="flex min-w-0 flex-wrap gap-2 sm:gap-2.5"
    >
     {/* As wide for every one of its labels, so the buttons beside it keep their places. */}
     <Button size="touch" disabled={isEmpty} className="min-w-24.5 sm:min-w-35" onClick={onPlay}>
      {goesOn ? (
       <Pause data-icon="inline-start" aria-hidden="true" className="fill-current" />
      ) : (
       <Play data-icon="inline-start" aria-hidden="true" className="fill-current" />
      )}
      {isInQueue ? (
       t(isPlaying ? "pause" : "resume")
      ) : (
       <>
        <span className="sm:hidden">{t("play")}</span>
        <span className="hidden sm:inline">{t("playAll")}</span>
       </>
      )}
     </Button>
     <Button
      variant="outline"
      size="touch"
      disabled={isEmpty}
      aria-label={t("shuffle")}
      className="min-w-11"
      onClick={onShuffle}
     >
      <Shuffle aria-hidden="true" />
      <span className="hidden sm:inline">{t("shuffle")}</span>
     </Button>
     {own?.isEditing ? null : (
      <>
       <Button
        variant="outline"
        size="touch"
        disabled={!own && isEmpty}
        className="hidden sm:inline-flex"
        onClick={own ? own.edit : onSaveAsPlaylist}
       >
        {own ? <Pencil aria-hidden="true" /> : <ListPlus aria-hidden="true" />}
        {t(own ? "edit" : "saveAsPlaylist")}
       </Button>
       <DropdownMenu>
        <DropdownMenuTrigger asChild>
         <Button
          variant="outline"
          size="icon"
          aria-label={t("more")}
          title={t("more")}
          className={cn(!own && "sm:hidden")}
         >
          <Ellipsis aria-hidden="true" />
         </Button>
        </DropdownMenuTrigger>
        <DropdownMenuContent align="end">
         {own ? (
          <>
           <DropdownMenuItem className="sm:hidden" onSelect={own.edit}>
            <Pencil aria-hidden="true" />
            {t("edit")}
           </DropdownMenuItem>
           <DropdownMenuSeparator className="sm:hidden" />
           <DropdownMenuItem tone="destructive" onSelect={own.remove}>
            <Trash2 aria-hidden="true" />
            {t("delete")}
           </DropdownMenuItem>
          </>
         ) : (
          <DropdownMenuItem disabled={isEmpty} onSelect={onSaveAsPlaylist}>
           <ListPlus aria-hidden="true" />
           {t("saveAsPlaylist")}
          </DropdownMenuItem>
         )}
        </DropdownMenuContent>
       </DropdownMenu>
      </>
     )}
    </Typography>
   </div>
  </div>
 );
}
