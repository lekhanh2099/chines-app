import { createElement, type EffectCallback } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

const harness = vi.hoisted(() => ({ effects: new Array<EffectCallback>() }));
vi.mock("react", async (importOriginal) => {
 const original = await importOriginal<typeof import("react")>();
 return {
  ...original,
  useEffect: (effect: EffectCallback) => harness.effects.push(effect),
 };
});

import { PwaServiceWorker } from "./PwaServiceWorker";

describe("PwaServiceWorker", () => {
 const origin = "https://hanzihome.example";
 const scope = origin + "/";
 const scriptURL = origin + "/sw.js";
 const register = vi.fn(async () => {});
 const unregister = vi.fn(async () => true);
 const getRegistration = vi.fn<() => Promise<object>>();
 const pageEvents = new EventTarget();

 function mount({ readyState = "complete" } = {}) {
  vi.stubGlobal("document", { readyState });
  vi.stubGlobal("window", {
   location: { origin },
   addEventListener: pageEvents.addEventListener.bind(pageEvents),
   removeEventListener: pageEvents.removeEventListener.bind(pageEvents),
  });
  vi.stubGlobal("navigator", { serviceWorker: { getRegistration, register } });
  const markup = renderToStaticMarkup(createElement(PwaServiceWorker));
  const cleanups = harness.effects.map((effect) => effect());
  return { markup, cleanups };
 }

 beforeEach(() => {
  harness.effects.length = 0;
  vi.clearAllMocks();
 });

 afterEach(() => {
  vi.unstubAllEnvs();
  vi.unstubAllGlobals();
 });

 it("registers the worker for the whole app, always comparing it with the server", () => {
  const { markup } = mount();

  expect(markup).toBe("");
  expect(register).toHaveBeenCalledExactlyOnceWith(scriptURL, { scope, updateViaCache: "none" });
 });

 it("lets the page finish loading first", () => {
  mount({ readyState: "interactive" });
  expect(register).not.toHaveBeenCalled();

  pageEvents.dispatchEvent(new Event("load"));
  expect(register).toHaveBeenCalledOnce();
 });

 it.each([
  { name: "no worker", registration: {}, removed: false },
  {
   name: "the app worker",
   registration: { scope, active: { scriptURL }, unregister },
   removed: true,
  },
  {
   name: "another scope",
   registration: { scope: scope + "tools/", active: { scriptURL }, unregister },
   removed: false,
  },
  {
   name: "another script",
   registration: { scope, active: { scriptURL: origin + "/tools.js" }, unregister },
   removed: false,
  },
 ])("only removes the app worker during development ($name)", async ({ registration, removed }) => {
  vi.stubEnv("NODE_ENV", "development");
  getRegistration.mockResolvedValue(registration);
  mount();
  await vi.waitFor(() => expect(getRegistration).toHaveBeenCalledWith(scope));
  await Promise.resolve();

  expect(unregister).toHaveBeenCalledTimes(removed ? 1 : 0);
  expect(register).not.toHaveBeenCalled();
 });
});
