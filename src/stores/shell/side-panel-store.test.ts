import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { sidePanelStore } from "@/stores/shell/side-panel-store";

const stored = new Map<string, string>();

beforeEach(() => {
 vi.stubGlobal("window", {
  localStorage: {
   getItem: (key: string) => stored.get(key) ?? null,
   setItem: (key: string, value: string) => stored.set(key, value),
   removeItem: (key: string) => stored.delete(key),
  },
 });
});

afterEach(() => {
 stored.clear();
 sidePanelStore.actions.hydrate();
 vi.unstubAllGlobals();
});

describe("sidePanelStore", () => {
 it("remembers each panel's size on its own", () => {
  sidePanelStore.actions.setMini("notes", true);
  sidePanelStore.actions.setMini("settings", true);
  sidePanelStore.actions.setMini("notes", false);

  sidePanelStore.actions.hydrate();

  expect(sidePanelStore.state.mini).toEqual({ notes: false, settings: true });
 });

 it("keeps a size saved in another tab when this tab changes a different panel", () => {
  sidePanelStore.actions.setMini("notes", true);
  const saved = [...stored.entries()];
  stored.clear();
  sidePanelStore.actions.hydrate();
  for (const [key, value] of saved) stored.set(key, value);

  sidePanelStore.actions.setMini("settings", true);

  expect(sidePanelStore.state.mini).toEqual({ notes: true, settings: true });
 });
});
