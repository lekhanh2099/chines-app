import { expect, test, type Page } from "@playwright/test";
import { once } from "node:events";
import { readFile } from "node:fs/promises";
import { createServer } from "node:http";
import { createClient, type SupabaseClient } from "@supabase/supabase-js";

import type { Database } from "../src/types/supabase.generated";
import {
 pdfAnnotationPayloadSchema,
 pdfStrokePath,
} from "../src/features/reading/pdf/pdf-annotations";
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
 await page.getByRole("button", { name: "Đăng xuất", exact: true }).click();
 await expect(page).toHaveURL(/\/vi\/login/, { timeout: 15_000 });
}

async function openFirstCoreReading(page: Page) {
 await page.goto("/vi/reader/course");
 const firstReading = page.locator('a[href*="/reader/course/"]').first();
 await expect(firstReading).toBeVisible();
 await firstReading.click();
 await expect(page.getByRole("button", { name: "Đánh dấu đã học xong" })).toBeVisible();
}

async function resetReaderProgress() {
 const admin = createAdminClient();
 const { data, error } = await admin.auth.admin.listUsers({ page: 1, perPage: 1_000 });
 if (error) throw error;
 const user = data.users.find((candidate) => candidate.email === accountA.email);
 if (!user) throw new Error(`Fixture user ${accountA.email} is missing`);
 const { error: deleteError } = await admin
  .from("hanzihome_reader_progress")
  .delete()
  .eq("user_id", user.id);
 if (deleteError) throw deleteError;
}

test("keeps account A state isolated after logout and account B login", async ({ page }) => {
 await login(page, accountA);
 await openProfile(page, accountA.email);
 await logout(page);
 await login(page, accountB);
 await openProfile(page, accountB.email);
});

test("persists the opt-in Tactile shell through Profile Appearance and Settings", async ({
 page,
}) => {
 await login(page, accountA);
 await expect(page).toHaveTitle("Trang học");
 const root = page.locator("html");
 const styleSwitch = page.getByRole("switch", { name: "Trải nghiệm UI mới", exact: true });
 await expect(root).toHaveAttribute("data-ui-style", "classic");
 await openProfile(page, accountA.email);
 await page.getByRole("button", { name: "Giao diện", exact: true }).click();
 const favicon = page.locator("#app-theme-favicon");
 await expect(favicon).toHaveAttribute("href", /^data:image\/svg\+xml,/);
 const initialIcon = await favicon.getAttribute("href");
 await page.getByRole("button", { name: "Ngọc bích", exact: true }).click();
 await expect(root).toHaveAttribute("data-palette", "jade");
 await expect.poll(() => favicon.getAttribute("href")).not.toBe(initialIcon);
 await expect(styleSwitch).not.toBeChecked();
 await styleSwitch.click();
 await expect(root).toHaveAttribute("data-ui-style", "tactile");
 const navigation = page.getByRole("navigation", { name: "Điều hướng chính", exact: true });
 await expect(navigation.getByRole("link", { name: "Trang chủ", exact: true })).toBeVisible();
 await expect(page.getByRole("navigation", { name: "Điều hướng nhanh trên máy tính" })).toHaveCount(
  0,
 );

 await page.goto("/vi/settings?section=app");
 await page.reload();
 await expect(styleSwitch).toBeChecked();
 await styleSwitch.click();
 await expect(root).toHaveAttribute("data-ui-style", "classic");
 await page.reload();
 await expect(styleSwitch).not.toBeChecked();
 await expect(root).toHaveAttribute("data-ui-style", "classic");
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

test.describe("retired offline study", () => {
 test.use({ serviceWorkers: "allow" });

 test("opens Studio and textbooks online after retiring offline study", async ({ page }) => {
  for (const locale of ["vi", "en", "zh-CN"]) {
   const guest = await page.request.get(`/${locale}/offline`, { maxRedirects: 0 });
   expect(guest.status()).toBe(307);
   expect(new URL(guest.headers()["location"], baseURL).pathname).toBe(`/${locale}/login`);
  }

  await login(page, accountA);
  for (const locale of ["vi", "en", "zh-CN"]) {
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
   const pageResponse = await page.goto(`/vi/hsk/${book.path}?lesson=1&tab=text`);
   expect(pageResponse?.status()).toBe(200);
   await expect(page.getByRole("tab", { selected: true }).first()).toBeVisible();
   const lessonResponse = await page.request.get(`/api/hanzihome/textbooks/${book.key}/lessons/1`);
   expect(lessonResponse.status()).toBe(200);
  }

  expect(
   await page.evaluate(async () => (await navigator.serviceWorker.getRegistrations()).length),
  ).toBe(0);
  expect(await page.evaluate(() => caches.keys())).not.toContain("hanzihome-textbook-lessons");
 });

 test("retires the legacy worker on the same origin without deleting Notes PDFs", async ({
  page,
 }) => {
  const retirementScript = await readFile("public/sw.js");
  let retiring = false;
  const server = createServer((request, response) => {
   if (request.url === "/sw.js") {
    response.setHeader("Content-Type", "application/javascript");
    response.setHeader("Cache-Control", "no-store");
    response.end(
     retiring
      ? retirementScript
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
    retiring = true;
    await page.evaluate(async () => {
     const registration = await navigator.serviceWorker.getRegistration("/");
     if (!registration) throw new Error("Missing legacy worker");
     await registration.update();
    });
    await expect
     .poll(() =>
      page.evaluate(async () => (await navigator.serviceWorker.getRegistrations()).length),
     )
     .toBe(0);

    expect((await oldTab.reload())?.status()).toBe(404);
    await expect(oldTab.getByText("Route removed")).toBeVisible();
    await page.reload();
    await expect(page.getByText("Online app")).toBeVisible();
    expect(await page.evaluate(() => navigator.serviceWorker.controller)).toBeNull();
    expect((await page.evaluate(() => caches.keys())).sort()).toEqual([
     "hanzihome-note-pdfs-v1",
     "unrelated-cache",
    ]);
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

test("retains failed PDF strokes and persists the retried snapshot across reload and page switches", async ({
 page,
}) => {
 const admin = createAdminClient();
 const { data: users, error: usersError } = await admin.auth.admin.listUsers({
  page: 1,
  perPage: 1_000,
 });
 if (usersError) throw usersError;
 const user = users.users.find((candidate) => candidate.email === accountB.email);
 if (!user) throw new Error(`Fixture user ${accountB.email} is missing`);
 const assetId = "hanzihome-studio-asset:public/resources/hanyu-series-reading-book-1.pdf";
 const { error: resetError } = await admin
  .from("hanzihome_pdf_annotations")
  .delete()
  .eq("user_id", user.id)
  .eq("asset_id", assetId)
  .in("page_number", [21, 25]);
 if (resetError) throw resetError;

 await login(page, accountB);
 const loaded = page.waitForResponse(
  (response) =>
   response.url().includes("/api/reading/pdf/annotations?") &&
   response.request().method() === "GET",
 );
 await page.goto("/vi/reader?surface=pdf");
 expect((await loaded).ok()).toBe(true);
 const layer = page.getByRole("img", { name: "Lớp ghi chú PDF", exact: true });
 const paths = layer.locator("path");
 await expect(paths).toHaveCount(0);
 await page.getByRole("button", { name: "Bút vẽ", exact: true }).click();
 await layer.scrollIntoViewIfNeeded();
 const canvas = await layer.boundingBox();
 if (!canvas) throw new Error("PDF annotation canvas is missing");
 await page.route("**/api/reading/pdf/annotations", async (route) => {
  if (route.request().method() === "PUT") {
   await route.fulfill({ status: 503, json: { error: "Controlled PDF save failure" } });
  } else {
   await route.continue();
  }
 });
 const startX = canvas.x + canvas.width / 4;
 const startY = Math.max(canvas.y, 120) + 40;
 await page.mouse.move(startX, startY);
 await page.mouse.down();
 await page.mouse.move(startX + 100, startY + 40, { steps: 10 });
 await page.mouse.up();
 const unsaved = page.getByText(
  "Chưa lưu được ghi chú PDF. Nét vẽ vẫn còn trong phiên này; hãy thử lưu lại.",
  { exact: true },
 );
 await expect(unsaved).toBeVisible();
 await expect(paths).toHaveCount(1);
 await page.getByRole("button", { name: "Hoàn tác", exact: true }).click();
 await expect(paths).toHaveCount(0);
 await page.getByRole("button", { name: "Làm lại", exact: true }).click();
 await expect(paths).toHaveCount(1);
 const intendedPath = await paths.getAttribute("d");
 if (!intendedPath) throw new Error("PDF stroke has no path");

 await page.unroute("**/api/reading/pdf/annotations");
 const acknowledgements: Promise<ReturnType<typeof annotationResponseSchema.parse>>[] = [];
 page.on("response", (response) => {
  if (
   response.url().endsWith("/api/reading/pdf/annotations") &&
   response.request().method() === "PUT" &&
   response.ok()
  ) {
   acknowledgements.push(response.json().then((value) => annotationResponseSchema.parse(value)));
  }
 });
 const acknowledged = page.waitForResponse(
  (response) =>
   response.url().endsWith("/api/reading/pdf/annotations") &&
   response.request().method() === "PUT" &&
   response.ok() &&
   annotationPayloadSchema.parse(response.request().postDataJSON()).payload.strokes.length === 1,
 );
 await page.getByRole("button", { name: "Thử lại", exact: true }).click();
 expect((await acknowledged).ok()).toBe(true);
 await expect(unsaved).toBeHidden();
 const acknowledgedRow = (await Promise.all(acknowledgements)).at(-1)?.annotation;
 if (!acknowledgedRow) throw new Error("PDF save has no acknowledged row");
 const { data: saved, error: savedError } = await admin
  .from("hanzihome_pdf_annotations")
  .select("revision, payload")
  .eq("user_id", user.id)
  .eq("asset_id", assetId)
  .eq("page_number", 21)
  .single();
 if (savedError) throw savedError;
 const payload = pdfAnnotationPayloadSchema.parse(saved.payload);
 expect(saved.revision).toBe(acknowledgedRow.revision);
 expect(payload).toEqual(acknowledgedRow.payload);
 expect(payload.strokes).toHaveLength(1);
 expect(payload.strokes[0]?.points.length).toBeGreaterThan(1);
 const savedStroke = payload.strokes[0];
 if (!savedStroke) throw new Error("PDF save has no stroke");
 expect(pdfStrokePath(savedStroke)).toBe(intendedPath);
 await page.reload();
 await expect(paths).toHaveCount(1);
 await expect(paths).toHaveAttribute("d", intendedPath);
 await page.getByRole("button", { name: "Quyển 1 · trang 25", exact: true }).click();
 await expect(paths).toHaveCount(0);
 await expect(page.getByRole("button", { name: "Hoàn tác", exact: true })).toBeDisabled();
 await page.getByRole("button", { name: "Quyển 1 · trang 21", exact: true }).click();
 await expect(paths).toHaveCount(1);
 await expect(paths).toHaveAttribute("d", intendedPath);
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
  await expect(page.getByRole("main").getByTitle("Đã lưu", { exact: true })).toBeVisible();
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
