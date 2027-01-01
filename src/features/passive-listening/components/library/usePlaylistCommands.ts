import { useTranslations } from "next-intl";
import { useMemo } from "react";
import { toast } from "sonner";

import { listeningPlaylistList, playlistTrackIds } from "../../model/listening-lists";
import {
 MAX_PLAYLIST_NAME_LENGTH,
 type ListeningPlaylist,
} from "../../model/listening-playlist.schemas";
import { freePlaylistName, moveTrackId } from "../../model/listening-playlists";
import type { ListeningBook } from "../../model/listening-track.schemas";
import { listeningLibraryStore } from "../../runtime/listening-library-store";
import { listeningPlayer } from "../../runtime/listening-player";
import { restoreTrackIds, withTrackIds, withoutTrackIds } from "./playlist-edits";

/** What the learner edits of a playlist; also a new one that is not stored yet. */
export type EditablePlaylist = Pick<ListeningPlaylist, "id" | "name" | "trackIds">;
export type PlaylistCommands = ReturnType<typeof usePlaylistCommands>;

/**
 * Every edit of the learner's playlists. Each one is stored at once, starts from what is stored now,
 * and is followed by the queue when that playlist is on.
 */
export function usePlaylistCommands(books: readonly ListeningBook[]) {
 const t = useTranslations("PassiveListening");

 return useMemo(() => {
  const trackIdsOf = (playlist: EditablePlaylist) => playlistTrackIds(playlist.trackIds, books);
  const storedPlaylist = (id: string) => {
   const playlist = listeningLibraryStore.state.playlists.find((item) => item.id === id);
   return playlist && { ...playlist, trackIds: trackIdsOf(playlist) };
  };
  const save = (playlist: EditablePlaylist) => {
   listeningLibraryStore.actions.savePlaylist(playlist);
   const { id, title, tracks } = listeningPlaylistList(playlist, books);
   listeningPlayer.updateList({ listId: id, listTitle: title, tracks });
  };
  const offerUndo = (message: string, undo: () => void) =>
   toast(message, { action: { label: t("list.undo"), onClick: undo } });
  const freeName = (name: string, numberedName: (number: number) => string) =>
   freePlaylistName(listeningLibraryStore.state.playlists, name, numberedName);
  /** An empty playlist that is not stored yet. */
  const createDraft = (): EditablePlaylist => ({
   id: crypto.randomUUID(),
   name: freeName(t("picker.defaultName"), (number) => t("picker.defaultNameNumbered", { number })),
   trackIds: [],
  });

  return {
   createDraft,
   trackIdsOf,
   /** Stores a new playlist with these tracks. */
   saveNew: (trackIds: string[]) => save({ ...createDraft(), trackIds }),
   /** Stores a playlist that has the name and the tracks of another list, and returns its id. */
   saveCopy: (title: string, trackIds: string[]) => {
    const id = crypto.randomUUID();
    const name = freeName(title, (number) => `${title} (${number})`);
    save({ id, name: name.slice(0, MAX_PLAYLIST_NAME_LENGTH), trackIds });
    return id;
   },
   rename: (playlist: EditablePlaylist, name: string) =>
    save({ ...(storedPlaylist(playlist.id) ?? playlist), name }),
   addTracks: (playlist: EditablePlaylist, trackIds: readonly string[]) => {
    const current = storedPlaylist(playlist.id) ?? playlist;
    save({ ...current, trackIds: withTrackIds(current.trackIds, trackIds) });
   },
   /** With a message the learner can take the removal back. */
   removeTracks: (playlistId: string, trackIds: readonly string[], message?: string) => {
    const previous = storedPlaylist(playlistId);
    if (!previous) return;
    save({ ...previous, trackIds: withoutTrackIds(previous.trackIds, trackIds) });
    if (message === undefined) return;
    offerUndo(message, () => {
     const current = storedPlaylist(playlistId);
     if (!current) return;
     const restoredIds = restoreTrackIds(current.trackIds, previous.trackIds, trackIds);
     save({ ...current, trackIds: restoredIds });
    });
   },
   /** Puts a track where another one of the same playlist stands. */
   moveTrack: (playlistId: string, trackId: string, targetId: string) => {
    const playlist = storedPlaylist(playlistId);
    if (!playlist) return;
    save({ ...playlist, trackIds: moveTrackId(playlist.trackIds, trackId, targetId) });
   },
   deletePlaylist: (playlist: EditablePlaylist, onUndo: () => void) => {
    listeningLibraryStore.actions.deletePlaylist(playlist.id);
    offerUndo(t("list.deleted", { name: playlist.name }), () => {
     save(playlist);
     onUndo();
    });
   },
  };
 }, [books, t]);
}
