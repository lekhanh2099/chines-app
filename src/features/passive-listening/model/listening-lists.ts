import { z } from "zod";

import type { ListeningPlaylist } from "./listening-playlist.schemas";
import {
 listeningTrackKindSchema,
 type ListeningBook,
 type ListeningCover,
 type ListeningTrack,
 type ListeningTrackKind,
} from "./listening-track.schemas";

export const PASSIVE_LISTENING_PATH = "/skills/nghe-thu-dong";
/** The query of the page that names the open list. */
export const LISTENING_LIST_PARAM = "list";
/** The list of every recording; books and playlists go by their own ids. */
export const ALL_TRACKS_LIST_ID = "all";

export const listeningListKindSchema = z.enum(["all", "book", "playlist"]);

export type ListeningList = {
 id: string;
 kind: z.infer<typeof listeningListKindSchema>;
 title: string;
 /** One cover, or those of the first four tracks of a playlist. */
 covers: readonly ListeningCover[];
 tracks: readonly ListeningTrack[];
};

const allTracksCover: ListeningCover = { glyph: "全", tone: "neutral" };
const emptyPlaylistCover: ListeningCover = { glyph: "听", tone: "neutral" };

/** The address of the page with one list open. */
export function listeningListHref(listId: string) {
 return listId === ALL_TRACKS_LIST_ID
  ? PASSIVE_LISTENING_PATH
  : `${PASSIVE_LISTENING_PATH}?${LISTENING_LIST_PARAM}=${encodeURIComponent(listId)}`;
}

export function listeningPlaylistList(
 playlist: Pick<ListeningPlaylist, "id" | "name" | "trackIds">,
 books: readonly ListeningBook[],
): ListeningList {
 const known = new Map(books.flatMap((book) => book.tracks.map((track) => [track.id, track])));
 const tracks = playlist.trackIds.flatMap((id) => known.get(id) ?? []);
 const covers = tracks.map((track) => track.cover);
 return {
  id: playlist.id,
  kind: listeningListKindSchema.enum.playlist,
  title: playlist.name,
  covers:
   covers.length >= 4
    ? covers.slice(0, 4)
    : covers.length > 0
      ? covers.slice(0, 1)
      : [emptyPlaylistCover],
  tracks,
 };
}

/**
 * Every list the learner can play: all recordings, each book, then the learner's own playlists.
 * Exercises only join the first two when the learner asked for them; in a playlist they were picked
 * by hand.
 */
export function buildListeningLists({
 books,
 playlists,
 includeExercises,
 allTitle,
}: {
 books: readonly ListeningBook[];
 playlists: readonly ListeningPlaylist[];
 includeExercises: boolean;
 allTitle: string;
}): ListeningList[] {
 const bookLists = books.map((book) => ({
  id: book.id,
  kind: listeningListKindSchema.enum.book,
  title: book.title,
  covers: [book.cover],
  tracks: visibleTracks(book.tracks, includeExercises),
 }));
 return [
  {
   id: ALL_TRACKS_LIST_ID,
   kind: listeningListKindSchema.enum.all,
   title: allTitle,
   covers: [allTracksCover],
   tracks: bookLists.flatMap((list) => list.tracks),
  },
  ...bookLists,
  ...playlists.map((playlist) => listeningPlaylistList(playlist, books)),
 ];
}

export function visibleTracks(tracks: readonly ListeningTrack[], includeExercises: boolean) {
 return tracks.filter(
  (track) => includeExercises || track.kind !== listeningTrackKindSchema.enum.exercise,
 );
}

/** The kinds that occur in a list, in their fixed order, with the number of tracks of each. */
export function countTrackKinds(tracks: readonly ListeningTrack[]) {
 return listeningTrackKindSchema.options
  .map((kind) => ({ kind, count: tracksOfKind(tracks, kind).length }))
  .filter(({ count }) => count > 0);
}

export function tracksOfKind(tracks: readonly ListeningTrack[], kind: ListeningTrackKind) {
 return tracks.filter((track) => track.kind === kind);
}

export function totalDurationSec(tracks: readonly ListeningTrack[]) {
 return tracks.reduce((total, track) => total + track.durationSec, 0);
}
