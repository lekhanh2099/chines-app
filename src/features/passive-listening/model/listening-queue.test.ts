import { describe, expect, it } from "vitest";

import {
 followList,
 isLastInQueue,
 nextInQueue,
 previousInQueue,
 reorderQueue,
 startQueue,
 type ListeningQueue,
} from "./listening-queue";
import type { ListeningTrack } from "./listening-track.schemas";

const track = (id: string): ListeningTrack => ({
 id,
 src: `/audio/${id}.mp3`,
 title: id,
 kind: "text",
 bookId: "book",
 bookTitle: "Book",
 lessonNumber: 1,
 durationSec: 60,
 cover: { glyph: "听", tone: "accent" },
 href: "/skills",
});
const list = (...ids: string[]) => ({
 listId: "list",
 listTitle: "List",
 tracks: ids.map(track),
});
/** Counts down, so that a shuffle turns the order around. */
const reversing = () => {
 let place = 1;
 return () => (place -= 0.01);
};
const start = (
 ids: string[],
 { startId, shuffle = false }: { startId?: string; shuffle?: boolean },
) => startQueue({ ...list(...ids), startId }, shuffle, reversing());

/** What is heard from here on when nobody touches the player. */
function heard(queue: ListeningQueue, count: number, shuffle = false, random = reversing()) {
 const ids: string[] = [];
 let next: ReturnType<typeof nextInQueue> = queue;
 while (next && ids.length < count) {
  ids.push(next.currentId);
  next = nextInQueue(next, shuffle, random);
 }
 return ids;
}

describe("starting a list", () => {
 it("begins with the first track, or with the chosen one", () => {
  expect(heard(start(["a", "b", "c"], {}), 4)).toEqual(["a", "b", "c", "a"]);
  expect(heard(start(["a", "b", "c"], { startId: "b" }), 3)).toEqual(["b", "c", "a"]);
  expect(start(["a", "b"], { startId: "gone" }).currentId).toBe("a");
 });

 it("shuffles everything after the chosen track, and without one starts anywhere", () => {
  expect(start(["a", "b", "c", "d"], { startId: "b", shuffle: true }).order).toEqual([
   "b",
   "d",
   "c",
   "a",
  ]);
  const queue = start(["a", "b", "c", "d"], { shuffle: true });
  expect(queue.currentId).toBe("d");
  expect(queue.order.toSorted()).toEqual(["a", "b", "c", "d"]);
  expect(queue.tracks.map(({ id }) => id)).toEqual(["a", "b", "c", "d"]);
 });
});

describe("moving", () => {
 it("shuffles each new round and never repeats the track that was just heard", () => {
  for (let attempt = 0; attempt < 200; attempt += 1) {
   const queue = startQueue(list("a", "b", "c"), true, Math.random);
   const ids = heard(queue, 9, true, Math.random);
   expect(ids.slice(0, 3).toSorted()).toEqual(["a", "b", "c"]);
   expect(ids.slice(3, 6).toSorted()).toEqual(["a", "b", "c"]);
   expect(ids.slice(6, 9).toSorted()).toEqual(["a", "b", "c"]);
   ids.forEach((id, index) => expect(id).not.toBe(ids[index + 1]));
  }
 });

 it("stays with a list of one track", () => {
  const queue = start(["a"], {});
  expect(isLastInQueue(queue)).toBe(true);
  expect(nextInQueue(queue, false, reversing())).toBe(queue);
  expect(nextInQueue(queue, true, reversing())).toBe(queue);
 });

 it("goes back up to the first track", () => {
  const queue = start(["a", "b"], { startId: "b" });
  const first = previousInQueue(queue);
  expect(first.currentId).toBe("a");
  expect(previousInQueue(first)).toBe(first);
 });
});

describe("shuffle during a track", () => {
 it("keeps the current track and plays every other one after it", () => {
  const queue = reorderQueue(start(["a", "b", "c", "d"], { startId: "c" }), true, reversing());
  expect(queue.order).toEqual(["c", "d", "b", "a"]);
 });

 it("goes on in the order of the list when it is turned off", () => {
  const queue = start(["a", "b", "c", "d"], { startId: "c", shuffle: true });
  expect(heard(reorderQueue(queue, false, reversing()), 3)).toEqual(["c", "d", "a"]);
 });
});

describe("an edit of the list", () => {
 it("plays new tracks last and leaves out removed ones", () => {
  const queue = start(["a", "b", "c"], {});
  expect(heard(followList(queue, list("a", "c", "d"), false), 4)).toEqual(["a", "c", "d", "a"]);
 });

 it("follows a new order and a new name", () => {
  const queue = start(["a", "b", "c"], {});
  const edited = followList(queue, { ...list("b", "a", "c"), listTitle: "New" }, false);
  expect(edited.listTitle).toBe("New");
  expect(heard(edited, 3)).toEqual(["a", "c", "b"]);
 });

 it("keeps the shuffled order", () => {
  const queue = start(["a", "b", "c", "d"], { startId: "a", shuffle: true });
  expect(queue.order).toEqual(["a", "d", "c", "b"]);
  const edited = followList(queue, list("e", "a", "b", "d"), true);
  expect(edited.order).toEqual(["a", "d", "b", "e"]);
 });

 it("lets the current track end before it leaves, from its old place", () => {
  const queue = followList(start(["a", "b", "c"], { startId: "b" }), list("a", "c"), false);
  expect(previousInQueue(queue).currentId).toBe("a");
  expect(heard(queue, 4)).toEqual(["b", "c", "a", "c"]);
  const next = nextInQueue(queue, false, reversing());
  expect(next?.tracks.map(({ id }) => id)).toEqual(["a", "c"]);
 });

 it("does not bring a removed track back in the next round", () => {
  const queue = start(["a", "b", "c"], { startId: "a", shuffle: true });
  const last = { ...queue, currentId: "b" };
  expect(last.order).toEqual(["a", "c", "b"]);
  const ids = heard(followList(last, list("a", "c"), true), 5, true);
  expect(ids[0]).toBe("b");
  expect(ids.slice(1)).not.toContain("b");
 });

 it("keeps a track that was put back", () => {
  const removed = followList(start(["a", "b"], {}), list("b"), false);
  expect(heard(followList(removed, list("a", "b"), false), 3)).toEqual(["a", "b", "a"]);
 });

 it("has nothing left after the last track of an emptied list", () => {
  const queue = followList(start(["a", "b"], {}), list(), false);
  expect(queue.order).toEqual(["a"]);
  expect(nextInQueue(queue, false, reversing())).toBeUndefined();
 });
});
