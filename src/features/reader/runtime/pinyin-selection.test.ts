import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { installPinyinSelection, isPinyinSelectionActive } from "./pinyin-selection";

class Target {
 constructor(private readonly isPinyin: boolean) {}
 closest() {
  return this.isPinyin ? this : null;
 }
}
const pinyin = new Target(true);
const hanzi = new Target(false);

/** The page as the installed behaviour hears it. */
function openPage() {
 const listeners = new Map<string, (event: object) => void>();
 vi.stubGlobal("Element", Target);
 vi.stubGlobal("window", { setTimeout, clearTimeout });
 vi.stubGlobal("document", {
  documentElement: { dataset: {} },
  addEventListener: (type: string, listener: (event: object) => void) =>
   listeners.set(type, listener),
 });
 installPinyinSelection();
 return (type: string, target = pinyin, pointerType = "touch") =>
  listeners.get(type)?.({ target, pointerType });
}

describe("Pinyin selection mode", () => {
 beforeEach(() => void vi.useFakeTimers());
 afterEach(() => {
  vi.useRealTimers();
  vi.unstubAllGlobals();
 });

 it("starts with the press of a mouse and ends with a press elsewhere", () => {
  const send = openPage();
  send("pointerdown", pinyin, "mouse");
  expect(isPinyinSelectionActive()).toBe(true);

  send("pointerdown", hanzi, "mouse");
  expect(isPinyinSelectionActive()).toBe(false);
 });

 it.each(["pointerup", "pointercancel"])("does not start when a finger is gone: %s", (end) => {
  const send = openPage();
  send("pointerdown");
  vi.advanceTimersByTime(150);
  send(end);
  vi.runAllTimers();
  expect(isPinyinSelectionActive()).toBe(false);
 });

 it("is ready before a resting finger selects, and stays for a scroll or tap on Pinyin", () => {
  const send = openPage();
  send("pointerdown");
  vi.advanceTimersByTime(250);
  expect(isPinyinSelectionActive()).toBe(true);

  send("pointerup");
  send("pointerdown");
  expect(isPinyinSelectionActive()).toBe(true);
  send("pointerdown", hanzi);
  expect(isPinyinSelectionActive()).toBe(false);
 });
});
