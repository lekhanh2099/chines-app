import { z } from "zod";

import type { ListeningPlaylist } from "./listening-playlist.schemas";
import {
 listeningBookKindSchema,
 listeningTrackKindSchema,
 type ListeningBook,
 type ListeningCover,
 type ListeningTrack,
 type ListeningTrackKind,
} from "./listening-track.schemas";

export const PASSIVE_LISTENING_PATH = "/skills/nghe-thu-dong";
/** The query of the page that names the open list. */
export const LISTENING_LIST_PARAM = "list";
/** The query of the page while the text of the track that plays stands in for the list. */
export const LISTENING_TEXT_PARAM = "text";
/** The list of every recording, without the words; books and playlists go by their own ids. */
export const ALL_TRACKS_LIST_ID = "all";
/** The list that fills itself with the recordings and the words of the lessons a learner marked. */
export const MARKED_TRACKS_LIST_ID = "marked";

/** In the order that the panel shows them. */
export const listeningListKindSchema = z.enum(["all", "marked", "book", "playlist", "vocab"]);

export type ListeningList = Pick<ListeningBook, "id" | "title" | "shortTitle"> & {
 kind: z.infer<typeof listeningListKindSchema>;
 /** One cover, or those of the first four tracks of a playlist. */
 covers: readonly ListeningCover[];
 tracks: readonly ListeningTrack[];
 /** It is not known yet what is on the list. */
 isPending?: boolean;
};

const allTracksCover: ListeningCover = { glyph: "全", tone: "neutral" };
/** From 收藏, what Chinese apps call the things that one keeps. */
const markedTracksCover: ListeningCover = { glyph: "藏", tone: "neutral" };
const emptyPlaylistCover: ListeningCover = { glyph: "听", tone: "neutral" };

/** The address of the page with one list open. */
export function listeningListHref(listId: string) {
 return listId === ALL_TRACKS_LIST_ID
  ? PASSIVE_LISTENING_PATH
  : `${PASSIVE_LISTENING_PATH}?${LISTENING_LIST_PARAM}=${encodeURIComponent(listId)}`;
}

/** A saved whole recording stands for all its parts. Keep unavailable ids through edits. */
export function playlistTrackIds(trackIds: readonly string[], books: readonly ListeningBook[]) {
 const parts = Map.groupBy(
  books.flatMap((book) => book.tracks.filter((track) => track.startSec !== undefined)),
  (track) => track.id.split("#")[0],
 );
 return [...new Set(trackIds.flatMap((id) => parts.get(id)?.map((track) => track.id) ?? id))];
}

export function listeningPlaylistList(
 playlist: Pick<ListeningPlaylist, "id" | "name" | "trackIds">,
 books: readonly ListeningBook[],
): ListeningList {
 const known = new Map(books.flatMap((book) => book.tracks.map((track) => [track.id, track])));
 const tracks = playlistTrackIds(playlist.trackIds, books).flatMap((id) => known.get(id) ?? []);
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

/** The tracks of the marked lessons. */
export function markedTrackIds(
 books: readonly ListeningBook[],
 lessonIds: readonly string[],
): ReadonlySet<string> {
 const marked = new Set(lessonIds);
 return new Set(
  books.flatMap(({ lessons }) =>
   lessons.flatMap(({ id, trackIds }) => (marked.has(id) ? trackIds : [])),
  ),
 );
}

/**
 * Every list the learner can play: all recordings, the marked lessons, each textbook, the learner's
 * own playlists, and then the words of each textbook. Exercises only join when the learner asked for
 * them; in a playlist they were picked by hand.
 */
export function buildListeningLists({
 books,
 playlists,
 includeExercises,
 markedIds,
 titles,
}: {
 books: readonly ListeningBook[];
 playlists: readonly ListeningPlaylist[];
 includeExercises: boolean;
 /** Missing until the marks of the learner are loaded. */
 markedIds?: ReadonlySet<string>;
 titles: { all: string; marked: string };
}): ListeningList[] {
 const listsOf = (kind: ListeningBook["kind"]) =>
  books
   .filter((book) => book.kind === kind)
   .map(({ id, kind: bookKind, title, shortTitle, cover, tracks }) => ({
    id,
    kind: bookKind,
    title,
    shortTitle,
    covers: [cover],
    tracks: visibleTracks(tracks, includeExercises),
   }));
 const recordingLists = listsOf(listeningBookKindSchema.enum.book);
 const vocabLists = listsOf(listeningBookKindSchema.enum.vocab);
 return [
  {
   id: ALL_TRACKS_LIST_ID,
   kind: listeningListKindSchema.enum.all,
   title: titles.all,
   covers: [allTracksCover],
   tracks: recordingLists.flatMap((list) => list.tracks),
  },
  {
   id: MARKED_TRACKS_LIST_ID,
   kind: listeningListKindSchema.enum.marked,
   title: titles.marked,
   covers: [markedTracksCover],
   tracks: [...recordingLists, ...vocabLists].flatMap((list) =>
    list.tracks.filter((track) => markedIds?.has(track.id)),
   ),
   isPending: markedIds === undefined,
  },
  ...recordingLists,
  ...playlists.map((playlist) => listeningPlaylistList(playlist, books)),
  ...vocabLists,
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

export function totalWordCount(tracks: readonly ListeningTrack[]) {
 return tracks.reduce((total, { wordCount = 0 }) => total + wordCount, 0);
}
