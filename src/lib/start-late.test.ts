import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { startLate } from "./start-late";

describe("startLate", () => {
 beforeEach(() => {
  vi.useFakeTimers();
  vi.stubGlobal("window", Object.assign(new EventTarget(), { setTimeout, clearTimeout }));
 });
 afterEach(() => {
  vi.useRealTimers();
  vi.unstubAllGlobals();
 });

 it("leaves the start of the page alone and tries again when the network is back", async () => {
  const start = vi.fn().mockRejectedValueOnce(new Error("no network")).mockResolvedValue(undefined);
  startLate(start);
  expect(start).not.toHaveBeenCalled();

  await vi.runAllTimersAsync();
  expect(start).toHaveBeenCalledTimes(1);

  window.dispatchEvent(new Event("online"));
  window.dispatchEvent(new Event("online"));
  expect(start).toHaveBeenCalledTimes(2);
 });

 it("starts nothing after it has ended", async () => {
  const start = vi.fn().mockRejectedValue(new Error("no network"));
  startLate(start)();
  await vi.runAllTimersAsync();
  expect(start).not.toHaveBeenCalled();

  const end = startLate(start);
  await vi.runAllTimersAsync();
  end();
  window.dispatchEvent(new Event("online"));
  expect(start).toHaveBeenCalledTimes(1);
 });
});
