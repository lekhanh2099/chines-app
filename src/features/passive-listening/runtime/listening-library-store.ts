import { createStore } from "@tanstack/react-store";

import {
 readIncludeExercises,
 readStoredPlaylists,
 writeIncludeExercises,
 writeStoredPlaylists,
} from "../local/listening-library-storage";
import {
 listeningPlaylistSchema,
 type ListeningPlaylist,
} from "../model/listening-playlist.schemas";
import { listeningPlaylistsStamp, mergeListeningPlaylists } from "../model/listening-playlists";

export type ListeningLibraryState = {
 /** Without the deleted ones, oldest first. */
 playlists: readonly ListeningPlaylist[];
 /** Whether listening exercises join the lists of the books. */
 includeExercises: boolean;
};

/** Whose playlists the store shows; "" until the session is known. */
let openUserId = "";
/** The playlists of that learner with the deleted ones, which the store leaves out. */
let openPlaylists: ListeningPlaylist[] = [];

function showPlaylists(playlists: ListeningPlaylist[]) {
 openPlaylists = playlists;
 listeningLibraryStore.setState((state) => ({
  ...state,
  playlists: playlists.filter((playlist) => !playlist.deleted),
 }));
}

/** Shows and stores the open playlists, and keeps them for this visit when storage is full. */
function keepPlaylists(playlists: ListeningPlaylist[]) {
 showPlaylists(playlists);
 if (!openUserId) return;
 try {
  writeStoredPlaylists(openUserId, playlists);
 } catch {
  // The next change tries again, and the sync still sends these to the learner's other devices.
 }
}

/** A learner's playlists with the deleted ones, and with what another tab has stored by now. */
export function readListeningPlaylists(userId: string) {
 const stored = readStoredPlaylists(userId);
 if (userId !== openUserId) return stored;

 const playlists = mergeListeningPlaylists(openPlaylists, stored);
 if (listeningPlaylistsStamp(playlists) !== listeningPlaylistsStamp(openPlaylists)) {
  showPlaylists(playlists);
 }
 return playlists;
}

/** Joins another device's playlists into a learner's. Throws when they cannot be stored. */
export function addListeningPlaylists(userId: string, copies: readonly ListeningPlaylist[]) {
 const current = readListeningPlaylists(userId);
 const playlists = mergeListeningPlaylists(current, copies);
 if (listeningPlaylistsStamp(playlists) === listeningPlaylistsStamp(current)) return;

 writeStoredPlaylists(userId, playlists);
 if (userId === openUserId) showPlaylists(playlists);
}

/** Puts a new copy of one playlist, or its first one, in the place of the one there is. */
function changePlaylist(change: Pick<ListeningPlaylist, "id" | "name" | "trackIds" | "deleted">) {
 const playlists = readListeningPlaylists(openUserId);
 const previous = playlists.find((playlist) => playlist.id === change.id);
 const trackIds = [...new Set(change.trackIds)];
 // Between two devices the later copy wins, so one without a change must not look like an edit.
 if (
  previous?.deleted === change.deleted &&
  previous.name === change.name &&
  previous.trackIds.join() === trackIds.join()
 ) {
  return;
 }

 const now = Date.now();
 const next = listeningPlaylistSchema.safeParse({
  ...change,
  trackIds,
  createdAt: previous?.createdAt ?? now,
  // Always later than the copy it replaces, whatever the clock of either device says.
  updatedAt: Math.max(now, (previous?.updatedAt ?? 0) + 1),
 });
 // One entry that cannot be stored would keep all the others from being stored.
 if (next.success) keepPlaylists(mergeListeningPlaylists(playlists, [next.data]));
}

export const listeningLibraryStore = createStore<
 ListeningLibraryState,
 {
  /** Shows this learner's playlists. A second call for the same learner changes nothing. */
  open: (userId: string) => void;
  /** Creates the playlist or replaces its name and tracks; also brings back a deleted one. */
  savePlaylist: (playlist: Pick<ListeningPlaylist, "id" | "name" | "trackIds">) => void;
  deletePlaylist: (playlistId: string) => void;
  setIncludeExercises: (includeExercises: boolean) => void;
 }
>({ playlists: [], includeExercises: false }, ({ setState, get }) => ({
 open: (userId) => {
  if (userId === openUserId) return;
  // Playlists made before the session was known belong to it; another account's do not.
  const unsaved = openUserId ? [] : openPlaylists;
  openUserId = userId;
  setState((state) => ({ ...state, includeExercises: readIncludeExercises(userId) }));
  const playlists = mergeListeningPlaylists(unsaved, readStoredPlaylists(userId));
  if (unsaved.length > 0) keepPlaylists(playlists);
  else showPlaylists(playlists);
 },
 savePlaylist: ({ id, name, trackIds }) => {
  changePlaylist({ id, name, trackIds, deleted: false });
 },
 deletePlaylist: (playlistId) => {
  const playlist = get().playlists.find(({ id }) => id === playlistId);
  if (playlist) changePlaylist({ ...playlist, trackIds: [], deleted: true });
 },
 setIncludeExercises: (includeExercises) => {
  setState((state) => ({ ...state, includeExercises }));
  if (openUserId) writeIncludeExercises(openUserId, includeExercises);
 },
}));
