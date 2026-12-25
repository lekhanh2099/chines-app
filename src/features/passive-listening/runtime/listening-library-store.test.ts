import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import type { ListeningPlaylist } from "../model/listening-playlist.schemas";

const start = new Date("2026-12-25T01:00:00.000Z");
const commute = { id: "p1", name: "Đi làm", trackIds: ["nhip-cau/l01-text"] };
const evening = { id: "p2", name: "Buổi tối", trackIds: ["nhip-cau/l02-text"] };

function createStorage() {
 const stored = new Map<string, string>();
 return {
  isFull: false,
  getItem: (key: string) => stored.get(key) ?? null,
  setItem(key: string, value: string) {
   if (this.isFull) throw new Error("QuotaExceededError");
   stored.set(key, value);
  },
 };
}

/** A tab with a store of its own on the storage of the browser. */
async function openTab({ storage = createStorage(), userId = "user-1" } = {}) {
 vi.stubGlobal("window", { localStorage: storage });
 vi.resetModules();
 const { addListeningPlaylists, listeningLibraryStore, readListeningPlaylists } =
  await import("./listening-library-store");
 listeningLibraryStore.actions.open(userId);
 return {
  ...listeningLibraryStore.actions,
  storage,
  add: (playlist: ListeningPlaylist) => addListeningPlaylists(userId, [playlist]),
  all: () => readListeningPlaylists(userId),
  names: () => listeningLibraryStore.state.playlists.map((playlist) => playlist.name),
  first: () => listeningLibraryStore.state.playlists[0],
  includesExercises: () => listeningLibraryStore.state.includeExercises,
 };
}

beforeEach(() => {
 vi.useFakeTimers({ toFake: ["Date"], now: start });
});

afterEach(() => {
 vi.useRealTimers();
 vi.unstubAllGlobals();
});

describe("listening library", () => {
 it("creates and changes a playlist, and still has it after a reload", async () => {
  const tab = await openTab();
  tab.savePlaylist(commute);
  vi.setSystemTime(start.getTime() + 5_000);
  tab.savePlaylist({ ...commute, name: "Tập gym", trackIds: ["a", "b", "a"] });

  const reloaded = await openTab({ storage: tab.storage });
  expect(reloaded.first()).toEqual({
   id: "p1",
   name: "Tập gym",
   trackIds: ["a", "b"],
   createdAt: start.getTime(),
   updatedAt: start.getTime() + 5_000,
   deleted: false,
  });
 });

 it("hides a deleted playlist, keeps an empty entry of it and undoes it in its old place", async () => {
  const tab = await openTab();
  tab.savePlaylist(commute);
  vi.setSystemTime(start.getTime() + 1_000);
  tab.savePlaylist(evening);

  tab.deletePlaylist("p1");
  expect(tab.names()).toEqual(["Buổi tối"]);
  expect(tab.all()[0]).toMatchObject({ id: "p1", trackIds: [], deleted: true });

  tab.savePlaylist(commute);
  expect(tab.names()).toEqual(["Đi làm", "Buổi tối"]);
  expect(tab.first()).toMatchObject(commute);
 });

 it("dates a change after the copy that it replaces, even when that one came from a fast clock", async () => {
  const tab = await openTab();
  const ahead = start.getTime() + 3_600_000;
  tab.add({ ...commute, createdAt: 0, updatedAt: ahead, deleted: false });
  tab.savePlaylist({ ...commute, name: "Tập gym" });
  expect(tab.first()).toMatchObject({ name: "Tập gym", updatedAt: ahead + 1 });
  tab.deletePlaylist("p1");
  expect(tab.all()[0]).toMatchObject({ deleted: true, updatedAt: ahead + 2 });
 });

 it("does not date a playlist anew when nothing changed", async () => {
  const tab = await openTab();
  tab.savePlaylist(commute);
  vi.setSystemTime(start.getTime() + 5_000);
  tab.savePlaylist(commute);
  expect(tab.first()?.updatedAt).toBe(start.getTime());
 });

 it("keeps what another tab stored in the meantime", async () => {
  const left = await openTab();
  const right = await openTab({ storage: left.storage });
  left.savePlaylist(commute);
  vi.setSystemTime(start.getTime() + 1_000);
  right.savePlaylist(evening);
  expect(right.names()).toEqual(["Đi làm", "Buổi tối"]);
  right.deletePlaylist("p1");

  vi.setSystemTime(start.getTime() + 2_000);
  left.savePlaylist({ ...evening, id: "p3", name: "Cuối tuần" });
  expect(left.names()).toEqual(["Buổi tối", "Cuối tuần"]);
  expect((await openTab({ storage: left.storage })).names()).toEqual(["Buổi tối", "Cuối tuần"]);
 });

 it("refuses a name that cannot be stored, so that the other playlists still are", async () => {
  const tab = await openTab();
  tab.savePlaylist({ ...commute, name: "" });
  tab.savePlaylist({ ...commute, name: "x".repeat(81) });
  tab.savePlaylist(evening);
  expect((await openTab({ storage: tab.storage })).names()).toEqual(["Buổi tối"]);
 });

 it("gives a playlist from before the session was known to the learner who signs in", async () => {
  const tab = await openTab({ userId: "" });
  tab.savePlaylist(commute);
  tab.open("user-1");
  expect(tab.names()).toEqual(["Đi làm"]);
  expect((await openTab({ storage: tab.storage })).names()).toEqual(["Đi làm"]);
 });

 it("shows nothing of one account to the next one in the same browser", async () => {
  const tab = await openTab();
  tab.savePlaylist(commute);
  tab.setIncludeExercises(true);

  tab.open("user-2");
  expect(tab.names()).toEqual([]);
  expect(tab.includesExercises()).toBe(false);

  tab.open("user-1");
  expect(tab.names()).toEqual(["Đi làm"]);
  expect(tab.includesExercises()).toBe(true);
 });

 it("keeps a change for the visit when storage is full, and stores it with the next one", async () => {
  const tab = await openTab();
  tab.storage.isFull = true;
  tab.savePlaylist(commute);
  expect(tab.names()).toEqual(["Đi làm"]);
  expect(() => tab.add({ ...evening, createdAt: 1, updatedAt: 1, deleted: false })).toThrow(
   "did not store",
  );
  expect(tab.names()).toEqual(["Đi làm"]);

  tab.storage.isFull = false;
  tab.savePlaylist(evening);
  expect((await openTab({ storage: tab.storage })).names()).toEqual(["Đi làm", "Buổi tối"]);
 });
});
