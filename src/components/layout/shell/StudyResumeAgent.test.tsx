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

import { StudyResumeAgent } from "./StudyResumeAgent";

const origin = "https://hanzihome.example";

afterEach(() => vi.unstubAllGlobals());

describe("returning to the study page when the installed app starts", () => {
 const lesson = "/hsk/han-thuong-mai?lesson=3&tab=text";
 const savedLesson = `${origin}/vi/hsk/han-thuong-mai?lesson=3`;

 function createStorage() {
  const stored = new Map<string, string>();
  return {
   getItem: (key: string) => stored.get(key) ?? null,
   setItem: (key: string, value: string) => void stored.set(key, value),
   removeItem: (key: string) => void stored.delete(key),
  };
 }

 /** The app on one device. Every opened page is a new document, as all of them are offline. */
 function installApp({ savedPages = new Array<string>() } = {}) {
  const localStorage = createStorage();
  const device = { reachesServer: true, sessionStorage: createStorage() };
  return {
   goOffline: () => void (device.reachesServer = false),
   close: () => void (device.sessionStorage = createStorage()),
   /** The address that the app moves on to by itself, or "" when it stays on the page. */
   async open(path: string) {
    const url = new URL(path, origin);
    Object.assign(harness, {
     pathname: url.pathname,
     search: url.search.slice(1),
     userId: "learner",
    });
    harness.effects.length = 0;
    harness.replace.mockClear();
    vi.stubGlobal("window", {
     location: { origin, pathname: `/vi${url.pathname}`, hash: "" },
     matchMedia: () => ({ matches: true }),
     localStorage,
     sessionStorage: device.sessionStorage,
    });
    // Also true on a connection that reaches nothing, so it must not decide anything.
    vi.stubGlobal("navigator", { onLine: true });
    vi.stubGlobal("fetch", async () => {
     if (!device.reachesServer) throw new TypeError("Failed to fetch");
     return new Response();
    });
    vi.stubGlobal("performance", { getEntriesByType: () => [], now: () => 0 });
    vi.stubGlobal("caches", {
     match: async (address: string) =>
      savedPages.includes(address) ? new Response("saved") : undefined,
    });
    renderToStaticMarkup(createElement(StudyResumeAgent));
    const cleanups = harness.effects.map((effect) => effect());
    await new Promise((resolve) => setImmediate(resolve));
    for (const cleanup of cleanups) cleanup?.();
    return harness.replace.mock.lastCall?.[0] ?? "";
   },
  };
 }

 it("returns once per start, so that the home page can be opened afterwards", async () => {
  const app = installApp({ savedPages: [savedLesson] });
  expect(await app.open("/")).toBe("");
  expect(await app.open(lesson)).toBe("");
  app.close();
  expect(await app.open("/")).toBe(lesson);
  expect(await app.open(lesson)).toBe("");

  app.goOffline();
  app.close();
  expect(await app.open("/")).toBe(lesson);
  expect(await app.open(lesson)).toBe("");
  expect(await app.open("/")).toBe("");
  // The learner left the lesson, so the next start stays at home as well.
  app.close();
  expect(await app.open("/")).toBe("");
 });

 it("tries a page that does not open only once", async () => {
  const app = installApp();
  await app.open(lesson);
  app.close();
  expect(await app.open("/")).toBe(lesson);
  app.close();
  expect(await app.open("/")).toBe("");
 });

 it("stays at home when the page is not saved and the server is out of reach", async () => {
  const app = installApp();
  await app.open(lesson);
  app.goOffline();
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

 it("saves a lesson and the home page after the learner stayed on it", async () => {
  visit("/hsk/han-thuong-mai?lesson=3&tab=text&utm=private");
  await vi.advanceTimersByTimeAsync(4_900);
  expect(postMessage).not.toHaveBeenCalled();
  await vi.advanceTimersByTimeAsync(200);

  expect(postMessage).toHaveBeenCalledExactlyOnceWith({
   type: "save-pages",
   build: "deployment-1",
   pages: [`${origin}/vi/hsk/han-thuong-mai?lesson=3&tab=text`, `${origin}/vi`],
   files: [loadedFile],
  });
 });

 it("saves the home page once when it is the open page", async () => {
  visit("/");
  await vi.advanceTimersByTimeAsync(5_100);
  expect(postMessage).toHaveBeenCalledExactlyOnceWith(
   expect.objectContaining({ pages: [`${origin}/vi`] }),
  );
 });

 it.each([
  { name: "a page with learner data", path: "/inspector?q=learned", userId: "learner" },
  { name: "account settings", path: "/settings", userId: "learner" },
  { name: "a signed-out visit", path: "/hsk/han-thuong-mai?lesson=3", userId: "" },
 ])("does not save $name", async ({ path, userId }) => {
  visit(path, userId);
  await vi.advanceTimersByTimeAsync(10_000);
  expect(postMessage).not.toHaveBeenCalled();
 });

 it("does not save a page that the learner left right away", async () => {
  const cleanups = visit("/hsk/han-thuong-mai?lesson=3");
  await vi.advanceTimersByTimeAsync(1_000);
  for (const cleanup of cleanups) cleanup?.();
  await vi.advanceTimersByTimeAsync(10_000);
  expect(postMessage).not.toHaveBeenCalled();
 });
});
