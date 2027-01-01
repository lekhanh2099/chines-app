"use client";

import { ArrowDown, ArrowUp, BookOpen, Ellipsis, ListPlus, Plus, Trash2 } from "lucide-react";
import { useSelector } from "@tanstack/react-store";
import { useTranslations } from "next-intl";

import { Button } from "@/components/ui/actions/button";
import {
 DropdownMenu,
 DropdownMenuCheckboxItem,
 DropdownMenuContent,
 DropdownMenuItem,
 DropdownMenuLabel,
 DropdownMenuSeparator,
 DropdownMenuTrigger,
} from "@/components/ui/overlays/dropdown-menu";
import { Link } from "@/i18n/navigation";

import type { ListeningTrack } from "../../model/listening-track.schemas";
import { listeningLibraryStore } from "../../runtime/listening-library-store";
import type { PlaylistCommands } from "./usePlaylistCommands";

type TrackMenuProps = { track: ListeningTrack; commands: PlaylistCommands };

/** Where a track stands in the learner's own playlist that is open. */
export type OwnPlaylistPlace = {
 playlistId: string;
 previousId?: string;
 nextId?: string;
};

/** One tick per playlist. The menu stays open, because one track may go into several. */
function PlaylistItems({ track, commands }: TrackMenuProps) {
 const t = useTranslations("PassiveListening");
 const playlists = useSelector(listeningLibraryStore, (state) => state.playlists);

 return (
  <>
   <DropdownMenuLabel>{t("row.addToPlaylist")}</DropdownMenuLabel>
   {playlists.map((playlist) => (
    <DropdownMenuCheckboxItem
     key={playlist.id}
     checked={commands.trackIdsOf(playlist).includes(track.id)}
     onSelect={(event) => event.preventDefault()}
     onCheckedChange={(checked) =>
      checked
       ? commands.addTracks(playlist, [track.id])
       : commands.removeTracks(playlist.id, [track.id])
     }
    >
     <span className="min-w-0 truncate">{playlist.name}</span>
    </DropdownMenuCheckboxItem>
   ))}
   <DropdownMenuItem
    onSelect={(event) => {
     event.preventDefault();
     commands.saveNew([track.id]);
    }}
   >
    <Plus aria-hidden="true" />
    {t("row.newPlaylist")}
   </DropdownMenuItem>
  </>
 );
}

export function AddToPlaylistMenu({ track, commands }: TrackMenuProps) {
 const t = useTranslations("PassiveListening.row");

 return (
  <DropdownMenu>
   <DropdownMenuTrigger asChild>
    <Button
     variant="ghost"
     size="icon-sm"
     className="hidden sm:inline-flex pointer-coarse:size-11"
     aria-label={`${t("addToPlaylist")}: ${track.title}`}
     title={t("addToPlaylist")}
    >
     <ListPlus aria-hidden="true" />
    </Button>
   </DropdownMenuTrigger>
   <DropdownMenuContent align="end" width="md">
    <PlaylistItems track={track} commands={commands} />
   </DropdownMenuContent>
  </DropdownMenu>
 );
}

/** Everything else for one track. A phone has no room for a second button, so it adds from here. */
export function TrackMoreMenu({
 track,
 commands,
 playlistId,
 previousId,
 nextId,
}: TrackMenuProps & Partial<OwnPlaylistPlace>) {
 const t = useTranslations("PassiveListening.row");
 const label = t("more", { title: track.title });

 return (
  <DropdownMenu>
   <DropdownMenuTrigger asChild>
    <Button
     variant="ghost"
     size="icon-sm"
     className="max-sm:size-11 pointer-coarse:size-11"
     aria-label={label}
     title={label}
    >
     <Ellipsis aria-hidden="true" />
    </Button>
   </DropdownMenuTrigger>
   <DropdownMenuContent align="end" width="md">
    <DropdownMenuItem asChild>
     <Link href={track.href}>
      <BookOpen aria-hidden="true" />
      {t("openLesson")}
     </Link>
    </DropdownMenuItem>
    {playlistId === undefined ? null : (
     <OwnPlaylistItems
      track={track}
      commands={commands}
      playlistId={playlistId}
      previousId={previousId}
      nextId={nextId}
     />
    )}
    <div className="sm:hidden">
     <DropdownMenuSeparator />
     <PlaylistItems track={track} commands={commands} />
    </div>
   </DropdownMenuContent>
  </DropdownMenu>
 );
}

function OwnPlaylistItems({
 track,
 commands,
 playlistId,
 previousId,
 nextId,
}: TrackMenuProps & OwnPlaylistPlace) {
 const t = useTranslations("PassiveListening.row");
 const moveTo = (targetId?: string) => {
  if (targetId !== undefined) commands.moveTrack(playlistId, track.id, targetId);
 };

 return (
  <>
   <DropdownMenuItem disabled={previousId === undefined} onSelect={() => moveTo(previousId)}>
    <ArrowUp aria-hidden="true" />
    {t("moveUp")}
   </DropdownMenuItem>
   <DropdownMenuItem disabled={nextId === undefined} onSelect={() => moveTo(nextId)}>
    <ArrowDown aria-hidden="true" />
    {t("moveDown")}
   </DropdownMenuItem>
   <DropdownMenuItem
    tone="destructive"
    onSelect={() =>
     commands.removeTracks(playlistId, [track.id], t("removed", { title: track.title }))
    }
   >
    <Trash2 aria-hidden="true" />
    {t("remove")}
   </DropdownMenuItem>
  </>
 );
}
