import { beforeEach, describe, expect, it } from "vitest";

import { playerBarStore, selectIsAppBarShown } from "./player-bar-store";

const { claim, release, appPlays, appPauses, appYields } = playerBarStore.actions;
const isAppBarShown = () => selectIsAppBarShown(playerBarStore.get());

beforeEach(() => {
 release(playerBarStore.get().pagePlayerId);
 appYields();
});

describe("playerBarStore", () => {
 it("gives the bar to the page that opens while the app player is paused", () => {
  appPlays();
  appPauses();
  expect(isAppBarShown()).toBe(true);

  claim("lesson-1");
  expect(isAppBarShown()).toBe(false);

  release("lesson-1");
  expect(isAppBarShown()).toBe(true);
 });

 it("leaves the bar to the app player that sounds, also after a pause on that page", () => {
  appPlays();
  claim("lesson-1");
  expect(isAppBarShown()).toBe(true);

  appPauses();
  expect(isAppBarShown()).toBe(true);
 });

 it("changes hands when the other player starts", () => {
  appPlays();
  claim("lesson-1");

  appYields();
  expect(isAppBarShown()).toBe(false);

  appPlays();
  expect(isAppBarShown()).toBe(true);
 });

 it("ignores the cleanup of a page that was already replaced", () => {
  claim("lesson-1");
  claim("lesson-2");
  release("lesson-1");
  expect(isAppBarShown()).toBe(false);
 });
});
