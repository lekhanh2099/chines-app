import { describe, expect, it } from "vitest";

import type { ListeningPlaylist } from "./listening-playlist.schemas";
import {
 freePlaylistName,
 listeningPlaylistsStamp,
 mergeListeningPlaylists,
 moveTrackId,
} from "./listening-playlists";

const base: ListeningPlaylist = {
 id: "p1",
 name: "Đi làm",
 trackIds: ["nhip-cau/l01-text"],
 createdAt: 1_000,
 updatedAt: 1_000,
 deleted: false,
};

describe("mergeListeningPlaylists", () => {
 it("keeps every playlist of both sides, oldest first", () => {
  const other = { ...base, id: "p0", createdAt: 2_000 };
  const sameAge = { ...base, id: "p2" };
  expect(mergeListeningPlaylists([other, sameAge], [base]).map(({ id }) => id)).toEqual([
   "p1",
   "p2",
   "p0",
  ]);
 });

 it.each([
  { change: "a rename", later: { ...base, name: "Buổi tối", updatedAt: 2_000 } },
  { change: "fewer tracks", later: { ...base, trackIds: [], updatedAt: 1_001 } },
  { change: "a deletion", later: { ...base, trackIds: [], deleted: true, updatedAt: 2_000 } },
 ])("keeps the later copy whichever side has it: $change", ({ later }) => {
  expect(mergeListeningPlaylists([base], [later])).toEqual([later]);
  expect(mergeListeningPlaylists([later], [base])).toEqual([later]);
 });

 it("brings a deleted playlist back when it was saved after the deletion", () => {
  const deleted = { ...base, trackIds: [], deleted: true, updatedAt: 2_000 };
  const restored = { ...base, updatedAt: 2_001 };
  expect(mergeListeningPlaylists([deleted], [restored])).toEqual([restored]);
 });

 it("picks the same copy on both sides when two were changed at the same time", () => {
  const renamed = { ...base, name: "Buổi tối" };
  const deleted = { ...base, trackIds: [], deleted: true };
  expect(mergeListeningPlaylists([base], [renamed])).toEqual(
   mergeListeningPlaylists([renamed], [base]),
  );
  expect(mergeListeningPlaylists([base], [deleted])).toEqual([base]);
  expect(mergeListeningPlaylists([deleted], [base])).toEqual([base]);
 });
});

describe("listeningPlaylistsStamp", () => {
 it("ignores the order and changes with every field", () => {
  const other = { ...base, id: "p2" };
  const stamp = listeningPlaylistsStamp([base, other]);
  expect(listeningPlaylistsStamp([other, base])).toBe(stamp);
  for (const changed of [
   { ...base, name: "Buổi tối" },
   { ...base, trackIds: [] },
   { ...base, updatedAt: 1_001 },
   { ...base, deleted: true },
  ]) {
   expect(listeningPlaylistsStamp([changed, other])).not.toBe(stamp);
  }
 });

 it("is not empty without playlists, because that means unreadable to the sync", () => {
  expect(listeningPlaylistsStamp([])).not.toBe("");
 });
});

describe("freePlaylistName", () => {
 const nameNext = (...names: string[]) =>
  freePlaylistName(
   names.map((name) => ({ name })),
   "Playlist mới",
   (number) => `Playlist mới ${number}`,
  );

 it("takes the first free number", () => {
  expect(nameNext()).toBe("Playlist mới");
  expect(nameNext("Đi làm")).toBe("Playlist mới");
  expect(nameNext("Playlist mới")).toBe("Playlist mới 2");
  expect(nameNext("Playlist mới 2", "Playlist mới")).toBe("Playlist mới 3");
  expect(nameNext("Playlist mới", "Playlist mới 3")).toBe("Playlist mới 2");
 });
});

describe("moveTrackId", () => {
 it("moves a track to the place of its neighbour", () => {
  expect(moveTrackId(["a", "b", "c"], "c", "b")).toEqual(["a", "c", "b"]);
  expect(moveTrackId(["a", "b", "c"], "a", "b")).toEqual(["b", "a", "c"]);
 });

 it("passes a stored track that is not shown", () => {
  expect(moveTrackId(["a", "gone", "b"], "b", "a")).toEqual(["b", "a", "gone"]);
  expect(moveTrackId(["a", "gone", "b"], "a", "b")).toEqual(["gone", "b", "a"]);
 });

 it("changes nothing when either track is not in the list", () => {
  expect(moveTrackId(["a", "b"], "c", "a")).toEqual(["a", "b"]);
  expect(moveTrackId(["a", "b"], "a", "c")).toEqual(["a", "b"]);
 });
});
