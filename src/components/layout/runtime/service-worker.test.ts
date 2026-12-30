import { readdirSync, readFileSync } from "node:fs";
import { runInNewContext } from "node:vm";
import { afterEach, describe, expect, it, vi } from "vitest";

const script = readFileSync(new URL("../../../../public/sw.js", import.meta.url), "utf8");
const origin = "https://study.example";
const lesson = "/vi/hsk/han-thuong-mai/3";
const [pagesCache, filesCache, audioCache] = [
 "hanzihome-static-pages",
 "hanzihome-static-files",
 "hanzihome-static-audio",
];

const addressOf = (input: RequestInfo) => (typeof input === "string" ? input : input.url);
const fullAddress = (path: string) => new URL(path, origin).href;

/** Cache Storage as the worker uses it: entries by address, oldest first. */
class DeviceCache {
 readonly entries = new Map<string, Response>();
 async match(request: RequestInfo) {
  return this.entries.get(addressOf(request))?.clone();
 }
 async matchAll() {
  return [...this.entries.values()].map((response) => response.clone());
 }
 async keys() {
  return [...this.entries.keys()].map((url) => ({ url }));
 }
 async put(request: RequestInfo, response: Response) {
  this.entries.delete(addressOf(request));
  this.entries.set(addressOf(request), response);
 }
 async delete(request: RequestInfo) {
  return this.entries.delete(addressOf(request));
 }
}

const page = (body: string) =>
 new Response(body, { headers: { "content-type": "text/html; charset=utf-8" } });
const versionedFile = (body: string) =>
 new Response(body, { headers: { "cache-control": "public, max-age=31536000, immutable" } });

/** A server that knows the given paths and answers 404 for the rest, until it is switched off. */
class Server {
 online = true;
 readonly requests = new Array<string>();
 constructor(readonly answers: Record<string, () => Response>) {}
 async fetch(input: RequestInfo) {
  const path = addressOf(input).slice(origin.length);
  this.requests.push(path);
  if (!this.online) throw new TypeError("Failed to fetch");
  return this.answers[path]?.() ?? new Response("Not found", { status: 404 });
 }
}

function startWorker(server: Server, connection = {}) {
 const stores = new Map<string, DeviceCache>();
 const store = (name: string) => {
  const cache = stores.get(name) ?? new DeviceCache();
  stores.set(name, cache);
  return cache;
 };
 const listeners = new Map<string, (event: object) => void>();
 const claim = vi.fn(async () => {});
 const enablePreload = vi.fn(async () => {});
 runInNewContext(script, {
  self: {
   location: { origin },
   navigator: { connection },
   clients: { claim },
   registration: { navigationPreload: { enable: enablePreload } },
   skipWaiting: async () => {},
   addEventListener: (name: string, listener: (event: object) => void) =>
    listeners.set(name, listener),
  },
  caches: {
   open: async (name: string) => store(name),
   keys: async () => [...stores.keys()],
   delete: async (name: string) => stores.delete(name),
  },
  fetch: (input: RequestInfo) => server.fetch(input),
  setTimeout: (run: () => void, delay: number) => setTimeout(run, delay),
  Headers,
  Response,
  URL,
 });

 /** Sends one event. `finished` waits for everything the worker keeps doing after its answer. */
 function send(name: string, event: object) {
  const work = new Array<Promise<void>>();
  const answers = new Array<Promise<Response>>();
  listeners.get(name)?.({
   ...event,
   waitUntil: (promise: Promise<void>) => work.push(promise),
   respondWith: (promise: Promise<Response>) => answers.push(promise),
  });
  const finished = async () => {
   for (let index = 0; index < work.length; index += 1) await work[index];
  };
  return { answers, finished };
 }

 const request = (path: string, { method = "GET", mode = "cors", range = "" } = {}) => ({
  request: {
   method,
   mode,
   url: fullAddress(path),
   headers: new Headers(range ? { range } : {}),
  },
 });

 return {
  claim,
  enablePreload,
  stores,
  send,
  request,
  saved: (name: string) => [...store(name).entries.keys()].map((url) => url.slice(origin.length)),
  store,
  async activate() {
   await send("activate", {}).finished();
  },
  async savePages({ build = "one", pages = [lesson], files = new Array<string>() } = {}) {
   const data = {
    type: "save-pages",
    build,
    pages: pages.map(fullAddress),
    files: files.map(fullAddress),
   };
   await send("message", { data }).finished();
  },
  async load(path: string, options: { method?: string; range?: string } = {}) {
   const { answers, finished } = send("fetch", request(path, options));
   const response = await answers[0];
   await finished();
   return response;
  },
  async open(path: string, ...preloaded: Response[]) {
   const { answers, finished } = send("fetch", {
    ...request(path, { mode: "navigate" }),
    preloadResponse: Promise.resolve(preloaded[0]),
   });
   const response = await answers[0];
   await finished();
   return response;
  },
 };
}

afterEach(() => vi.useRealTimers());

describe("installing the worker", () => {
 it("removes only the caches of earlier workers and answers open pages", async () => {
  const worker = startWorker(new Server({}));
  for (const name of [
   "hanzihome-static-v13",
   "hanzihome-offline-owner",
   "hanzihome-textbook-lessons",
   "hanzihome-note-pdfs-v1",
   "voice-pack-1",
   pagesCache,
   filesCache,
   audioCache,
  ]) {
   worker.store(name);
  }

  await worker.activate();

  expect([...worker.stores.keys()]).toEqual([
   "hanzihome-note-pdfs-v1",
   "voice-pack-1",
   pagesCache,
   filesCache,
   audioCache,
  ]);
  expect(worker.enablePreload).toHaveBeenCalledOnce();
  expect(worker.claim).toHaveBeenCalledOnce();
 });

 it("lets browsers with routing rules read build files without waking the worker", async () => {
  const addRoutes = vi.fn(async () => {});
  const worker = startWorker(new Server({}));

  await worker.send("install", { addRoutes }).finished();
  await worker.send("install", {}).finished();

  expect(addRoutes).toHaveBeenCalledExactlyOnceWith({
   condition: { urlPattern: "/_next/static/*" },
   source: { cacheName: filesCache },
  });
 });

 it("leaves learner data, uploads and other origins to the browser", () => {
  const worker = startWorker(new Server({}));
  for (const event of [
   worker.request("/api/learning-state"),
   worker.request("/api/hanzihome/practice/attempts?surface=exercise"),
   worker.request("/vi/hsk/han-thuong-mai/3?_rsc=abc"),
   worker.request("/audio/lesson.mp3", { method: "POST" }),
   worker.request("https://storage.example/_next/static/a.js"),
  ]) {
   expect(worker.send("fetch", event).answers).toEqual([]);
  }
 });
});

describe("opening a page", () => {
 const server = () => new Server({ [lesson]: () => page("current") });

 it("shows what the server sends while it answers, even when a copy is saved", async () => {
  const site = server();
  const worker = startWorker(site);
  await worker.savePages();
  site.answers[lesson] = () => page("next deployment");

  expect(await (await worker.open(lesson))?.text()).toBe("next deployment");
 });

 it("uses the request that the browser already started", async () => {
  const site = server();
  const worker = startWorker(site);

  const response = await worker.open(lesson, page("preloaded"));

  expect(await response?.text()).toBe("preloaded");
  expect(site.requests).toEqual([]);
 });

 it("opens the saved lesson on any tab when the server cannot be reached", async () => {
  const site = server();
  const worker = startWorker(site);
  await worker.savePages({ pages: [`${lesson}?tab=vocab`] });
  site.online = false;

  expect(await (await worker.open(lesson))?.text()).toBe("current");
  expect(await (await worker.open(`${lesson}?tab=text#line-4`))?.text()).toBe("current");
  await expect(worker.open("/vi/hsk/han-thuong-mai/4")).rejects.toThrow("Failed to fetch");
 });

 it("leads the bare address to the home page when the server cannot be reached", async () => {
  const site = server();
  const worker = startWorker(site);
  site.online = false;

  expect((await worker.open("/"))?.headers.get("location")).toBe(fullAddress("/vi"));
 });

 it.each([
  { copy: "a saved lesson", saved: true, shown: "current" },
  { copy: "nothing saved", saved: false, shown: "late" },
 ])("waits three seconds for a silent server with $copy", async ({ saved, shown }) => {
  const worker = startWorker(server());
  if (saved) await worker.savePages();
  vi.useFakeTimers();
  const late = new Promise<Response>((resolve) => setTimeout(() => resolve(page("late")), 9_000));
  const { answers } = worker.send("fetch", {
   ...worker.request(lesson, { mode: "navigate" }),
   preloadResponse: late,
  });
  const answered = vi.fn();
  void answers[0]?.then(answered);

  await vi.advanceTimersByTimeAsync(2_900);
  expect(answered).not.toHaveBeenCalled();
  await vi.advanceTimersByTimeAsync(200);
  expect(answered).toHaveBeenCalledTimes(saved ? 1 : 0);
  await vi.advanceTimersByTimeAsync(6_000);
  expect(await (await answers[0])?.text()).toBe(shown);
 });

 it("forgets saved pages once the sign-in page is shown", async () => {
  const site = server();
  site.answers["/vi/login"] = () => Response.redirect(fullAddress("/vi"));
  const worker = startWorker(site);
  await worker.savePages();

  await worker.open("/vi/login");
  expect(worker.saved(pagesCache)).toEqual([lesson]);

  site.answers["/vi/login"] = () => page("sign in");
  await worker.open("/vi/login");
  expect(worker.saved(pagesCache)).toEqual([]);
 });
});

describe("saving pages", () => {
 const files = {
  "/_next/static/chunks/main-1.js": () => versionedFile("main"),
  "/_next/static/css/app-1.css": () => versionedFile("css"),
  "/_next/static/chunks/app/%5Blocale%5D/(app)/page-1.js": () => versionedFile("page"),
  "/_next/static/media/kaiti.1.woff2": () => versionedFile("font"),
  "/_next/image?url=%2Flamp.png&w=640&q=75": () => new Response("picture"),
 };
 const markup = `<link rel="stylesheet" href="/_next/static/css/app-1.css"/>
  <script src="/_next/static/chunks/main-1.js" async=""></script>
  <script>self.__next_f.push([1,"d:\\"static/chunks/app/%5Blocale%5D/(app)/page-1.js\\"\\n"])</script>`;

 it("keeps the page with the files it names and the ones it has loaded", async () => {
  const site = new Server({ ...files, [lesson]: () => page(markup) });
  const worker = startWorker(site);

  await worker.savePages({
   files: [
    "/_next/static/media/kaiti.1.woff2",
    "/_next/image?url=%2Flamp.png&w=640&q=75",
    "/api/learning-state",
    "https://storage.example/clip.svg",
   ],
  });

  expect(worker.saved(pagesCache)).toEqual([lesson]);
  expect(worker.saved(filesCache).toSorted()).toEqual(Object.keys(files).toSorted());
  site.online = false;
  for (const path of Object.keys(files)) expect((await worker.load(path))?.ok).toBe(true);
 });

 it("marks the saved copy, which says nothing about the connection", async () => {
  const site = new Server({ [lesson]: () => page('<html lang="vi">lesson</html>') });
  const worker = startWorker(site);
  await worker.savePages();
  expect(await (await worker.open(lesson))?.text()).toBe('<html lang="vi">lesson</html>');

  site.online = false;
  const saved = '<html data-saved-page lang="vi">lesson</html>';
  expect(await (await worker.open(lesson))?.text()).toBe(saved);
 });

 it("asks for a page once per deployment, but keeps files that were loaded since", async () => {
  const site = new Server({ ...files, [lesson]: () => page("lesson") });
  const worker = startWorker(site);
  await worker.savePages();
  await worker.savePages({
   pages: [`${lesson}?tab=text`],
   files: ["/_next/static/chunks/main-1.js"],
  });
  await worker.savePages({ build: "two" });

  expect(site.requests.filter((path) => path === lesson)).toHaveLength(2);
  expect(worker.saved(filesCache)).toEqual(["/_next/static/chunks/main-1.js"]);
 });

 it.each([
  { answer: "a redirect", respond: () => Response.redirect(fullAddress("/vi/login")) },
  { answer: "an error", respond: () => new Response("busy", { status: 503 }) },
  { answer: "something else", respond: () => Response.json({}) },
 ])("never keeps $answer as a page", async ({ respond }) => {
  const worker = startWorker(new Server({ [lesson]: respond }));
  await worker.savePages();
  expect(worker.saved(pagesCache)).toEqual([]);
 });

 it("keeps lesson content only from the deployment that it names", async () => {
  const current = "/api/hanzihome/textbooks/tm3/lessons/3?v=one";
  const other = "/api/hanzihome/textbooks/tm3/lessons/4?v=two";
  const worker = startWorker(
   new Server({
    [current]: () => versionedFile("{}"),
    [other]: () => new Response("{}", { headers: { "cache-control": "private, no-store" } }),
   }),
  );
  await worker.savePages({ pages: [], files: [current, other] });
  expect(worker.saved(filesCache)).toEqual([current]);
 });

 it("drops the oldest pages but the home page, and old files that no saved page needs", async () => {
  const home = "/vi";
  const pages = Array.from({ length: 41 }, (_, index) => `/vi/hsk/doc-hieu/${index}`);
  const old = Array.from({ length: 810 }, (_, index) => `/_next/static/chunks/old-${index}.js`);
  const site = new Server({
   "/_next/static/chunks/shared.js": () => versionedFile("shared"),
   ...Object.fromEntries(old.map((path) => [path, () => versionedFile(path)])),
   ...Object.fromEntries(
    [home, ...pages].map((path) => [path, () => page('src="/_next/static/chunks/shared.js"')]),
   ),
  });
  const worker = startWorker(site);
  for (const path of pages) await worker.savePages({ pages: [path, home] });
  await worker.savePages({ pages: [], files: old });

  expect(worker.saved(pagesCache)).toEqual([home, ...pages.slice(2)]);
  expect(worker.saved(filesCache)).toHaveLength(800);
  expect(worker.saved(filesCache)).toContain("/_next/static/chunks/shared.js");
  expect(worker.saved(filesCache)).not.toContain(old[0]);
  expect(worker.saved(filesCache)).toContain(old.at(-1));
 });
});

describe("playing lesson audio", () => {
 const clip = "/audio/nhip-cau/l01-text.mp3";
 const recording = (body: string, etag: string) => () =>
  new Response(body, { headers: { "content-type": "audio/mpeg", etag } });

 it("keeps one copy of a played file and replaces it when the file changes", async () => {
  const site = new Server({ [clip]: recording("0123456789", "a") });
  const worker = startWorker(site);
  await worker.load(clip, { range: "bytes=0-" });
  await worker.load(clip, { range: "bytes=5-" });
  expect(site.requests).toHaveLength(3);

  site.answers[clip] = recording("9876543210", "b");
  await worker.load(clip, { range: "bytes=0-" });
  site.online = false;
  expect(await (await worker.load(clip))?.text()).toBe("9876543210");
 });

 it("has room for every recording, so that a playlist that starts over downloads nothing again", async () => {
  const folder = new URL("../../../../public/audio/", import.meta.url);
  const clips = readdirSync(folder, { recursive: true, encoding: "utf8" })
   // Vocabulary voices are served from the Storage bucket; a local copy is git-ignored.
   .filter((file) => file.endsWith(".mp3") && !file.startsWith("voice-pack"))
   .map((file) => `/audio/${file}`);
  const site = new Server(
   Object.fromEntries(clips.map((path) => [path, recording("0123456789", "a")])),
  );
  const worker = startWorker(site);
  for (const path of clips) await worker.load(path);
  expect(clips).not.toEqual([]);
  expect(worker.saved(audioCache)).toEqual(clips);
 });

 it.each([{ saveData: true }, { type: "cellular" }])(
  "does not spend mobile data on a copy: %j",
  async (connection) => {
   const worker = startWorker(new Server({ [clip]: recording("0123456789", "a") }), connection);
   expect(await (await worker.load(clip))?.text()).toBe("0123456789");
   expect(worker.saved(audioCache)).toEqual([]);
  },
 );

 it.each([
  { range: "bytes=0-", status: 206, body: "0123456789", part: "bytes 0-9/10" },
  { range: "bytes=4-", status: 206, body: "456789", part: "bytes 4-9/10" },
  { range: "bytes=2-5", status: 206, body: "2345", part: "bytes 2-5/10" },
  { range: "bytes=7-99", status: 206, body: "789", part: "bytes 7-9/10" },
  { range: "bytes=-3", status: 206, body: "789", part: "bytes 7-9/10" },
  { range: "bytes=10-", status: 416, body: "", part: "bytes */10" },
  { range: "", status: 200, body: "0123456789", part: null },
 ])("answers $range from the copy without a network", async ({ range, status, body, part }) => {
  const site = new Server({ [clip]: recording("0123456789", "a") });
  const worker = startWorker(site);
  await worker.load(clip);
  site.online = false;

  const response = await worker.load(clip, { range });

  expect(response?.status).toBe(status);
  expect(response?.headers.get("content-range")).toBe(part);
  expect(await response?.text()).toBe(body);
 });

 it("reports a file that was never played as unavailable", async () => {
  const site = new Server({});
  site.online = false;
  await expect(startWorker(site).load(clip)).rejects.toThrow("Failed to fetch");
 });
});
