import { describe, expect, it } from "vitest";

import { restoreTrackIds, withTrackIds, withoutTrackIds } from "./playlist-edits";

describe("playlist edits", () => {
 it("adds new tracks at the end and keeps the place of the others", () => {
  expect(withTrackIds(["a", "b"], ["b", "c"])).toEqual(["a", "b", "c"]);
 });

 it("puts removed tracks back where they stood", () => {
  const previous = ["a", "b", "c", "d"];
  const removed = ["b", "d"];
  expect(restoreTrackIds(withoutTrackIds(previous, removed), previous, removed)).toEqual(previous);
 });

 it("keeps what was edited between the removal and its undo", () => {
  // "a" was removed, then "c" as well, then "e" was added; only "a" comes back.
  expect(restoreTrackIds(["b", "d", "e"], ["a", "b", "c", "d"], ["a"])).toEqual([
   "a",
   "b",
   "d",
   "e",
  ]);
  expect(restoreTrackIds(["b", "a"], ["a", "b"], ["a"])).toEqual(["b", "a"]);
 });
});
