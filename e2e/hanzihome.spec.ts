import { expect, test, type Page, type Request } from "@playwright/test";
import { once } from "node:events";
import { readFile } from "node:fs/promises";
import { createServer } from "node:http";
import { createClient, type SupabaseClient } from "@supabase/supabase-js";

import type { Database } from "../src/types/supabase.generated";
import { pdfAnnotationPayloadSchema } from "../src/features/reading/pdf/pdf-annotations";
import {
 annotationPayloadSchema,
 annotationResponseSchema,
 type PdfAnnotationPayloadInput,
} from "../src/features/reading/pdf/pdf-annotation-api";
import { convertProseMirrorToLexical } from "../src/lib/editor/editor-document";
import {
 LessonTextAnnotationSchema,
 LessonAnnotationNoteResultSchema,
} from "../src/features/hanzihome/annotations/types";
import { HanziHomeSearchResponseSchema } from "../src/features/hanzihome/search/types";

const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL ?? "";
if (!supabaseUrl || !["127.0.0.1", "localhost", "[::1]"].includes(new URL(supabaseUrl).hostname)) {
 throw new Error("E2E requires a local Supabase target");
}
const publishableKey =
 process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY ??
 process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY ??
 "";
const serviceRoleKey =
 process.env.SUPABASE_SECRET_KEY ?? process.env.SUPABASE_SERVICE_ROLE_KEY ?? "";
const fixturePassword = process.env.E2E_FIXTURE_PASSWORD ?? "HanziHome-E2E!2026";
const accountA = {
 email: process.env.E2E_USER_A_EMAIL ?? "hanzihome-e2e-a@example.test",
 password: fixturePassword,
};
const accountB = {
 email: process.env.E2E_USER_B_EMAIL ?? "hanzihome-e2e-b@example.test",
 password: fixturePassword,
};
const baseURL = process.env.E2E_BASE_URL ?? "http://127.0.0.1:3001";
function createAdminClient(): SupabaseClient<Database> {
 if (!supabaseUrl || !serviceRoleKey) {
  throw new Error("E2E requires NEXT_PUBLIC_SUPABASE_URL and SUPABASE_SECRET_KEY");
 }
 return createClient<Database>(supabaseUrl, serviceRoleKey, {
  auth: { autoRefreshToken: false, persistSession: false },
 });
}

async function login(page: Page, account: typeof accountA) {
 if (page.url() !== new URL("/vi/login", baseURL).href) await page.goto("/vi/login");
 await page.waitForLoadState("load");
 await page.getByLabel("Email").fill(account.email);
 await page.getByRole("textbox", { name: "Mật khẩu" }).fill(account.password);
 await page.getByRole("button", { name: "Đăng nhập", exact: true }).click();
 await expect(page).toHaveURL(/\/vi\/?$/, { timeout: 15_000 });
}

async function openProfile(page: Page, email: string) {
 await page.getByRole("button", { name: "Mở hồ sơ" }).click();
 await expect(page.getByText(email, { exact: true })).toBeVisible();
}

async function logout(page: Page) {
 await page.getByRole("menuitem", { name: "Đăng xuất", exact: true }).click();
 await expect(page).toHaveURL(/\/vi\/login/, { timeout: 15_000 });
}

async function openFirstCoreReading(page: Page) {
 await page.goto("/vi/humanities");
 const firstReading = page
  .locator('main a[href*="hanzihome-studio-humanities%3Apoetry-01"]')
  .first();
 await expect(firstReading).toBeVisible();
 await firstReading.click();
 await expect(page.getByRole("button", { name: "Đánh dấu đã học xong" })).toBeVisible();
}

async function accountAId(admin: SupabaseClient<Database>) {
 const { data, error } = await admin.auth.admin.listUsers({ page: 1, perPage: 1_000 });
 if (error) throw error;
 const user = data.users.find((candidate) => candidate.email === accountA.email);
 if (!user) throw new Error(`Fixture user ${accountA.email} is missing`);
 return user.id;
}

async function resetReaderProgress() {
 const admin = createAdminClient();
 const { error } = await admin
  .from("hanzihome_reader_progress")
  .delete()
  .eq("user_id", await accountAId(admin));
 if (error) throw error;
}

test("keeps account A state isolated after logout and account B login", async ({ page }) => {
 await login(page, accountA);
 await openProfile(page, accountA.email);
 await logout(page);
 await login(page, accountB);
 await openProfile(page, accountB.email);
});

test("keeps the learner while an expired session cannot be renewed", async ({ page }) => {
 await login(page, accountA);
 await page.clock.setFixedTime(Date.now() + 2 * 60 * 60 * 1_000);
 await page.route("**/auth/v1/token?*", (route) => route.abort());
 await page.goto("/vi/hsk/han-thuong-mai/1");
 await page.getByRole("button", { name: "Mở hồ sơ" }).click();
 await expect(page.getByText(accountA.email, { exact: true })).toBeVisible({ timeout: 15_000 });
});

test("opens the current shell for a stored Classic preference and applies palettes", async ({
 page,
}) => {
 await page.addInitScript(() => localStorage.setItem("chines-app-ui-style", "classic"));
 await login(page, accountA);
 await expect(page).toHaveTitle("Trang học");
 const root = page.locator("html");
 await openProfile(page, accountA.email);
 await page.getByRole("menuitem", { name: "Giao diện", exact: true }).click();
 await expect(page.getByRole("switch", { name: "Trải nghiệm UI mới", exact: true })).toHaveCount(0);
 const favicon = page.locator("#app-theme-favicon");
 await expect(favicon).toHaveAttribute("href", /^data:image\/svg\+xml,/);
 const initialIcon = await favicon.getAttribute("href");
 await page.getByRole("menuitemradio", { name: "Ngọc bích", exact: true }).click();
 await expect(root).toHaveAttribute("data-palette", "jade");
 await expect.poll(() => favicon.getAttribute("href")).not.toBe(initialIcon);
 const navigation = page.getByRole("navigation", { name: "Điều hướng chính", exact: true });
 await expect(navigation.getByRole("link", { name: "Trang chủ", exact: true })).toBeVisible();
 await expect(page.locator("[data-sidebar-toggle]")).toBeVisible();

 await page.goto("/vi/settings?section=app");
 await page.reload();
 await expect(root).toHaveAttribute("data-palette", "jade");
 await expect(page.getByRole("switch", { name: "Trải nghiệm UI mới", exact: true })).toHaveCount(0);
});

test("searches static textbooks through the authenticated global search", async ({ page }) => {
 const guest = await page.request.get("/api/hanzihome/search?q=%E5%9B%A2%E8%81%9A");
 expect(guest.status()).toBe(401);
 await login(page, accountA);
 const response = await page.request.get("/api/hanzihome/search?q=%E5%9B%A2%E8%81%9A");
 expect(response.status()).toBe(200);
 expect(response.headers()["cache-control"]).toContain("no-store");
 const search = HanziHomeSearchResponseSchema.parse(await response.json());
 expect(search.results.some((result) => result.item.id.startsWith("textbook-"))).toBe(true);
 expect(search.counts.all).toBeGreaterThanOrEqual(search.results.length);
});

/** Keeps back every request that `isHeld` picks until the returned function is called. */
async function holdRequests(page: Page, isHeld: (request: Request) => boolean) {
 const { promise: released, resolve: release } = Promise.withResolvers<void>();
 await page.route("**/*", async (route) => {
  if (isHeld(route.request())) await released;
  await route.fallback();
 });
 return release;
}

test("shows the loading text at once until the next page has arrived", async ({ page }) => {
 await login(page, accountA);
 // What the visible link fetches ahead: only where the page belongs, because it needs a request.
 // A fetch that breaks off is not repeated, so the page is then loaded again.
 await expect(() =>
  Promise.all([
   page.waitForEvent("requestfinished", {
    predicate: (request) => request.url().includes("/vi/settings?_rsc="),
    timeout: 5_000,
   }),
   page.goto("/vi/more"),
  ]),
 ).toPass();
 const sendPages = await holdRequests(
  page,
  (request) => request.url().includes("_rsc=") && !request.headers()["next-router-prefetch"],
 );
 const main = page.getByRole("main");
 await main.getByRole("link", { name: "Cài đặt" }).first().click();
 await expect(main.getByText("Đang tải bài học", { exact: true })).toBeVisible();
 await expect(page.getByRole("navigation").filter({ visible: true }).first()).toBeVisible();

 sendPages();
 await expect(page).toHaveURL(/\/vi\/settings/);
 await expect(main.getByText("Đang tải bài học", { exact: true })).toHaveCount(0);
});

test("opens the lesson text again at the passage the learner was reading", async ({ page }) => {
 await login(page, accountA);
 await page.goto("/vi/hsk/doc-hieu/1?tab=text");
 const passages = page.getByRole("tabpanel").locator("[data-reader-segment]");
 const reading = passages.and(page.locator('[data-active="true"]'));
 await passages.nth(20).evaluate((passage) => passage.scrollIntoView({ block: "start" }));
 await expect(passages.first()).toHaveAttribute("data-active", "false");
 const passage = await reading.getAttribute("data-reader-segment");

 await page.getByRole("tab", { name: "Từ vựng", exact: true }).click();
 await expect(reading).toHaveCount(0);
 await page.getByRole("tab", { name: "Bài khóa", exact: true }).click();
 await expect(reading).toHaveAttribute("data-reader-segment", passage ?? "");
 const distanceFromMiddle = () =>
  reading.evaluate((element) => {
   let box = element.parentElement;
   while (box && box.scrollHeight <= box.clientHeight) box = box.parentElement;
   const middle = (item: Element) => {
    const { top, bottom } = item.getBoundingClientRect();
    return (top + bottom) / 2;
   };
   return box ? Math.abs(middle(element) - middle(box)) : Number.POSITIVE_INFINITY;
  });
 await expect.poll(distanceFromMiddle).toBeLessThan(2);

 // Loaded with the page, the text stands there before the app runs, and the app leaves it there.
 const last = passages.last();
 await page.getByRole("tabpanel").locator("[data-reader]").focus();
 await expect(async () => {
  await page.keyboard.press("ArrowRight");
  await expect(last).toHaveAttribute("data-active", "true", { timeout: 100 });
 }).toPass({ intervals: [0] });
 const runApp = await holdRequests(page, (request) =>
  request.url().includes("/_next/static/chunks/"),
 );
 await page.reload({ waitUntil: "commit" });
 await expect(last).toBeInViewport();
 await expect(last).toBeVisible();
 await expect(last).toHaveAttribute("data-active", "false");
 runApp();
 await expect(last).toHaveAttribute("data-active", "true");
 await expect(last).toBeInViewport();
});

test("opens Studio and textbooks online: the recorded lesson follows one Hanzi through a seek", async ({
 page,
}) => {
 await login(page, accountA);
 await page.goto("/vi/hsk/nhip-cau-han-ngu/12?tab=text");
 const panel = page.getByRole("tabpanel");
 const audio = panel.locator('audio[src="/audio/nhip-cau/l12-text.mp3"]');
 const glyph = panel.locator('[data-reader-source] [aria-current="true"]');
 const play = panel.getByRole("button", { name: "Phát audio", exact: true });
 const pause = panel.getByRole("button", { name: "Tạm dừng", exact: true });
 await expect(glyph).toHaveCount(0);
 await expect(async () => {
  if (await play.isVisible()) await play.click();
  await expect(pause).toBeVisible({ timeout: 1_000 });
 }).toPass();
 await expect(glyph).toBeVisible({ timeout: 15_000 });
 await page.keyboard.press("]");
 await expect(audio).toHaveJSProperty("playbackRate", 1.25);
 await pause.click();
 await expect(audio).toHaveJSProperty("paused", true);

 // Seek while paused so the same recording timestamp is checked even on a slow runner.
 const seek = (seconds: number) =>
  audio.evaluate((element, time) => {
   if (!(element instanceof HTMLAudioElement)) throw new Error("Expected lesson recording");
   element.currentTime = time;
  }, seconds);
 await seek(6);
 await expect(glyph).toHaveText("就");
 await seek(8.98);
 await expect(glyph).toHaveCount(0);
 await seek(9.1);
 await expect(glyph).toHaveText("谁");
 await page.setViewportSize({ width: 390, height: 844 });
 await seek(60);
 await expect(glyph).toHaveText("不");
 await expect(glyph).toBeInViewport();
 await seek(82);
 await expect(glyph).toHaveText("里");
 await expect(glyph).toBeInViewport();
 await seek(6);
 await expect(glyph).toHaveText("就");
 await expect(glyph).toBeInViewport();
 await glyph.hover();
 await page.mouse.wheel(0, 1200);
 await expect(glyph).not.toBeInViewport();
 await panel.getByRole("button", { name: "Tua tới 2 giây", exact: true }).click();
 await expect(glyph).toHaveText("啊");
 await expect(glyph).toBeInViewport();
 await panel.getByRole("slider", { name: "Tua vị trí phát" }).press("End");
 await expect(glyph).toHaveCount(0);
});

test("keeps a listening playlist playing across pages and brings it back silent", async ({
 page,
}) => {
 await login(page, accountA);
 await page.goto("/vi/skills/nghe-thu-dong?list=nhip-cau");
 const playAll = page.getByRole("button", { name: "Phát tất cả", exact: true });
 const player = page.getByRole("region", { name: "Trình phát" }).filter({ visible: true });
 const pause = player.getByRole("button", { name: "Tạm dừng", exact: true });
 await expect(playAll).toBeVisible();
 await expect(player).toHaveCount(0);

 // The button is there with the HTML, a moment before it can play.
 await expect(async () => {
  if (await playAll.isVisible()) await playAll.click();
  await expect(player).toBeVisible({ timeout: 1_000 });
 }).toPass();
 await expect(player.getByText("我的“希望工程”")).toBeVisible();
 await expect(pause).toBeVisible();
 // The end of a recording goes on with the next one by itself.
 await player.getByRole("slider", { name: "Tua bài" }).press("End");
 await expect(player.getByText("差不多先生传")).toBeVisible();
 await expect(pause).toBeVisible();

 // The text of the recording marks the line that is read, and a click on another one goes there.
 await player.getByRole("button", { name: "Lời bài", exact: true }).click();
 const line = page.getByRole("button", { name: /^而他只是笑嘻嘻地赔不是道/ });
 await line.click();
 await expect(line).toHaveAttribute("aria-current", "true");
 await expect(pause).toBeVisible();

 await page.getByRole("navigation").getByRole("link", { name: "Trang chủ" }).first().click();
 await expect(page).not.toHaveURL(/nghe-thu-dong/);
 await expect(player.getByText("差不多先生传")).toBeVisible();
 await expect(pause).toBeVisible();

 await page.reload();
 await expect(player.getByText("差不多先生传")).toBeVisible();
 await expect(player.getByRole("button", { name: "Phát", exact: true })).toBeVisible();
 await player.getByRole("button", { name: "Tắt trình phát" }).click();
 await expect(player).toHaveCount(0);
});

test.describe("study pages with the service worker", () => {
 test.use({ serviceWorkers: "allow" });

 test("opens Studio and textbooks online without the former offline route", async ({ page }) => {
  for (const locale of ["vi"]) {
   const guest = await page.request.get(`/${locale}/offline`, { maxRedirects: 0 });
   expect(guest.status()).toBe(307);
   expect(new URL(guest.headers()["location"], baseURL).pathname).toBe(`/${locale}/login`);
  }

  await login(page, accountA);
  for (const locale of ["vi"]) {
   const response = await page.request.get(`/${locale}/offline`, { maxRedirects: 0 });
   expect(response.status()).toBe(404);
  }

  const lessonId = "hanzihome-studio-grammar:lesson:HSK1";
  await page.goto(
   `/vi/hanzihome?courseId=hanzihome-studio-grammar&lessonId=${encodeURIComponent(lessonId)}&module=grammar`,
  );
  await expect(
   page.getByText('PHỦ ĐỊNH CỦA "有" VỚI "没"', { exact: true }).filter({ visible: true }).first(),
  ).toBeVisible();

  for (const book of [
   { path: "han-thuong-mai", key: "tm3" },
   { path: "nhip-cau-han-ngu", key: "nhip-cau" },
   { path: "doc-hieu", key: "doc-hieu" },
   { path: "khau-ngu-tc1", key: "khau-ngu" },
  ]) {
   const pageResponse = await page.goto(`/vi/hsk/${book.path}/1?tab=text`);
   expect(pageResponse?.status()).toBe(200);
   await expect(page.getByRole("tab", { selected: true }).first()).toBeVisible();
   const lessonResponse = await page.request.get(`/api/hanzihome/textbooks/${book.key}/lessons/1`);
   expect(lessonResponse.status()).toBe(200);
  }
 });

 test("opens a visited lesson without a network until the learner signs out", async ({
  context,
  page,
 }) => {
  test.setTimeout(90_000);
  const lesson = "/vi/hsk/han-thuong-mai/1";
  const savedPages = () =>
   page.evaluate(async () => {
    const pages = await (await caches.open("hanzihome-static-pages")).keys();
    return pages.map(({ url }) => url.slice(window.location.origin.length));
   });
  await login(page, accountA);
  await page.goto(lesson);
  await expect
   .poll(savedPages, { timeout: 45_000 })
   .toEqual(expect.arrayContaining([lesson, "/vi"]));

  await context.setOffline(true);
  await page.goto(`${lesson}?tab=text`);
  const tabs = page.getByRole("tab");
  await expect(tabs.filter({ hasText: "Bài khóa" })).toHaveAttribute("aria-selected", "true");
  await tabs.filter({ hasText: "Từ vựng" }).click();
  await expect(tabs.filter({ hasText: "Từ vựng" })).toHaveAttribute("aria-selected", "true");
  await page.goto("/vi");
  await expect(page).toHaveTitle("Trang học");
  await expect(page.goto("/vi/hsk/han-thuong-mai/2")).rejects.toThrow("net::ERR_");

  await context.setOffline(false);
  await page.goto("/vi/settings?section=app");
  await openProfile(page, accountA.email);
  await logout(page);
  await expect.poll(savedPages).toEqual([]);
 });

 test("retires the legacy worker on the same origin without deleting Notes PDFs", async ({
  page,
 }) => {
  const currentScript = await readFile("public/sw.js");
  let updated = false;
  const server = createServer((request, response) => {
   if (request.url === "/sw.js") {
    response.setHeader("Content-Type", "application/javascript");
    response.setHeader("Cache-Control", "no-store");
    response.end(
     updated
      ? currentScript
      : `self.addEventListener("activate", (event) => event.waitUntil(self.clients.claim()));
         self.addEventListener("fetch", (event) => {
          if (new URL(event.request.url).pathname === "/vi/offline") {
           event.respondWith(new Response("Old offline shell", { headers: { "Content-Type": "text/html" } }));
          }
         });`,
    );
    return;
   }
   if (request.url === "/vi/offline") {
    response.statusCode = 404;
    response.end("Route removed");
    return;
   }
   response.end("Online app");
  });
  server.listen(0, "127.0.0.1");
  try {
   await once(server, "listening");
   const address = server.address();
   if (!address || typeof address === "string") throw new Error("Missing worker fixture port");
   const origin = `http://127.0.0.1:${address.port}`;
   await page.goto(origin);
   await page.evaluate(async () => {
    await navigator.serviceWorker.register("/sw.js");
    await Promise.all(
     [
      "hanzihome-static-v13",
      "hanzihome-offline-owner",
      "hanzihome-textbook-lessons",
      "hanzihome-note-pdfs-v1",
      "unrelated-cache",
     ].map(async (name) => {
      const cache = await caches.open(name);
      await cache.put("/fixture", new Response(name));
     }),
    );
    localStorage.setItem("learning-state-fixture", "pending");
   });
   await expect
    .poll(() => page.evaluate(() => Boolean(navigator.serviceWorker.controller)))
    .toBe(true);

   const oldTab = await page.context().newPage();
   try {
    await oldTab.goto(origin + "/vi/offline");
    await expect(oldTab.getByText("Old offline shell")).toBeVisible();
    updated = true;
    await page.evaluate(async () => {
     const registration = await navigator.serviceWorker.getRegistration("/");
     if (!registration) throw new Error("Missing legacy worker");
     await registration.update();
    });
    await expect
     .poll(async () => (await page.evaluate(() => caches.keys())).sort())
     .toEqual(["hanzihome-note-pdfs-v1", "unrelated-cache"]);

    expect((await oldTab.reload())?.status()).toBe(404);
    await expect(oldTab.getByText("Route removed")).toBeVisible();
    await page.reload();
    await expect(page.getByText("Online app")).toBeVisible();
    expect(
     await page.evaluate(async () => (await navigator.serviceWorker.getRegistrations()).length),
    ).toBe(1);
    expect(
     await page.evaluate(async () => {
      const cache = await caches.open("hanzihome-note-pdfs-v1");
      return (await cache.match("/fixture"))?.text();
     }),
    ).toBe("hanzihome-note-pdfs-v1");
    expect(await page.evaluate(() => localStorage.getItem("learning-state-fixture"))).toBe(
     "pending",
    );
   } finally {
    await oldTab.close();
   }
  } finally {
   await new Promise<void>((resolve, reject) => {
    server.close((error) => (error ? reject(error) : resolve()));
   });
  }
 });
});

test("keeps Reader completion explicit and exercises microphone shadowing", async ({ page }) => {
 // Reproduce runners without a usable platform speech voice.
 await page.addInitScript(() => {
  window.speechSynthesis.speak = (utterance) => {
   utterance.onerror?.call(
    utterance,
    new SpeechSynthesisErrorEvent("error", { utterance, error: "synthesis-failed" }),
   );
  };
 });
 await resetReaderProgress();
 await page.context().grantPermissions(["microphone"], { origin: new URL(baseURL).origin });
 // Hold every provider request from the first navigation: a voice-list request that starts
 // before the hold (Reader preparation) can fail fast and settle speech, which stops the
 // recording before its first second. Holding keeps the recording window deterministic.
 let releaseSpeechRequest = () => {};
 const pendingSpeechRequest = new Promise<void>((resolve) => {
  releaseSpeechRequest = resolve;
 });
 await page.route("**/api/tts**", async (route) => {
  await pendingSpeechRequest;
  await route.abort();
 });
 await login(page, accountA);
 await openFirstCoreReading(page);
 await expect(page.getByText("Chưa hoàn thành", { exact: true })).toBeVisible();
 await page.getByRole("button", { name: "Đánh dấu đã học xong" }).click();
 await expect(page.getByText("Đã hoàn thành", { exact: true })).toBeVisible();

 // The shadowing panel follows the active paragraph; select its bottom-page context first.
 await page.getByRole("combobox", { name: "Mở mục lục đoạn", exact: true }).click();
 await page.getByRole("option").last().click();
 await page.getByRole("button", { name: "Shadowing", exact: true }).click();
 await expect(page.getByRole("button", { name: "Bắt đầu shadowing", exact: true })).toBeVisible();
 // Start only once the panel follows the selected last paragraph.
 await expect(page.getByText(/đoạn 4\/4\.$/u)).toBeVisible();
 try {
  await page.getByRole("button", { name: "Bắt đầu shadowing", exact: true }).click();
  await expect(page.getByText(/^Đang ghi [1-9]\d*s$/u)).toBeVisible();
  await page.getByRole("button", { name: "Dừng ghi", exact: true }).click();
  await expect(page.getByText("Bản ghi trong phiên này", { exact: true })).toBeVisible();
  await expect(page.locator('audio[aria-label="Bản ghi shadowing"]')).toHaveAttribute(
   "src",
   /^blob:/u,
  );
  // A session pins the panel to its paragraph: moving the reader's active paragraph must not
  // remount the panel (which would silently drop an in-flight take or these attempts).
  await page.getByRole("combobox", { name: "Mở mục lục đoạn", exact: true }).click();
  await page.getByRole("option").first().click();
  await expect(page.getByText(/đoạn 4\/4\.$/u)).toBeVisible();
  await expect(page.getByText("Bản ghi trong phiên này", { exact: true })).toBeVisible();
 } finally {
  releaseSpeechRequest();
  await page.unrouteAll({ behavior: "wait" });
 }
});

test("serializes two PDF first creators and keeps revision-zero updates distinct from absence", async ({
 page,
}) => {
 const admin = createAdminClient();
 const { data, error } = await admin.auth.admin.listUsers({ page: 1, perPage: 1000 });
 if (error) throw error;
 const user = data.users.find((candidate) => candidate.email === accountB.email);
 if (!user) throw new Error("Missing PDF CAS fixture owner");
 const query = {
  assetId: "hanzihome-studio-asset:public/resources/hanyu-series-reading-book-1.pdf",
  pageNumber: 25,
 };
 const reset = () =>
  admin
   .from("hanzihome_pdf_annotations")
   .delete()
   .eq("user_id", user.id)
   .eq("asset_id", query.assetId)
   .eq("page_number", query.pageNumber);
 const cleared = await reset();
 if (cleared.error) throw cleared.error;
 try {
  await login(page, accountB);
  const headers = { "X-HanziHome-Owner-Id": user.id };
  const loaded = await page.request.get(
   `/api/reading/pdf/annotations?assetId=${encodeURIComponent(query.assetId)}&pageNumber=${query.pageNumber}`,
   { headers },
  );
  expect(loaded.status()).toBe(200);
  expect(annotationResponseSchema.parse(await loaded.json()).annotation).toBeNull();
  const first: PdfAnnotationPayloadInput = {
   ...query,
   expectedRevision: 0,
   expectedAbsent: true,
   payload: {
    strokes: [
     {
      id: "first-create-A",
      tool: "pen",
      color: "#ff0000",
      width: 4,
      points: [
       { x: 0.1, y: 0.2 },
       { x: 0.3, y: 0.4 },
      ],
     },
    ],
   },
  };
  const second = annotationPayloadSchema.parse({
   ...first,
   payload: {
    strokes: [
     {
      id: "first-create-B",
      tool: "highlighter",
      color: "#facc15",
      width: 12,
      points: [{ x: 0.6, y: 0.7 }],
     },
    ],
   },
  });
  const [a, b] = await Promise.all([
   page.request.put("/api/reading/pdf/annotations", { headers, data: first }),
   page.request.put("/api/reading/pdf/annotations", { headers, data: second }),
  ]);
  expect([a.status(), b.status()].sort()).toEqual([200, 409]);
  const winner = annotationResponseSchema.parse(
   await (a.status() === 200 ? a : b).json(),
  ).annotation;
  const conflict = annotationResponseSchema.parse(
   await (a.status() === 409 ? a : b).json(),
  ).annotation;
  if (!winner) throw new Error("Missing PDF create acknowledgement");
  expect(winner.revision).toBe(0);
  expect(conflict).toEqual(winner);
  const intended = annotationPayloadSchema.parse(a.status() === 200 ? first : second).payload;
  expect(winner.payload).toEqual(intended);
  const changed = await page.request.put("/api/reading/pdf/annotations", {
   headers,
   data: { ...query, expectedRevision: 0, expectedAbsent: false, payload: { strokes: [] } },
  });
  expect(changed.status()).toBe(200);
  const updated = annotationResponseSchema.parse(await changed.json()).annotation;
  if (!updated) throw new Error("Missing PDF existing-row acknowledgement");
  expect(updated.revision).toBe(1);
  const stale = await page.request.put("/api/reading/pdf/annotations", { headers, data: first });
  expect(stale.status()).toBe(409);
  expect(annotationResponseSchema.parse(await stale.json()).annotation).toEqual(updated);
  const legacy = await page.request.put("/api/reading/pdf/annotations", {
   headers,
   data: { ...query, expectedRevision: 1, payload: { strokes: [] } },
  });
  expect(legacy.status()).toBe(400);
  const { data: saved, error: readError } = await admin
   .from("hanzihome_pdf_annotations")
   .select("*")
   .eq("user_id", user.id)
   .eq("asset_id", query.assetId)
   .eq("page_number", query.pageNumber)
   .single();
  if (readError) throw readError;
  expect(saved.revision).toBe(1);
  expect(pdfAnnotationPayloadSchema.parse(saved.payload)).toEqual({ strokes: [] });
 } finally {
  const removed = await reset();
  if (removed.error) throw removed.error;
 }
});

test("keeps guest Daily Reading local and rejects browser dictionary writes", async ({ page }) => {
 const dailyStateRequests: string[] = [];
 page.on("request", (request) => {
  if (new URL(request.url()).pathname === "/api/daily-reading/state") {
   dailyStateRequests.push(`${request.method()} ${request.url()}`);
  }
 });
 await page.goto(
  "/vi/daily-reading?document=hanzihome-studio-daily-reading:daily-seed-museum-summer-2026&tab=questions",
 );
 await expect(
  page
   .getByRole("heading", {
    name: "在博物馆里过暑假：为什么越来越多年轻人愿意慢慢看历史？",
    exact: true,
   })
   .first(),
 ).toBeVisible();
 await expect(
  page.getByText(
   "Bạn chưa đăng nhập. Đáp án trong phiên này vẫn dùng được để luyện tập nhưng lịch sử làm bài sẽ không được lưu lên tài khoản.",
   { exact: true },
  ),
 ).toBeVisible();
 await page.getByRole("tab", { name: "Đọc bài", exact: true }).click();
 await expect(page.getByText("Chưa hoàn thành", { exact: true })).toBeVisible();
 await page.getByRole("button", { name: "Đánh dấu đã học xong" }).click();
 await expect(page.getByText("Đã hoàn thành", { exact: true })).toBeVisible();
 await page.goto("/vi/login");
 expect(dailyStateRequests).toEqual([]);

 await login(page, accountA);
 const userClient = createClient<Database>(supabaseUrl, publishableKey);
 const session = await userClient.auth.signInWithPassword(accountA);
 if (session.error || !session.data.session) throw session.error ?? new Error("No E2E session");
 const authorization = `Bearer ${session.data.session.access_token}`;
 const headers = {
  apikey: publishableKey,
  Authorization: authorization,
  "Content-Type": "application/json",
  Prefer: "return=minimal",
 };
 const readable = await page.request.get(
  `${supabaseUrl}/rest/v1/dictionary_core?select=id&limit=1`,
  {
   headers,
  },
 );
 expect(readable.ok()).toBe(true);
 const dictionaryEntry: Database["public"]["Tables"]["dictionary_core"]["Insert"] = {
  headword: "__hanzihome_e2e__",
  lookup_key: "__hanzihome_e2e__",
  data: {},
 };
 const write = await page.request.post(`${supabaseUrl}/rest/v1/dictionary_core`, {
  headers,
  data: dictionaryEntry,
 });
 expect(write.status()).toBe(403);
 await expect(write.json()).resolves.toMatchObject({ code: "42501" });
 const cacheEntry: Database["public"]["Functions"]["upsert_legacy_vocabulary_cache"]["Args"] = {
  p_hanzi: "__hanzihome_e2e__",
  p_pinyin: "",
  p_sino_vietnamese: "",
  p_meaning: "",
  p_analysis: {},
 };
 const rpc = await page.request.post(`${supabaseUrl}/rest/v1/rpc/upsert_legacy_vocabulary_cache`, {
  headers,
  data: cacheEntry,
 });
 expect(rpc.status()).toBe(403);
 await expect(rpc.json()).resolves.toMatchObject({ code: "42501" });
});

test("keeps two Notes drafts separate and requires a choice before overwriting a newer server version", async ({
 page,
 context,
}) => {
 test.setTimeout(60_000);
 const admin = createAdminClient();
 const { data: users, error: usersError } = await admin.auth.admin.listUsers({
  page: 1,
  perPage: 1_000,
 });
 if (usersError) throw usersError;
 const user = users.users.find((candidate) => candidate.email === accountB.email);
 if (!user) throw new Error(`Fixture user ${accountB.email} is missing`);
 const initialContent = convertProseMirrorToLexical({
  type: "doc",
  content: [{ type: "paragraph", content: [{ type: "text", text: "Notes CAS fixture" }] }],
 });
 const { data: note, error: createError } = await admin
  .from("notes")
  .insert({
   user_id: user.id,
   title: "Notes CAS E2E",
   category: "general",
   tags: [],
   content: initialContent,
  })
  .select("id")
  .single();
 if (createError) throw createError;
 try {
  await login(page, accountB);
  await page.goto(`/vi/notes/${note.id}`);
  const editorA = page.locator('.note-editor-scroll [contenteditable="true"]');
  await expect(editorA).toHaveText("Notes CAS fixture");
  // Lexical normalizes the imported fixture on first mount. Wait for its
  // acknowledgement before opening B, so B starts without A's pending draft.
  await expect
   .poll(async () => {
    const result = await admin.from("notes").select("revision").eq("id", note.id).single();
    if (result.error) throw result.error;
    return result.data.revision;
   })
   .toBe(1);
  await expect(page.getByTitle("Đã lưu", { exact: true })).toBeVisible();
  const pageB = await context.newPage();
  await pageB.goto(`/vi/notes/${note.id}`);
  const editorB = pageB.locator('.note-editor-scroll [contenteditable="true"]');
  await expect(editorB).toHaveText("Notes CAS fixture");

  // Delay B's real RPC until A has committed, with B retaining its old base.
  let releaseB = () => {};
  const heldB = new Promise<void>((resolve) => {
   releaseB = resolve;
  });
  await pageB.route("**/rest/v1/rpc/update_note_with_revision", async (route) => {
   await heldB;
   await route.continue();
  });
  try {
   const pendingB = pageB.waitForRequest("**/rest/v1/rpc/update_note_with_revision");
   await editorB.fill("B retained local draft");
   await pendingB;
   await editorA.fill("A committed version");
   await expect
    .poll(async () => {
     const result = await admin.from("notes").select("content").eq("id", note.id).single();
     if (result.error) throw result.error;
     return JSON.stringify(result.data.content);
    })
    .toContain("A committed version");
  } finally {
   releaseB();
   await pageB.unrouteAll({ behavior: "wait" });
  }
  const dialogB = pageB.getByRole("dialog");
  await expect(dialogB).toContainText("B retained local draft");
  await expect(dialogB).toContainText("A committed version");
  await pageB.reload();
  await expect(dialogB).toContainText("B retained local draft");
  await expect(dialogB).toContainText("A committed version");
  await dialogB.getByRole("button", { name: "Giữ bản của tôi và lưu tiếp", exact: true }).click();
  await expect(dialogB).not.toBeVisible();
  await expect
   .poll(async () => {
    const result = await admin.from("notes").select("content").eq("id", note.id).single();
    if (result.error) throw result.error;
    return JSON.stringify(result.data.content);
   })
   .toContain("B retained local draft");
  await expect(editorB).toHaveText("B retained local draft");
  await page.reload();
  await expect(editorA).toHaveText("B retained local draft");
  await pageB.close();
 } finally {
  const removed = await admin.from("notes").delete().eq("id", note.id).eq("user_id", user.id);
  if (removed.error) throw removed.error;
 }
});

test("fences linked Reader Notes writes through the authenticated API and returns the full conflicting snapshot", async ({
 page,
}) => {
 const admin = createAdminClient();
 const userClient = createClient<Database>(supabaseUrl, publishableKey, {
  auth: { persistSession: false, autoRefreshToken: false },
 });
 const signedIn = await userClient.auth.signInWithPassword(accountA);
 if (signedIn.error || !signedIn.data.user)
  throw signedIn.error ?? new Error("Missing fixture user");
 const userId = signedIn.data.user.id;
 const fixtureId = `e2e-annotation-cas-${crypto.randomUUID()}`;
 const course = await admin.from("hanzihome_courses").insert({
  id: fixtureId,
  slug: fixtureId,
  title: "Annotation CAS fixture",
  source: "custom",
  user_id: userId,
 });
 if (course.error) throw course.error;
 let noteId = "";
 try {
  const book = await admin.from("hanzihome_course_books").insert({
   id: fixtureId,
   course_id: fixtureId,
   title: "Annotation CAS fixture",
   source: "custom",
   user_id: userId,
  });
  if (book.error) throw book.error;
  const lesson = await admin.from("hanzihome_lessons").insert({
   id: fixtureId,
   course_id: fixtureId,
   book_id: fixtureId,
   lesson_number: 1,
   lesson_order: 1,
   title_zh: "你好",
   source: "custom",
   owner_id: userId,
  });
  if (lesson.error) throw lesson.error;
  await login(page, accountA);
  const created = await page.request.post("/api/hanzihome/lesson-annotations", {
   data: {
    anchor: {
     lessonId: fixtureId,
     nodeType: "paragraph",
     nodeId: "paragraph-1",
     startOffset: 0,
     endOffset: 2,
     selectedText: "你好",
     prefixText: "",
     suffixText: "",
    },
    noteText: "Original",
   },
  });
  expect(created.ok()).toBe(true);
  const annotation = LessonTextAnnotationSchema.parse((await created.json()).annotation);
  if (!annotation.note) throw new Error("Annotation has no linked note");
  noteId = annotation.note.id;
  expect(annotation.note.revision).toBe(0);
  const serverContent = convertProseMirrorToLexical({
   type: "doc",
   content: [
    { type: "paragraph", content: [{ type: "text", text: "Notes committed first paragraph" }] },
    { type: "paragraph", content: [{ type: "text", text: "Notes full second paragraph" }] },
   ],
  });
  const serverReading = convertProseMirrorToLexical({
   type: "doc",
   content: [{ type: "paragraph", content: [{ type: "text", text: "Notes reading pane" }] }],
  });
  const notesWrite = await userClient.rpc("update_note_with_revision", {
   p_note_id: noteId,
   p_expected_owner: userId,
   p_expected_revision: 0,
   p_changes: { content: serverContent, reading_content: serverReading },
  });
  if (notesWrite.error) throw notesWrite.error;
  const endpoint = `/api/hanzihome/lesson-annotations/${annotation.id}`;
  const stale = await page.request.patch(endpoint, {
   data: { noteText: "Reader retained local intent", expectedRevision: 0 },
  });
  expect(stale.status()).toBe(409);
  expect(stale.headers()["cache-control"]).toBe("private, no-store");
  const conflict = LessonAnnotationNoteResultSchema.parse(await stale.json());
  expect(conflict.saved).toBe(false);
  expect(conflict.annotation.note?.content).toEqual(serverContent);
  expect(conflict.annotation.note?.reading_content).toEqual(serverReading);
  expect(conflict.annotation.note?.revision).toBe(1);
  expect(conflict.annotation.noteText).toBe(
   "Notes committed first paragraph\nNotes full second paragraph",
  );
  const resolved = await page.request.patch(endpoint, {
   headers: { "X-HanziHome-Owner-Id": userId },
   data: { noteText: "Explicit Reader choice", expectedRevision: 1 },
  });
  expect(resolved.ok()).toBe(true);
  const ack = LessonAnnotationNoteResultSchema.parse(await resolved.json());
  expect(ack.saved).toBe(true);
  expect(ack.annotation.note?.revision).toBe(2);
  expect(ack.annotation.note?.reading_content).toEqual(serverReading);
  const staleNotes = await userClient.rpc("update_note_with_revision", {
   p_note_id: noteId,
   p_expected_owner: userId,
   p_expected_revision: 1,
   p_changes: { title: "Stale Notes metadata" },
  });
  expect(staleNotes.error?.code).toBe("40001");
  const legacy = await page.request.patch(endpoint, { data: { noteText: "Missing base" } });
  expect(legacy.status()).toBe(400);
  await openProfile(page, accountA.email);
  await logout(page);
  await login(page, accountB);
  const staleOwnerHeaders = { "X-HanziHome-Owner-Id": userId };
  const staleOwnerRead = await page.request.get(
   `/api/hanzihome/lesson-annotations?lessonId=${encodeURIComponent(fixtureId)}`,
   { headers: staleOwnerHeaders },
  );
  const staleOwnerCreate = await page.request.post("/api/hanzihome/lesson-annotations", {
   headers: staleOwnerHeaders,
   data: {
    anchor: {
     lessonId: fixtureId,
     nodeType: "paragraph",
     nodeId: "paragraph-1",
     startOffset: 0,
     endOffset: 2,
     selectedText: "你好",
     prefixText: "",
     suffixText: "",
    },
    noteText: "Old owner's pending creation",
   },
  });
  const staleOwnerUpdate = await page.request.patch(endpoint, {
   headers: staleOwnerHeaders,
   data: { noteText: "Old owner's pending update", expectedRevision: 2 },
  });
  const staleOwnerDelete = await page.request.delete(endpoint, { headers: staleOwnerHeaders });
  for (const response of [staleOwnerRead, staleOwnerCreate, staleOwnerUpdate, staleOwnerDelete]) {
   expect(response.status()).toBe(412);
   expect(response.headers()["cache-control"]).toBe("private, no-store");
   expect(await response.json()).toMatchObject({ code: "AUTH_OWNER_MISMATCH" });
  }
  const unchangedNote = await admin
   .from("notes")
   .select("revision, content, reading_content")
   .eq("id", noteId)
   .eq("user_id", userId)
   .single();
  if (unchangedNote.error) throw unchangedNote.error;
  expect(unchangedNote.data.revision).toBe(2);
  expect(unchangedNote.data.content).toEqual(ack.annotation.note?.content);
  expect(unchangedNote.data.reading_content).toEqual(serverReading);
  const unchangedAnnotations = await admin
   .from("lesson_text_annotations")
   .select("id")
   .eq("lesson_id", fixtureId);
  if (unchangedAnnotations.error) throw unchangedAnnotations.error;
  expect(unchangedAnnotations.data).toEqual([{ id: annotation.id }]);
  const otherOwner = await page.request.get(
   `/api/hanzihome/lesson-annotations?lessonId=${encodeURIComponent(fixtureId)}`,
  );
  expect(otherOwner.ok()).toBe(true);
  expect(await otherOwner.json()).toEqual({ annotations: [] });
  const rejected = await page.request.patch(endpoint, {
   data: { noteText: "Other account", expectedRevision: 2 },
  });
  expect(rejected.ok()).toBe(false);
  expect(await rejected.text()).not.toContain("Explicit Reader choice");
 } finally {
  if (noteId) {
   const removed = await admin.from("notes").delete().eq("id", noteId).eq("user_id", userId);
   if (removed.error) throw removed.error;
  }
  const bookRemoved = await admin
   .from("hanzihome_course_books")
   .delete()
   .eq("id", fixtureId)
   .eq("user_id", userId);
  if (bookRemoved.error) throw bookRemoved.error;
  const removed = await admin
   .from("hanzihome_courses")
   .delete()
   .eq("id", fixtureId)
   .eq("user_id", userId);
  if (removed.error) throw removed.error;
  await userClient.auth.signOut();
 }
});

test("opens Studio and textbooks online: word lookup keeps its tools in view and draws strokes", async ({
 page,
}) => {
 await login(page, accountA);
 await page.setViewportSize({ width: 1440, height: 800 });
 await page.goto("/vi/inspector");
 const search = page.getByRole("searchbox", { name: "Tìm từ vựng" });
 await expect(search).toBeInViewport();
 // The pager below the last card: reaching it scrolls the cards, not the tools above them.
 const nextPage = page.getByRole("button", { name: "Trang sau" });
 await nextPage.last().scrollIntoViewIfNeeded();
 await expect(nextPage.last()).toBeInViewport();
 await expect(search).toBeInViewport();
 await nextPage.last().click();
 await expect(nextPage.last()).not.toBeInViewport();

 await page.route("https://cdn.jsdelivr.net/npm/hanzi-writer-data@**", (route) =>
  route.fulfill({
   json: {
    strokes: ["M 100 100 L 900 100 L 900 200 Z"],
    medians: [
     [
      [100, 150],
      [900, 150],
     ],
    ],
   },
  }),
 );
 await page.goto(`/vi/inspector/${encodeURIComponent("尽管")}`);
 const strokes = page.getByRole("region", { name: "Nét viết" });
 await expect(strokes.locator("svg path[clip-path]").first()).toBeAttached();

 // In the list a word opens over it: the address, the filters and the page stay where they were.
 await page.goto("/vi/inspector");
 const firstWord = page
  .getByRole("link", { name: /\p{Script=Han}/u })
  .and(page.locator('[aria-haspopup="dialog"]'));
 await firstWord.first().click();
 const sheet = page.getByRole("dialog");
 await expect(sheet.getByText(/^Từ 1 \/ \d+$/u)).toBeVisible();
 await expect(sheet.getByRole("region", { name: "Nghĩa theo từng bài" }).first()).toBeVisible();
 await sheet.getByRole("button", { name: /^Từ sau:/u }).click();
 await expect(sheet.getByText(/^Từ 2 \/ \d+$/u)).toBeVisible();
 await expect(page).toHaveURL(/\/vi\/inspector$/u);
 await sheet.getByRole("button", { name: "Đóng" }).click();
 await expect(sheet).toBeHidden();
 await expect(search).toBeVisible();
});

test("opens Studio and textbooks online: a radical opens in a sheet over the list", async ({
 page,
}) => {
 await login(page, accountA);
 await page.goto("/vi/radicals");
 await page.getByRole("link", { name: "Mở bộ 人 (bộ Nhân)" }).click();
 const sheet = page.getByRole("dialog");
 await expect(sheet.getByRole("heading", { name: "bộ Nhân", exact: true })).toBeVisible();
 await expect(sheet.getByRole("heading", { name: "Ý nghĩa cốt lõi" })).toBeVisible();
 await expect(page).toHaveURL(/\/vi\/radicals$/u);
 await sheet.getByRole("button", { name: "Đóng" }).click();
 await expect(sheet).toBeHidden();
 await expect(page.getByRole("textbox", { name: "Tìm bộ thủ" })).toBeVisible();

 // The pages that a radical and a character once had lead to the same sheet.
 await page.goto("/vi/radicals/radical-001");
 await expect(sheet.getByRole("heading", { name: "bộ Nhân", exact: true })).toBeVisible();
 await expect(page).toHaveURL(/\/vi\/radicals$/u);
 await page.goto(`/vi/radicals/characters/${encodeURIComponent("休")}`);
 await expect(sheet.getByRole("heading", { name: "Bộ 人 (Nhân)" })).toBeVisible();
 await expect(page).toHaveURL(/\/vi\/radicals$/u);
});

test("opens Studio and textbooks online: the note beside a word opens over its lesson", async ({
 page,
}) => {
 await login(page, accountA);
 await page.goto("/vi/hsk/doc-hieu/1?tab=vocab");
 const lesson = page.url();
 await page.getByRole("button", { name: "Giải nghĩa chữ trong “白天”" }).click();
 const sheet = page.getByRole("dialog");
 await expect(sheet.getByText("Chữ 1 / 2")).toBeVisible();
 await expect(sheet.getByRole("region", { name: "Nét viết" })).toBeVisible();

 // A word with that character lies over it, and a character of that word over the word.
 const meanings = sheet.getByRole("region", { name: "Nghĩa theo từng bài" });
 await sheet.getByRole("link", { name: /^明白/u }).click();
 await expect(meanings).toBeVisible();
 await sheet.getByRole("link", { name: "Xem chi tiết chữ 明" }).click();
 await expect(meanings).toBeHidden();
 await sheet.getByRole("button", { name: "Về 明白" }).click();
 await expect(meanings).toBeVisible();

 // The character that all this started from is shown again, not a second time on top.
 await sheet.getByRole("link", { name: "Xem chi tiết chữ 白" }).click();
 await expect(meanings).toBeHidden();
 await expect(sheet.getByRole("button", { name: /^Về/u })).toBeHidden();
 await sheet.getByRole("button", { name: "Đóng" }).click();
 await expect(sheet).toBeHidden();
 expect(page.url()).toBe(lesson);
});

test("opens Studio and textbooks online: a word the learner adds or edits shows wherever the word does", async ({
 context,
 page,
}) => {
 test.setTimeout(60_000);
 const admin = createAdminClient();
 const userId = await accountAId(admin);
 const cleared = await admin
  .from("user_learning_state")
  .update({ settings: {} })
  .eq("user_id", userId);
 if (cleared.error) throw cleared.error;
 const savedSettings = async () => {
  const saved = await admin
   .from("user_learning_state")
   .select("settings")
   .eq("user_id", userId)
   .single();
  if (saved.error) throw saved.error;
  return saved.data.settings;
 };

 await login(page, accountA);
 const dialog = page.getByRole("dialog");
 const listSize = (name: string) =>
  page.getByRole("button", { name: new RegExp(`^${name} `, "u") });

 // The search that found nothing starts the new word, which gets its pinyin by itself.
 await page.goto(`/vi/inspector?q=${encodeURIComponent("内卷")}`);
 await page.getByRole("button", { name: "Thêm từ" }).last().click();
 await expect(dialog.getByLabel("Chữ Hán")).toHaveValue("内卷");
 await expect(dialog.getByLabel("Pinyin")).toHaveValue("nèijuǎn");
 await dialog.getByLabel(/^Nghĩa/u).fill("cạnh tranh quá mức");
 await dialog.getByRole("button", { name: "Lưu vào kho" }).click();
 await expect(listSize("Bạn thêm")).toHaveText(/1$/u);

 // An edit of the reading reaches every place, a meaning only the lesson it was written for.
 await page.goto("/vi/hsk/han-thuong-mai/1?tab=vocab");
 await page.getByRole("button", { name: "Sửa 注册" }).click();
 await dialog.getByLabel("Hán Việt").fill("chú sách mới");
 await dialog.getByLabel(/^Hán thương mại 3/u).fill("mở tài khoản ngân hàng");
 await dialog.getByRole("button", { name: "Lưu", exact: true }).click();
 await expect(dialog).toBeHidden();
 await expect(page.getByText("mở tài khoản ngân hàng")).toBeVisible();
 await page.getByRole("button", { name: "Lưu 开户 vào Từ của bạn" }).click();
 await page.goto(`/vi/inspector/${encodeURIComponent("注册")}`);
 const meanings = page.getByRole("region", { name: "Nghĩa theo từng bài" });
 await expect(page.getByText("chú sách mới")).toBeVisible();
 await expect(meanings).toContainText("mở tài khoản ngân hàng");
 await expect(meanings).toContainText("đăng ký, ghi danh, register");

 // Without a network a word waits on the device.
 await page.goto("/vi/inspector");
 await page.getByRole("button", { name: "Xem toàn bộ kho" }).click();
 await context.setOffline(true);
 await page.getByRole("button", { name: "Thêm từ" }).first().click();
 await dialog.getByLabel("Chữ Hán").fill("吐槽");
 await dialog.getByLabel("Pinyin").fill("tǔcáo");
 await dialog.getByLabel(/^Nghĩa/u).fill("than phiền");
 await dialog.getByRole("button", { name: "Lưu vào kho" }).click();
 await expect(listSize("Bạn thêm")).toHaveText(/2$/u);
 await context.setOffline(false);

 await expect.poll(savedSettings).toMatchObject({
  customVocab: [
   { hanzi: "内卷", pinyin: "nèijuǎn", meaning: "cạnh tranh quá mức" },
   { hanzi: "开户", wordId: "开户" },
   { hanzi: "吐槽", pinyin: "tǔcáo", meaning: "than phiền" },
  ],
  wordEdits: { 注册: { hanviet: "chú sách mới" } },
 });
});

test("opens Studio and textbooks online: earlier answers come back, also one given without a network", async ({
 context,
 page,
}) => {
 test.setTimeout(90_000);
 const admin = createAdminClient();
 const userId = await accountAId(admin);
 const removed = await admin.from("hanzihome_practice_attempts").delete().eq("user_id", userId);
 if (removed.error) throw removed.error;
 const savedAnswers = async () => {
  const saved = await admin
   .from("hanzihome_practice_attempts")
   .select("surface, answer")
   .eq("user_id", userId)
   .order("created_at");
  if (saved.error) throw saved.error;
  return saved.data;
 };

 await login(page, accountA);
 await page.goto("/vi/hsk/doc-hieu/3?tab=practice");
 const progress = page.getByRole("group", { name: "Bài làm đã lưu" });
 const exercise = (block: string) =>
  page.locator(
   `[data-textbook-block="doc-hieu-unit-03-article-01-practice-block-${block}"]:visible`,
  );
 const option = (block: string, letter: string) =>
  exercise(block).getByRole("button", { name: `${letter}.`, exact: true });
 await expect(progress).toContainText(/Đã làm 0\/\d+ câu/u);
 await option("073", "A").click();
 await expect(progress).toContainText(/Đã làm 1\/\d+ câu/u);
 await expect.poll(savedAnswers).toEqual([{ surface: "exercise", answer: { text: "A" } }]);

 await context.setOffline(true);
 await option("082", "A").click();
 await expect(progress).toContainText("1 câu chờ gửi");
 await context.setOffline(false);
 await expect(progress).not.toContainText("chờ gửi");
 expect(await savedAnswers()).toHaveLength(2);

 await page.reload();
 await expect(progress).toContainText(/Đã làm 2\/\d+ câu/u);
 for (const block of ["073", "082"]) {
  await expect(option(block, "A")).toHaveAttribute("aria-pressed", "true");
  await expect(exercise(block)).toContainText("Lần trước");
 }
 const showsEarlierAnswers = page.getByRole("switch", { name: "Hiện bài làm cũ" });
 await showsEarlierAnswers.click();
 await expect(option("073", "A")).toHaveAttribute("aria-pressed", "false");
 await showsEarlierAnswers.click();
 await expect(option("073", "A")).toHaveAttribute("aria-pressed", "true");

 // An answer that is opened again stands there without its key.
 const openReviewMode = async (name: string) => {
  await page.goto("/vi/hsk/doc-hieu/3?tab=review");
  await page.getByRole("button", { name }).first().click();
 };
 for (const { mode, field, check, key } of [
  { mode: "Luyện dịch", field: "Câu trả lời dịch", check: "Kiểm tra", key: "Đáp án tham chiếu" },
  { mode: "Nghe chép", field: "Câu trả lời cho câu", check: "Chấm câu", key: "chữ thiếu" },
 ]) {
  const before = (await savedAnswers()).length;
  const answer = page.getByRole("textbox", { name: field });
  await openReviewMode(mode);
  await answer.fill("家庭");
  await page.getByRole("button", { name: check, exact: true }).click();
  await expect(page.getByText(key).first()).toBeVisible();
  await expect.poll(async () => (await savedAnswers()).length).toBe(before + 1);
  await openReviewMode(mode);
  await expect(answer).toHaveValue("家庭");
  await expect(page.getByText(key)).toHaveCount(0);
 }
});
