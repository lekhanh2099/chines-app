import { z } from "zod";

import { listeningTrackSchema, type ListeningTrack } from "./listening-track.schemas";

export const listeningRepeatSchema = z.enum(["all", "one", "off"]);
export type ListeningRepeat = z.infer<typeof listeningRepeatSchema>;

/**
 * What is being listened to: a copy of a list, taken when it was started. Browsing other lists does
 * not touch it, and it can go on after its list was deleted.
 */
export const listeningQueueSchema = z.strictObject({
 listId: z.string().min(1),
 listTitle: z.string().min(1),
 /** In the order of the list, for turning shuffle off again. */
 tracks: z.array(listeningTrackSchema).min(1),
 /** Track ids in the order they play. */
 order: z.array(z.string().min(1)).min(1),
 currentId: z.string().min(1),
 /** The list no longer has the current track: it leaves the queue once another track follows. */
 currentIsRemoved: z.boolean().optional(),
});
export type ListeningQueue = z.infer<typeof listeningQueueSchema>;

/** A list as the learner sees it when starting or editing it. */
export type PlayableList = Pick<ListeningQueue, "listId" | "listTitle"> & {
 tracks: readonly ListeningTrack[];
};

/** `Math.random`, or a fixed row of numbers in a test. */
type Random = () => number;

export function currentTrack(queue: ListeningQueue) {
 return queue.tracks.find((track) => track.id === queue.currentId);
}

function idsOf(tracks: readonly ListeningTrack[]) {
 return tracks.map((track) => track.id);
}

function shuffled(ids: readonly string[], random: Random) {
 return ids
  .map((id) => ({ id, place: random() }))
  .toSorted((left, right) => left.place - right.place)
  .map(({ id }) => id);
}

/** The order that goes on from `firstId`: everything else after it, shuffled. */
function shuffledFrom(firstId: string, ids: readonly string[], random: Random) {
 const others = ids.filter((id) => id !== firstId);
 return [firstId, ...shuffled(others, random)];
}

/** Starts a list of at least one track from `startId`, or from its first; shuffled, from any. */
export function startQueue(
 { listId, listTitle, tracks, startId = "" }: PlayableList & { startId?: string },
 shuffle: boolean,
 random: Random,
): ListeningQueue {
 const ids = idsOf(tracks);
 const [firstId] = shuffle ? shuffled(ids, random) : ids;
 const currentId = ids.includes(startId) ? startId : firstId;
 return {
  listId,
  listTitle,
  tracks: [...tracks],
  order: shuffle ? shuffledFrom(currentId, ids, random) : ids,
  currentId,
 };
}

/** Makes another track of the queue the current one. */
export function moveInQueue(queue: ListeningQueue, trackId: string): ListeningQueue {
 if (trackId === queue.currentId) return queue;
 if (!queue.currentIsRemoved) return { ...queue, currentId: trackId };
 return {
  ...queue,
  tracks: queue.tracks.filter((track) => track.id !== queue.currentId),
  order: queue.order.filter((id) => id !== queue.currentId),
  currentId: trackId,
  currentIsRemoved: false,
 };
}

export function isLastInQueue(queue: ListeningQueue) {
 return queue.order.at(-1) === queue.currentId;
}

/**
 * The queue one track further. After the last track a new round starts, shuffled anew and not with
 * the track that was just heard. Nothing when the only track left was removed from its list.
 */
export function nextInQueue(queue: ListeningQueue, shuffle: boolean, random: Random) {
 if (!isLastInQueue(queue)) {
  return moveInQueue(queue, queue.order[queue.order.indexOf(queue.currentId) + 1]);
 }
 const others = queue.order.filter((id) => id !== queue.currentId);
 if (others.length === 0) return queue.currentIsRemoved ? undefined : queue;
 if (!shuffle) return moveInQueue(queue, others[0]);
 const [firstId] = shuffled(others, random);
 const next = moveInQueue(queue, firstId);
 return { ...next, order: shuffledFrom(firstId, next.order, random) };
}

/** The queue one track back. At the first track it stays as it is. */
export function previousInQueue(queue: ListeningQueue) {
 const place = queue.order.indexOf(queue.currentId);
 return place > 0 ? moveInQueue(queue, queue.order[place - 1]) : queue;
}

/** Shuffles what follows the current track, or goes on from it in the order of the list. */
export function reorderQueue(
 queue: ListeningQueue,
 shuffle: boolean,
 random: Random,
): ListeningQueue {
 const ids = idsOf(queue.tracks);
 return { ...queue, order: shuffle ? shuffledFrom(queue.currentId, ids, random) : ids };
}

/**
 * Follows an edit of the list. In a shuffled queue new tracks come last, otherwise everything stands
 * where the list has it. The current track plays on, even when the list no longer has it.
 */
export function followList(
 queue: ListeningQueue,
 { listTitle, tracks }: PlayableList,
 shuffle: boolean,
): ListeningQueue {
 const current = currentTrack(queue);
 const isRemoved = !tracks.some((track) => track.id === queue.currentId);
 const kept = current && isRemoved ? tracks.toSpliced(oldPlace(queue, tracks), 0, current) : tracks;
 const ids = idsOf(kept);
 return {
  ...queue,
  listTitle,
  tracks: [...kept],
  order: shuffle
   ? [
      ...queue.order.filter((id) => ids.includes(id)),
      ...ids.filter((id) => !queue.order.includes(id)),
     ]
   : ids,
  currentIsRemoved: isRemoved,
 };
}

/** Where a removed current track stands among `tracks`: behind what came before it in the queue. */
function oldPlace(queue: ListeningQueue, tracks: readonly ListeningTrack[]) {
 const ids = idsOf(tracks);
 const oldIds = idsOf(queue.tracks);
 const before = oldIds.slice(0, oldIds.indexOf(queue.currentId)).findLast((id) => ids.includes(id));
 return tracks.findIndex((track) => track.id === before) + 1;
}
