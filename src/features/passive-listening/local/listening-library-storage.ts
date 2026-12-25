import { z } from "zod";

import {
 getBrowserStorage,
 readVersionedStorage,
 writeVersionedStorage,
} from "@/lib/storage/versioned-storage";

import {
 listeningPlaylistSchema,
 type ListeningPlaylist,
} from "../model/listening-playlist.schemas";
import { listeningPlaylistsStamp } from "../model/listening-playlists";

const noPlaylists: ListeningPlaylist[] = [];

const playlistsConfig = (userId: string) => ({
 key: `hanzihome:listening-playlists:${userId}`,
 version: 1,
 schema: z.array(listeningPlaylistSchema),
 fallback: noPlaylists,
});

const exercisesConfig = (userId: string) => ({
 key: `hanzihome:listening-exercises:${userId}`,
 version: 1,
 schema: z.boolean(),
 fallback: false,
});

/** A learner's playlists in this browser, with the deleted ones. */
export function readStoredPlaylists(userId: string) {
 return readVersionedStorage(getBrowserStorage(), playlistsConfig(userId));
}

/** Throws when the browser refuses to store them. */
export function writeStoredPlaylists(userId: string, playlists: ListeningPlaylist[]) {
 writeVersionedStorage(getBrowserStorage(), playlistsConfig(userId), playlists);
 // The shared helper stays silent about storage that is full or blocked.
 if (listeningPlaylistsStamp(readStoredPlaylists(userId)) !== listeningPlaylistsStamp(playlists)) {
  throw new Error("The browser did not store the playlists");
 }
}

/** Whether this learner wants listening exercises in the lists of the books. */
export function readIncludeExercises(userId: string) {
 return readVersionedStorage(getBrowserStorage(), exercisesConfig(userId));
}

export function writeIncludeExercises(userId: string, includeExercises: boolean) {
 writeVersionedStorage(getBrowserStorage(), exercisesConfig(userId), includeExercises);
}
