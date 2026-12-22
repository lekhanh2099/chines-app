import { runInNewContext } from "node:vm";
import { createElement, type EffectCallback } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

const harness = vi.hoisted(() => ({
 effects: new Array<EffectCallback>(),
 pathname: "/",
 search: "",
 userId: "learner",
 replace: vi.fn(),
}));
vi.mock("react", async (importOriginal) => {
 const original = await importOriginal<typeof import("react")>();
 return {
  ...original,
  useEffect: (effect: EffectCallback) => harness.effects.push(effect),
 };
});
vi.mock("next/navigation", () => ({
 useSearchParams: () => new URLSearchParams(harness.search),
}));
vi.mock("@/i18n/navigation", () => ({
 usePathname: () => harness.pathname,
 useRouter: () => ({ replace: harness.replace }),
}));
vi.mock("@/components/providers/QueryProvider", () => ({
 useClientSession: () => ({ userId: harness.userId }),
}));
vi.mock("@/lib/content-version", () => ({ contentVersion: "deployment-1" }));

import { readStudyMetrics } from "@/lib/storage/storage-persistence";
import { StudyResumeAgent } from "./StudyResumeAgent";
import { readingPlaceKey, STUDY_START_SCRIPT } from "./study-start";

const origin = "https://hanzihome.example";

afterEach(() => vi.unstubAllGlobals());

describe("returning to the study page when the installed app starts", () => {
 const lesson = "/hsk/han-thuong-mai/3?tab=text";
 const savedLesson = `${origin}/vi/hsk/han-thuong-mai/3`;

 function createStorage() {
  const stored = new Map<string, string>();
  return {
   getItem: (key: string) => stored.get(key) ?? null,
   setItem: (key: string, value: string) => void stored.set(key, value),
   removeItem: (key: string) => void stored.delete(key),
  };
 }

 /** The app on one device. Every opened page is a new document, as all of them are offline. */
 function openApp({ savedPages = new Array<string>(), standalone = true } = {}) {
  const localStorage = createStorage();
  const device = { reachesServer: true, sessionStorage: createStorage() };
  const matchMedia = () => ({ matches: standalone });
  // Also true on a connection that reaches nothing, so it must not decide anything.
  const navigator = { onLine: true };

  /** The address that the page goes on to before it is drawn, or "". */
  function runHeadScript({ pathname, search, hash }: URL) {
   const replace = vi.fn<(address: string) => void>();
   runInNewContext(STUDY_START_SCRIPT, {
    document: { documentElement: { hasAttribute: () => !device.reachesServer } },
    location: { pathname: pathname === "/" ? "/vi" : `/vi${pathname}`, search, hash, replace },
    localStorage,
    sessionStorage: device.sessionStorage,
    matchMedia,
    navigator,
   });
   return replace.mock.lastCall?.[0] ?? "";
  }

  return {
   localStorage,
   goOffline: () => void (device.reachesServer = false),
   close: () => void (device.sessionStorage = createStorage()),
   /** The address that the app moves on to by itself, or "" when it stays on the page. */
   async open(path: string, userId = "learner") {
    const url = new URL(path, origin);
    const address = runHeadScript(url);
    if (address) return address;

    Object.assign(harness, { pathname: url.pathname, search: url.search.slice(1), userId });
    harness.effects.length = 0;
    harness.replace.mockClear();
    vi.stubGlobal("window", {
     location: { origin, pathname: `/vi${url.pathname}`, hash: "" },
     matchMedia,
     localStorage,
     sessionStorage: device.sessionStorage,
    });
    vi.stubGlobal("navigator", navigator);
    vi.stubGlobal("fetch", async () => {
     if (!device.reachesServer) throw new TypeError("Failed to fetch");
     return new Response();
    });
    vi.stubGlobal("performance", { getEntriesByType: () => [], now: () => 0 });
    vi.stubGlobal("caches", {
     match: async (page: string) => (savedPages.includes(page) ? new Response("saved") : undefined),
    });
    renderToStaticMarkup(createElement(StudyResumeAgent));
    const cleanups = harness.effects.map((effect) => effect());
    await new Promise((resolve) => setImmediate(resolve));
    for (const cleanup of cleanups) cleanup?.();
    return harness.replace.mock.lastCall?.[0] ?? "";
   },
  };
 }

 it("goes on to the study page before the home page is drawn, once per start", async () => {
  const app = openApp();
  expect(await app.open("/")).toBe("");
  expect(await app.open(lesson)).toBe("");
  app.close();
  expect(await app.open("/")).toBe(`/vi${lesson}`);
  expect(await app.open(lesson)).toBe("");
  expect(readStudyMetrics()).toMatchObject({ opens: 3, resumes: 1 });

  expect(await app.open("/")).toBe("");
  // The learner left the lesson, so the next start stays at home as well.
  app.close();
  expect(await app.open("/")).toBe("");
 });

 it("returns to the saved study page without a network", async () => {
  const app = openApp({ savedPages: [savedLesson] });
  await app.open(lesson);
  app.goOffline();
  app.close();
  expect(await app.open("/")).toBe(lesson);
  expect(await app.open(lesson)).toBe("");
  expect(await app.open("/")).toBe("");
 });

 it("stays at home when the page is not saved and the server is out of reach", async () => {
  const app = openApp();
  await app.open(lesson);
  app.goOffline();
  app.close();
  expect(await app.open("/")).toBe("");
 });

 it("does not try a page again at every start when it fails to open", async () => {
  const app = openApp();
  await app.open(lesson);
  app.close();
  expect(await app.open("/")).toBe(`/vi${lesson}`);
  app.close();
  expect(await app.open("/")).toBe(lesson);
  app.close();
  expect(await app.open("/")).toBe("");
 });

 it("follows a lesson that was remembered in the query to its page", async () => {
  const app = openApp();
  app.localStorage.setItem(
   "hanzihome:study-screen:v1:learner",
   "/hsk/han-thuong-mai?lesson=3&tab=text",
  );
  expect(await app.open("/")).toBe(lesson);
 });

 it("does not open the study page of a learner who signed out", async () => {
  const app = openApp();
  await app.open(lesson);
  await app.open("/login", "");
  app.close();
  expect(await app.open("/", "another learner")).toBe("");
 });

 it("keeps the passage being read until the learner signs out", async () => {
  const app = openApp();
  app.localStorage.setItem(readingPlaceKey, "passage");
  await app.open(lesson);
  expect(app.localStorage.getItem(readingPlaceKey)).toBe("passage");
  await app.open("/login", "");
  expect(app.localStorage.getItem(readingPlaceKey)).toBeNull();
 });

 it("leaves the home page alone in a browser tab", async () => {
  const app = openApp({ standalone: false });
  await app.open(lesson);
  app.close();
  expect(await app.open("/")).toBe("");
 });
});

describe("keeping the open study page for offline use", () => {
 const postMessage = vi.fn();
 const loadedFile = `${origin}/_next/static/chunks/main.js`;

 function visit(path: string, userId = "learner") {
  const url = new URL(path, origin);
  Object.assign(harness, { pathname: url.pathname, search: url.search.slice(1), userId });
  harness.effects.length = 0;
  vi.stubGlobal("window", {
   location: { origin, pathname: `/vi${url.pathname}` },
   matchMedia: () => ({ matches: false }),
  });
  vi.stubGlobal("navigator", {
   serviceWorker: { ready: Promise.resolve({ active: { postMessage } }) },
  });
  vi.stubGlobal("performance", {
   getEntriesByType: (type: string) => (type === "resource" ? [{ name: loadedFile }] : []),
   setResourceTimingBufferSize: vi.fn(),
  });
  renderToStaticMarkup(createElement(StudyResumeAgent));
  return harness.effects.map((effect) => effect());
 }

 beforeEach(() => {
  vi.useFakeTimers();
  postMessage.mockClear();
 });

 afterEach(() => vi.useRealTimers());

 it("saves a lesson and the pages that lead to it after the learner stayed on it", async () => {
  visit("/hsk/han-thuong-mai/3?tab=text&utm=private");
  await vi.advanceTimersByTimeAsync(4_900);
  expect(postMessage).not.toHaveBeenCalled();
  await vi.advanceTimersByTimeAsync(200);

  expect(postMessage).toHaveBeenCalledExactlyOnceWith({
   type: "save-pages",
   build: "deployment-1",
   pages: [`${origin}/vi/hsk/han-thuong-mai/3?tab=text`, `${origin}/vi`, `${origin}/vi/hanzihome`],
   files: [loadedFile],
  });
 });

 it("saves the home page once when it is the open page", async () => {
  visit("/");
  await vi.advanceTimersByTimeAsync(5_100);
  expect(postMessage).toHaveBeenCalledExactlyOnceWith(
   expect.objectContaining({ pages: [`${origin}/vi`, `${origin}/vi/hanzihome`] }),
  );
 });

 it.each([
  { name: "a page with learner data", path: "/inspector?q=learned", userId: "learner" },
  { name: "account settings", path: "/settings", userId: "learner" },
  { name: "a signed-out visit", path: "/hsk/han-thuong-mai/3", userId: "" },
 ])("does not save $name", async ({ path, userId }) => {
  visit(path, userId);
  await vi.advanceTimersByTimeAsync(10_000);
  expect(postMessage).not.toHaveBeenCalled();
 });

 it("does not save a page that the learner left right away", async () => {
  const cleanups = visit("/hsk/han-thuong-mai/3");
  await vi.advanceTimersByTimeAsync(1_000);
  for (const cleanup of cleanups) cleanup?.();
  await vi.advanceTimersByTimeAsync(10_000);
  expect(postMessage).not.toHaveBeenCalled();
 });
});
