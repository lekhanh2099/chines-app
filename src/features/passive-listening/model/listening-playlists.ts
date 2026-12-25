import type { ListeningPlaylist } from "./listening-playlist.schemas";

/** Two copies of a playlist have the same text only when nothing differs between them. */
function playlistText(playlist: ListeningPlaylist) {
 const { id, name, trackIds, createdAt, updatedAt, deleted } = playlist;
 return JSON.stringify([id, name, trackIds, createdAt, updatedAt, deleted]);
}

/** Two copies can be equally late when the clock of a device was ahead: every device picks one. */
function isLaterCopy(left: ListeningPlaylist, right: ListeningPlaylist) {
 if (left.updatedAt !== right.updatedAt) return left.updatedAt > right.updatedAt;
 if (left.deleted !== right.deleted) return right.deleted;
 return playlistText(left) > playlistText(right);
}

/**
 * Joins the playlists that two devices or tabs know, the deleted ones included: the later copy of
 * each playlist stays, whichever side it comes from. Oldest playlist first.
 */
export function mergeListeningPlaylists(
 left: readonly ListeningPlaylist[],
 right: readonly ListeningPlaylist[],
) {
 const latest = new Map<string, ListeningPlaylist>();
 for (const playlist of [...left, ...right]) {
  const known = latest.get(playlist.id);
  if (!known || isLaterCopy(playlist, known)) latest.set(playlist.id, playlist);
 }
 return [...latest.values()].toSorted(
  (first, second) => first.createdAt - second.createdAt || (first.id < second.id ? -1 : 1),
 );
}

/** Tells two sets of playlists apart, whatever their order. Not empty for a set without any. */
export function listeningPlaylistsStamp(playlists: readonly ListeningPlaylist[]) {
 return `${playlists.length}:${playlists.map(playlistText).toSorted().join()}`;
}

/** The first name that is still free: `firstName`, then the numbered ones from 2 on. */
export function freePlaylistName(
 playlists: readonly Pick<ListeningPlaylist, "name">[],
 firstName: string,
 numberedName: (number: number) => string,
) {
 const taken = new Set(playlists.map((playlist) => playlist.name));
 const names = [firstName, ...playlists.map((_playlist, index) => numberedName(index + 2))];
 return names.find((name) => !taken.has(name)) ?? firstName;
}

/**
 * Puts a track where another one stands. For "up" and "down" that is the neighbour on screen: a
 * stored track that the app no longer has is not shown, so the next id may be an invisible one.
 */
export function moveTrackId(trackIds: readonly string[], trackId: string, targetId: string) {
 const target = trackIds.indexOf(targetId);
 if (target < 0 || !trackIds.includes(trackId)) return [...trackIds];
 return trackIds.filter((id) => id !== trackId).toSpliced(target, 0, trackId);
}
