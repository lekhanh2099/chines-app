/** Adds tracks at the end; a track that is in the playlist keeps its place. */
export function withTrackIds(trackIds: readonly string[], addedIds: readonly string[]) {
 return [...new Set([...trackIds, ...addedIds])];
}

export function withoutTrackIds(trackIds: readonly string[], removedIds: readonly string[]) {
 return trackIds.filter((id) => !removedIds.includes(id));
}

/**
 * Takes a removal back: the removed tracks return to where they stood in `previousIds`. Whatever
 * else was edited since then stays.
 */
export function restoreTrackIds(
 trackIds: readonly string[],
 previousIds: readonly string[],
 removedIds: readonly string[],
) {
 return previousIds.reduce(
  (restored, id, index) =>
   removedIds.includes(id) && !restored.includes(id) ? restored.toSpliced(index, 0, id) : restored,
  [...trackIds],
 );
}
