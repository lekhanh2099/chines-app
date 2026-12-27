import { describe, expect, it } from "vitest";

import { getVisibleNoteTabs } from "./note-tabs-layout";

const tabs = ["a", "b", "c", "d", "e"].map((noteId) => ({ noteId, title: noteId }));
const visible = (active: string, width: number) =>
 getVisibleNoteTabs(tabs, active, width).map((tab) => tab.noteId);

describe("getVisibleNoteTabs", () => {
 it("shows every tab when they fit", () => {
  expect(visible("a", 2000)).toEqual(["a", "b", "c", "d", "e"]);
 });

 it("keeps the active tab whatever the width", () => {
  for (const { noteId } of tabs) {
   for (const width of [0, 280, 420, 560, 700]) expect(visible(noteId, width)).toContain(noteId);
  }
  expect(visible("c", 0)).toEqual(["c"]);
 });

 it("fills the width with neighbours", () => {
  expect(visible("e", 480)).toEqual(["c", "d", "e"]);
  expect(visible("a", 480)).toEqual(["a", "b", "c"]);
 });
});
