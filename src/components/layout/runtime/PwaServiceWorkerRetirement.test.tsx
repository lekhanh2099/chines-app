import { readFileSync } from "node:fs";
import { runInNewContext } from "node:vm";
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

import { PwaServiceWorkerRetirement } from "./PwaServiceWorkerRetirement";

describe("PwaServiceWorkerRetirement", () => {
 const origin = "https://hanzihome.example";
 const scope = origin + "/";
 const scriptURL = origin + "/sw.js";
 const update = vi.fn<ServiceWorkerRegistration["update"]>();
 const register = vi.fn<ServiceWorkerContainer["register"]>();

 beforeEach(() => {
  harness.effects.length = 0;
  vi.clearAllMocks();
 });

 afterEach(() => vi.unstubAllGlobals());

 it("renders no client UI", () => {
  expect(renderToStaticMarkup(createElement(PwaServiceWorkerRetirement))).toBe("");
 });

 it.each([
  { name: "fresh profile", registration: undefined, shouldUpdate: false },
  {
   name: "legacy offline worker",
   registration: { scope, active: { scriptURL }, update },
   shouldUpdate: true,
  },
  {
   name: "another scope",
   registration: { scope: scope + "tools/", active: { scriptURL }, update },
   shouldUpdate: false,
  },
  {
   name: "another script",
   registration: { scope, active: { scriptURL: origin + "/tools.js" }, update },
   shouldUpdate: false,
  },
 ])(
  "only requests a retirement update for the legacy app worker ($name)",
  async ({ registration, shouldUpdate }) => {
   const getRegistration = vi.fn(async () => registration);
   vi.stubGlobal("window", { location: { origin } });
   vi.stubGlobal("navigator", { serviceWorker: { getRegistration, register } });
   renderToStaticMarkup(createElement(PwaServiceWorkerRetirement));
   for (const effect of harness.effects) effect();
   await Promise.resolve();

   expect(getRegistration).toHaveBeenCalledWith(scope);
   expect(update).toHaveBeenCalledTimes(shouldUpdate ? 1 : 0);
   expect(register).not.toHaveBeenCalled();
  },
 );
});

describe("the worker served at /sw.js", () => {
 it("claims existing clients, deletes only the study caches, and unregisters", async () => {
  const script = readFileSync(new URL("../../../../public/sw.js", import.meta.url), "utf8");
  const listeners = new Map<
   string,
   (event: { waitUntil: (transition: Promise<void>) => void }) => void
  >();
  const unregister = vi.fn<ServiceWorkerRegistration["unregister"]>().mockResolvedValue(true);
  const claim = vi.fn<() => Promise<void>>().mockResolvedValue();
  const skipWaiting = vi.fn<() => Promise<void>>().mockResolvedValue();
  const remove = vi.fn<CacheStorage["delete"]>().mockResolvedValue(true);
  runInNewContext(script, {
   self: {
    addEventListener(
     name: string,
     listener: (event: { waitUntil: (transition: Promise<void>) => void }) => void,
    ) {
     listeners.set(name, listener);
    },
    clients: { claim },
    registration: { unregister },
    skipWaiting,
   },
   caches: {
    keys: async () => [
     "hanzihome-static-v13",
     "hanzihome-static-v12",
     "hanzihome-offline-owner",
     "hanzihome-textbook-lessons",
     "hanzihome-note-pdfs-v1",
     "unrelated-cache",
    ],
    delete: remove,
   },
  });

  expect([...listeners.keys()]).toEqual(["install", "activate"]);
  const waitUntil = vi.fn<(transition: Promise<void>) => void>();
  for (const listener of listeners.values()) {
   listener({ waitUntil });
  }
  await Promise.all(waitUntil.mock.calls.map(([transition]) => transition));

  expect(skipWaiting).toHaveBeenCalledOnce();
  expect(claim).toHaveBeenCalledOnce();
  expect(remove.mock.calls.flat()).toEqual([
   "hanzihome-static-v13",
   "hanzihome-static-v12",
   "hanzihome-offline-owner",
   "hanzihome-textbook-lessons",
  ]);
  expect(unregister).toHaveBeenCalledOnce();
 });
});
