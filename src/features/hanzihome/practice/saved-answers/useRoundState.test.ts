import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { previousAnswersStore } from "./previous-answers-store";
import { runHook } from "./run-hook.fixture";
import { useRoundState } from "./useRoundState";

const { setShown, hydrate } = previousAnswersStore.actions;
const storageKey = "chines-app:show-previous-answers";

describe("the switch for earlier answers", () => {
 const saved = new Map<string, string>();
 const localStorage = {
  getItem: (key: string) => saved.get(key) ?? null,
  setItem: (key: string, value: string) => saved.set(key, value),
 };

 beforeEach(() => {
  saved.clear();
  vi.stubGlobal("window", { localStorage });
  setShown(true);
 });
 afterEach(() => vi.unstubAllGlobals());

 it("is on until the learner turns it off, and stays off on this device", () => {
  saved.clear();
  hydrate();
  expect(previousAnswersStore.get().isShown).toBe(true);

  setShown(false);
  const stored = saved.get(storageKey) ?? "";
  setShown(true);
  saved.set(storageKey, stored);
  hydrate();
  expect(previousAnswersStore.get().isShown).toBe(false);
 });

 it("ignores a stored value that this version cannot read", () => {
  saved.set(storageKey, '{"version":9,"data":"yes"}');
  hydrate();
  expect(previousAnswersStore.get().isShown).toBe(true);
 });

 it("starts a new round only when it moves", () => {
  const { round } = previousAnswersStore.get();
  setShown(true);
  hydrate();
  expect(previousAnswersStore.get().round).toBe(round);
  setShown(false);
  expect(previousAnswersStore.get().round).toBe(round + 1);
 });

 it("begins the new round with what is carried over, then keeps the work of that round", () => {
  type Work = { draft: string; checked: boolean };
  const useWork = () =>
   useRoundState<Work>({ draft: "", checked: false }, ({ draft }) => ({ draft, checked: false }));
  const write = ({ update }: ReturnType<typeof useWork>) =>
   update(() => ({ draft: "你好", checked: true }));
  const check = ({ update }: ReturnType<typeof useWork>) =>
   update((work) => ({ ...work, checked: true }));
  const moveSwitch = () => setShown(!previousAnswersStore.get().isShown);

  expect(runHook(useWork, [write]).state).toEqual({ draft: "你好", checked: true });
  expect(runHook(useWork, [write, moveSwitch]).state).toEqual({ draft: "你好", checked: false });
  expect(runHook(useWork, [write, moveSwitch, check]).state).toEqual({
   draft: "你好",
   checked: true,
  });
 });
});
