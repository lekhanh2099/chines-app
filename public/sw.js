// Lets the app open without a network: it keeps the study pages the learner opened, the files those
// pages load and the lesson audio that was played. Online, the server always answers for a page.
// Every cache name starts with "hanzihome-static-", the prefix a retiring worker deletes, so going
// back to that worker removes everything stored here.
const PAGES = "hanzihome-static-pages";
const FILES = "hanzihome-static-files";
const AUDIO = "hanzihome-static-audio";

const MAX_PAGES = 40;
const MAX_FILES = 800;
// More than there are recordings (65 files, 110 MB), so that a playlist that starts over downloads
// nothing again.
const MAX_AUDIO = 80;
// Longer than a cold start of the server, so a slow first answer still shows the current deployment.
const PAGE_WAIT_MS = 3_000;
// Where the server sends the bare address "/".
const HOME = "/vi";

// What a saved page remembers: the deployment it came from and the files it needs.
const BUILD_HEADER = "x-saved-build";
const FILES_HEADER = "x-saved-files";

const isRetiredCache = (name) =>
 name === "hanzihome-offline-owner" ||
 name === "hanzihome-textbook-lessons" ||
 (name.startsWith("hanzihome-static-") && ![PAGES, FILES, AUDIO].includes(name));

/** Files whose address changes with their content. */
const isVersioned = (url) =>
 url.pathname.startsWith("/_next/static/") ||
 (url.pathname.startsWith("/api/hanzihome/") && url.searchParams.has("v"));

const isPicture = (url) =>
 url.pathname === "/_next/image" || /\.(?:png|svg|webp)$/u.test(url.pathname);

const read = async (cacheName, request) => (await caches.open(cacheName)).match(request);

self.addEventListener("install", (event) => {
 // Where the browser can, it reads build files from the cache itself instead of asking this worker
 // for each of the 70 that a lesson loads.
 event.addRoutes?.({
  condition: { urlPattern: "/_next/static/*" },
  source: { cacheName: FILES },
 });
 event.waitUntil(self.skipWaiting());
});

self.addEventListener("activate", (event) => {
 event.waitUntil(
  (async () => {
   await self.registration.navigationPreload?.enable();
   const names = await caches.keys();
   await Promise.all(names.filter(isRetiredCache).map((name) => caches.delete(name)));
   await self.clients.claim();
  })(),
 );
});

self.addEventListener("fetch", (event) => {
 const { request } = event;
 const url = new URL(request.url);
 if (request.method !== "GET" || url.origin !== self.location.origin) return;

 if (request.mode === "navigate") event.respondWith(openPage(event, url));
 else if (isVersioned(url)) event.respondWith(readFile(request));
 else if (isPicture(url)) event.respondWith(showPicture(request));
 else if (url.pathname.startsWith("/audio/")) event.respondWith(playAudio(event));
});

self.addEventListener("message", (event) => {
 if (event.data?.type === "save-pages") event.waitUntil(savePages(event.data));
});

/** The saved copy only stands in when the server cannot be reached or stays silent. */
async function openPage(event, url) {
 const online = (async () => (await event.preloadResponse) ?? fetch(event.request))();
 const saved = read(PAGES, pageAddress(url)).catch(() => undefined);
 const late = new Promise((resolve) => setTimeout(resolve, PAGE_WAIT_MS)).then(() => saved);
 // Only a signed-out learner is shown the sign-in page.
 const forgetPages = (response) =>
  response.ok && url.pathname.endsWith("/login") ? caches.delete(PAGES) : false;
 event.waitUntil(online.then(forgetPages, () => false));

 try {
  return (await Promise.race([online, late])) ?? (await online);
 } catch (error) {
  const page = await saved;
  if (page) return page;
  if (url.pathname === "/") return Response.redirect(new URL(HOME, url));
  throw error;
 }
}

async function readFile(request) {
 return (await read(FILES, request)) ?? fetch(request);
}

async function showPicture(request) {
 try {
  return await fetch(request);
 } catch (error) {
  const picture = await read(FILES, request);
  if (picture) return picture;
  throw error;
 }
}

/** The open tab or grammar point only selects a part of a page that already holds all of them. */
function pageAddress(url) {
 const address = new URL(url);
 address.searchParams.delete("tab");
 address.searchParams.delete("point");
 address.hash = "";
 return address.href;
}

/** Fetches each page once per deployment, and the files it names or the open page has loaded. */
async function savePages({ build, pages, files }) {
 const opened = files
  .map((file) => new URL(file))
  .filter((url) => url.origin === self.location.origin && (isVersioned(url) || isPicture(url)))
  .map((url) => url.href);
 await saveFiles(opened);

 const kept = await caches.open(PAGES);
 const addresses = pages.map(pageAddress);
 for (const address of addresses) {
  const saved = await kept.match(address);
  if (build && saved?.headers.get(BUILD_HEADER) === build) continue;

  const response = await fetch(address, { cache: "no-store" });
  const isPage = response.headers.get("content-type")?.startsWith("text/html");
  if (!response.ok || response.redirected || !isPage) continue;

  const html = await response.text();
  const named = html.match(/static\/(?:chunks|css|media)\/[^"\\\s]+?\.(?:css|js|woff2)/gu) ?? [];
  const needed = new Set([
   ...opened,
   ...named.map((name) => new URL(`/_next/${name}`, address).href),
  ]);
  await saveFiles([...needed]);

  const headers = new Headers(response.headers);
  headers.set(BUILD_HEADER, build);
  headers.set(FILES_HEADER, [...needed].join(" "));
  // Tells the page that it did not come from the server (src/components/layout/shell/study-start.ts).
  const page = html.replace("<html", "<html data-saved-page");
  await kept.put(address, new Response(page, { headers }));
 }
 await dropOldest(PAGES, MAX_PAGES, addresses);
 await dropUnusedFiles();
}

async function saveFiles(addresses) {
 const cache = await caches.open(FILES);
 const known = new Set((await cache.keys()).map(({ url }) => url));
 await Promise.all(
  addresses
   .filter((address) => !known.has(address))
   .map(async (address) => {
    const response = await fetch(address);
    const isCurrent =
     isPicture(new URL(address)) || response.headers.get("cache-control")?.includes("immutable");
    if (response.ok && isCurrent) await cache.put(address, response);
   }),
 );
}

/** `inUse` stays although it may have been saved first, as the home page usually is. */
async function dropOldest(cacheName, limit, inUse = []) {
 const cache = await caches.open(cacheName);
 const entries = await cache.keys();
 const excess = entries
  .filter(({ url }) => !inUse.includes(url))
  .slice(0, Math.max(0, entries.length - limit));
 await Promise.all(excess.map((entry) => cache.delete(entry)));
}

/** Files of earlier deployments go first, but never one that a saved page still needs. */
async function dropUnusedFiles() {
 const cache = await caches.open(FILES);
 const files = await cache.keys();
 if (files.length <= MAX_FILES) return;

 const pages = await (await caches.open(PAGES)).matchAll();
 const needed = new Set(pages.flatMap((page) => page.headers.get(FILES_HEADER).split(" ")));
 const unused = files.filter(({ url }) => !needed.has(url));
 await Promise.all(unused.slice(0, files.length - MAX_FILES).map((file) => cache.delete(file)));
}

async function playAudio(event) {
 const { request } = event;
 try {
  const response = await fetch(request);
  if (response.ok) event.waitUntil(saveAudio(request.url, response.headers.get("etag")));
  return response;
 } catch (error) {
  const saved = await read(AUDIO, request.url);
  if (!saved) throw error;
  return partOf(saved, request.headers.get("range"));
 }
}

const savingAudio = new Set();

/** Keeps one full copy of a file that was played, and replaces it when the file changes. */
async function saveAudio(address, revision) {
 const { saveData, type } = self.navigator.connection ?? {};
 if (saveData || type === "cellular" || savingAudio.has(address)) return;

 savingAudio.add(address);
 try {
  const saved = await read(AUDIO, address);
  if (saved?.headers.get("etag") === revision) return;
  const response = await fetch(address, { priority: "low" });
  if (response.status !== 200) return;
  await (await caches.open(AUDIO)).put(address, response);
  await dropOldest(AUDIO, MAX_AUDIO);
 } finally {
  savingAudio.delete(address);
 }
}

/** Media elements ask for byte ranges and only accept the matching part. */
async function partOf(saved, range) {
 const bounds = /^bytes=(\d*)-(\d*)$/u.exec(range ?? "");
 if (!bounds) return saved;

 const audio = await saved.blob();
 const [, first, last] = bounds;
 const start = first ? Number(first) : Math.max(0, audio.size - Number(last));
 const end = first && last ? Math.min(Number(last), audio.size - 1) : audio.size - 1;
 if (start > end) {
  const headers = { "Content-Range": `bytes */${audio.size}` };
  return new Response(null, { status: 416, headers });
 }
 return new Response(audio.slice(start, end + 1), {
  status: 206,
  headers: {
   "Accept-Ranges": "bytes",
   "Content-Length": String(end - start + 1),
   "Content-Range": `bytes ${start}-${end}/${audio.size}`,
   "Content-Type": saved.headers.get("content-type"),
  },
 });
}
