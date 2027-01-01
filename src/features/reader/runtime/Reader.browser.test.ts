import { chromium, expect as browserExpect } from "@playwright/test";
import { fileURLToPath } from "node:url";
import { createServer } from "vite";
import { expect, it } from "vitest";

import type { ReaderBrowserHarness } from "./Reader.browser.fixture";
import type { AppLocale } from "@/i18n/config";
import { loadAppMessages } from "@/i18n/messages";

it.runIf(process.env.READER_BROWSER_TEST === "1")(
 "renders grouped ruby and routes a later syllable to its own review target",
 async () => {
  const server = await createServer({
   configFile: false,
   cacheDir: "node_modules/.vite/reader-browser",
   optimizeDeps: { entries: ["src/features/reader/runtime/Reader.browser.fixture.tsx"] },
   resolve: {
    alias: [
     ...[
      "@/features/hanzihome/annotations/LessonAnnotationProvider",
      "@/features/speech/MandarinTtsProvider",
     ].map((find) => ({
      find,
      replacement: fileURLToPath(new URL("./Reader.browser.fixture.tsx", import.meta.url)),
     })),
     { find: "@", replacement: fileURLToPath(new URL("../../../", import.meta.url)) },
    ],
   },
   esbuild: { jsx: "automatic" },
   server: { host: "127.0.0.1", port: 0 },
   plugins: [
    {
     name: "reader-grouped-ruby-test-page",
     configureServer(instance) {
      instance.middlewares.use("/reader-grouped-ruby-test", async (_request, response) => {
       response.setHeader("Content-Type", "text/html");
       response.end(
        await instance.transformIndexHtml(
         "/reader-grouped-ruby-test",
         '<!doctype html><html><head><meta name="viewport" content="width=device-width,initial-scale=1"></head><body><script type="module" src="/src/features/reader/runtime/Reader.browser.fixture.tsx"></script></body></html>',
        ),
       );
      });
     },
    },
   ],
  });
  await server.listen();
  try {
   const url = server.resolvedUrls?.local[0];
   if (!url) throw new Error("Reader grouped-ruby fixture server did not start");
   const browser = await chromium.launch({ headless: true });
   try {
    const page = await browser.newPage();
    await page.goto(`${url}reader-grouped-ruby-test`);
    await page.waitForFunction(() => Boolean(window.readerHarness));
    await page.evaluate(() => window.readerHarness.grouped());
    await browserExpect(page.locator("ruby")).toHaveCount(4);
    expect(
     await page.locator("[data-reader-source]").evaluate((source) => {
      const copy = source.cloneNode(true);
      if (!(copy instanceof HTMLElement)) return "";
      copy.querySelectorAll("rt, rp").forEach((node) => node.remove());
      return copy.textContent;
     }),
    ).toBe("他不太伤心。");
    await page.locator("[data-reader-source]").evaluate((source) => {
     const range = document.createRange();
     range.selectNodeContents(source);
     const selection = window.getSelection();
     selection?.removeAllRanges();
     selection?.addRange(range);
     source.dispatchEvent(new MouseEvent("mouseup", { bubbles: true }));
    });
    expect((await page.evaluate(() => window.readerHarness.snapshot())).lookups).toEqual([
     "他不太伤心。",
    ]);
    await page.getByRole("button", { name: "Kiểm tra pinyin chữ 心", exact: true }).click();
    expect((await page.evaluate(() => window.readerHarness.snapshot())).reviews).toEqual(["心"]);
    await page.evaluate(() => window.getSelection()?.removeAllRanges());
    await page.getByRole("button", { name: "Xem nhanh nghĩa chữ 心", exact: true }).click();
    await browserExpect(page.locator("[data-reader-meaning-peek]")).toHaveText("buồn lòng");
    await browserExpect(page.locator("[data-reader-pinyin-peek]")).toHaveCount(0);
    for (const viewport of [
     { width: 390, height: 844 },
     { width: 820, height: 1180 },
     { width: 1440, height: 900 },
    ]) {
     await page.setViewportSize(viewport);
     expect(
      await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth),
     ).toBe(true);
    }
    await page.reload();
    await page.waitForFunction(() => Boolean(window.readerHarness));
    await page.evaluate(() => window.readerHarness.grouped(true));
    await page.getByRole("button", { name: "Tùy chọn đọc & nghe", exact: true }).click();
    await page.getByRole("menuitemcheckbox", { name: "Pinyin", exact: true }).click();
    await page.keyboard.press("Escape");
    const peek = page.locator("[data-reader-pinyin-peek]");
    const meaning = page.locator("[data-reader-meaning-peek]");
    const firstGlyph = page.getByRole("button", {
     name: "Xem nhanh pinyin và nghĩa chữ 伤",
     exact: true,
    });
    const lastGlyph = page.getByRole("button", {
     name: "Xem nhanh pinyin và nghĩa chữ 心",
     exact: true,
    });
    const segment = page.locator('[data-reader-segment="grouped"]');
    await browserExpect(lastGlyph).toBeVisible();
    const originalBounds = await segment.boundingBox();
    await page.clock.install({ time: new Date("2026-12-04T00:00:00Z") });
    await page.clock.pauseAt(new Date("2026-12-04T00:00:01Z"));
    await firstGlyph.dispatchEvent("click", { detail: 1 });
    await browserExpect(peek).toHaveText("shāngxīn");
    await browserExpect(meaning).toHaveText("buồn lòng");
    await browserExpect(peek).toHaveAttribute("aria-hidden", "true");
    expect(await segment.boundingBox()).toEqual(originalBounds);
    expect((await page.evaluate(() => window.readerHarness.snapshot())).inputs).toEqual([]);
    await page.clock.runFor(2000);
    await lastGlyph.dispatchEvent("click", { detail: 1 });
    await page.clock.runFor(2999);
    await browserExpect(peek).toHaveCount(1);
    await page.clock.runFor(1);
    await browserExpect(peek).toHaveCount(0);
    await browserExpect(meaning).toHaveCount(0);
    await page.clock.resume();

    await lastGlyph.click();
    await browserExpect(peek).toHaveCount(1);
    const copied = await page.locator("[data-reader-source]").evaluate((source) => {
     const range = document.createRange();
     range.selectNodeContents(source);
     const selection = window.getSelection();
     selection?.removeAllRanges();
     selection?.addRange(range);
     source.dispatchEvent(new MouseEvent("mouseup", { bubbles: true, detail: 1 }));
     const clipboard = new DataTransfer();
     source.dispatchEvent(new ClipboardEvent("copy", { bubbles: true, clipboardData: clipboard }));
     selection?.removeAllRanges();
     return clipboard.getData("text/plain");
    });
    expect(copied).toBe("他不太伤心。");
    expect((await page.evaluate(() => window.readerHarness.snapshot())).lookups).toEqual([
     "他不太伤心。",
    ]);
    await lastGlyph.dblclick();
    await browserExpect(peek).toHaveCount(0);
    await browserExpect(meaning).toHaveCount(0);
    const afterDoubleClick = await page.evaluate(() => window.readerHarness.snapshot());
    expect(afterDoubleClick.inputs).toEqual([
     { segmentId: "grouped", text: "他不太伤心。", startOffset: 4 },
    ]);
    expect(afterDoubleClick.lookups).toEqual(["他不太伤心。"]);
    expect(await page.evaluate(() => window.getSelection()?.toString())).toBe("");

    await page.evaluate(() => window.readerHarness.grouped(true, false));
    await lastGlyph.click();
    await browserExpect(peek).toHaveText("shāngxīn");
    await browserExpect(meaning).toHaveText("buồn lòng");

    await page.evaluate(() => window.readerHarness.vocabulary());
    const vocabularyPreview = page.locator("[data-vocabulary-preview]");
    await vocabularyPreview.evaluate((element) => {
     if (element instanceof HTMLElement) {
      element.style.overflow = "hidden";
      element.style.paddingTop = "0";
      element.style.paddingBottom = "4rem";
      element.style.paddingInline = "0";
      element.style.marginInline = "auto";
      element.style.width = "7rem";
     }
    });
    const wordGlyph = page.getByRole("button", { name: "Xem nhanh pinyin chữ 传", exact: true });
    await wordGlyph.click();
    await browserExpect(peek).toHaveText("chuántǒng");
    const previewBounds = await vocabularyPreview.boundingBox();
    const wordPeek = page.locator("[data-reader-word-peek]");
    const peekBounds = await wordPeek.boundingBox();
    if (!previewBounds || !peekBounds) throw new Error("Expected both vocabulary and peek bounds");
    expect(peekBounds.y).toBeGreaterThanOrEqual(previewBounds.y);
    expect(peekBounds.y + peekBounds.height).toBeLessThanOrEqual(
     previewBounds.y + previewBounds.height,
    );
    expect(peekBounds.x).toBeGreaterThanOrEqual(previewBounds.x);
    expect(peekBounds.x + peekBounds.width).toBeLessThanOrEqual(
     previewBounds.x + previewBounds.width,
    );
    expect(
     await vocabularyPreview.evaluate((element) => element.scrollWidth <= element.clientWidth),
    ).toBe(true);
    await browserExpect(meaning).toHaveCount(0);
    expect((await page.evaluate(() => window.readerHarness.snapshot())).vocabularySpeech).toEqual(
     [],
    );
    await wordGlyph.dblclick();
    await browserExpect(peek).toHaveCount(0);
    await wordGlyph.press("Enter");
    expect((await page.evaluate(() => window.readerHarness.snapshot())).vocabularySpeech).toEqual([
     "传统",
     "传统",
    ]);

    await page.evaluate(() =>
     window.readerHarness.facade(
      [
       {
        id: "lesson-vocabulary",
        zh: "今天是大年三十。一大早她就开始忙起来。",
        vi: "Hôm nay là ba mươi Tết. Ngay từ sáng sớm cô ấy đã bắt đầu bận rộn.",
       },
      ],
      false,
      "vi",
      false,
      [
       { id: "tet", word: "大年三十", pinyin: "dànián sānshí", meaning: "ba mươi Tết" },
       { id: "early", word: "一大早", pinyin: "yīdàzǎo", meaning: "sáng sớm" },
      ],
     ),
    );
    await page.getByRole("button", { name: "Xem nhanh pinyin và nghĩa chữ 三" }).click();
    await browserExpect(meaning).toHaveText("ba mươi Tết");
    await page.getByRole("button", { name: "Xem nhanh pinyin và nghĩa chữ 早" }).click();
    await browserExpect(meaning).toHaveText("sáng sớm");
    const peekSelection = await wordPeek.evaluate(async (element) => {
     const selection = element.ownerDocument.getSelection();
     const range = element.ownerDocument.createRange();
     range.selectNodeContents(element);
     const selectionChanged = new Promise<void>((resolve) => {
      element.ownerDocument.addEventListener("selectionchange", () => resolve(), { once: true });
     });
     selection?.removeAllRanges();
     selection?.addRange(range);
     await selectionChanged;
     const copy = new ClipboardEvent("copy", {
      bubbles: true,
      cancelable: true,
      clipboardData: new DataTransfer(),
     });
     element.dispatchEvent(copy);
     return { text: selection?.toString(), prevented: copy.defaultPrevented };
    });
    expect(peekSelection.text).toContain("sáng sớm");
    expect(peekSelection.prevented).toBe(false);
    await page.clock.fastForward(3200);
    await browserExpect(meaning).toHaveText("sáng sớm");
    await page.evaluate(() => window.getSelection()?.removeAllRanges());
    await page.getByRole("button", { name: "Xem nhanh pinyin chữ 今" }).click();
    await browserExpect(meaning).toHaveCount(0);
   } finally {
    await browser.close();
   }
  } finally {
   await server.close();
  }
 },
 60_000,
);

it.runIf(process.env.READER_BROWSER_TEST === "1")(
 "mounts isolated Reader with StrictMode and real DOM subscriptions",
 async () => {
  const server = await createServer({
   configFile: false,
   cacheDir: "node_modules/.vite/reader-browser",
   optimizeDeps: { entries: ["src/features/reader/runtime/Reader.browser.fixture.tsx"] },
   resolve: {
    alias: [
     ...[
      "@/features/hanzihome/annotations/LessonAnnotationProvider",
      "@/features/speech/MandarinTtsProvider",
     ].map((find) => ({
      find,
      replacement: fileURLToPath(new URL("./Reader.browser.fixture.tsx", import.meta.url)),
     })),
     { find: "@", replacement: fileURLToPath(new URL("../../../", import.meta.url)) },
    ],
   },
   esbuild: { jsx: "automatic" },
   server: { host: "127.0.0.1", port: 0 },
   plugins: [
    {
     name: "reader-test-page",
     configureServer(instance) {
      instance.middlewares.use("/reader-test", async (_request, response) => {
       response.setHeader("Content-Type", "text/html");
       response.end(
        await instance.transformIndexHtml(
         "/reader-test",
         '<!doctype html><html><head><meta name="viewport" content="width=device-width,initial-scale=1"></head><body><script type="module" src="/src/features/reader/runtime/Reader.browser.fixture.tsx"></script></body></html>',
        ),
       );
      });
     },
    },
   ],
  });
  await server.listen();
  try {
   const url = server.resolvedUrls?.local[0];
   if (!url) throw new Error("Reader fixture server did not start");
   const browser = await chromium.launch({ headless: true });
   try {
    const page = await browser.newPage();
    const errors: string[] = [];
    page.on("pageerror", (error) => errors.push(error.message));
    await page.goto(`${url}reader-test`);
    await page.waitForFunction(() => Boolean(window.readerHarness));
    expect(await page.evaluate(() => window.readerHarness.rubySelection())).toEqual({
     text: "你好",
     start: 0,
     end: 2,
    });
    expect(await page.evaluate(() => window.readerHarness.pinyinSelection())).toEqual({
     copied: "nǐ hǎo",
     capturedHanzi: null,
     baseSelectable: "none",
     pinyinSelectable: "text",
     activeAfterPressElsewhere: false,
    });
    await page.evaluate(() => window.readerHarness.mount());
    await browserExpect(page.locator("[data-probe]")).toHaveCount(3);
    const initial: ReturnType<ReaderBrowserHarness["snapshot"]> = await page.evaluate(() =>
     window.readerHarness.snapshot(),
    );
    await page.evaluate(() => window.readerHarness.select("b"));
    await browserExpect(page.locator('[data-probe="b"]')).toHaveAttribute("data-active", "true");
    const selected = await page.evaluate(() => window.readerHarness.snapshot());
    expect(selected.counts.c).toBe(initial.counts.c);
    expect(selected.counts.a).toBeGreaterThan(initial.counts.a ?? 0);
    expect(selected.counts.b).toBeGreaterThan(initial.counts.b ?? 0);
    await page.evaluate(() => window.readerHarness.play());
    await page.evaluate(() => window.readerHarness.progress(0, 0.4));
    await browserExpect(page.locator('[data-probe="b"]')).toHaveAttribute("data-progress", "0.4");
    const progressed = await page.evaluate(() => window.readerHarness.snapshot());
    expect(progressed.counts.a).toBe(selected.counts.a);
    expect(progressed.counts.c).toBe(selected.counts.c);
    await page.evaluate(() => window.readerHarness.mount(true));
    await page.waitForFunction(() => window.readerHarness.snapshot().stops.first === 1);
    await page.evaluate(() => window.readerHarness.play());
    await page.evaluate(() => window.readerHarness.finish(0));
    expect((await page.evaluate(() => window.readerHarness.snapshot())).pending).toBe(2);
    await page.evaluate(() => window.readerHarness.unmount());
    const ended = await page.evaluate(() => window.readerHarness.snapshot());
    expect(ended.stops).toEqual({ first: 1, second: 1 });
    expect(ended.state?.playback.status).toBe("idle");
    await page.reload();
    await page.waitForFunction(() => Boolean(window.readerHarness));
    await page.evaluate(() => window.readerHarness.mount());
    await browserExpect(page.locator("[data-probe]")).toHaveCount(3);
    await page.evaluate(() => window.readerHarness.play());
    await page.evaluate(() => window.readerHarness.replaceContent([{ id: "new", zh: "新内容。" }]));
    await browserExpect(page.locator('[data-probe="new"]')).toHaveText("新内容。");
    const replaced = await page.evaluate(() => window.readerHarness.snapshot());
    expect(replaced.stops.first).toBe(1);
    expect(replaced.state?.navigation.activeSegmentId).toBe("new");
    await page.evaluate(() => window.readerHarness.finish(0));
    expect((await page.evaluate(() => window.readerHarness.snapshot())).pending).toBe(1);
    for (const viewport of [
     { width: 390, height: 844 },
     { width: 820, height: 1180 },
     { width: 1440, height: 900 },
    ]) {
     await page.reload();
     await page.setViewportSize(viewport);
     await page.waitForFunction(() => Boolean(window.readerHarness));
     await page.evaluate(() => window.readerHarness.facade("你好。"));
     await browserExpect(page.locator("[data-reader-source]")).toHaveText("你好。");
     await page.evaluate(() =>
      window.readerHarness.facade({
       id: "article",
       language: "zh-CN",
       source: { kind: "article", sourceId: "article" },
       title: "朋友",
       sections: [{ id: "dialogue", title: "对话", segmentIds: ["turn"] }],
       segments: [
        {
         id: "turn",
         sectionId: "dialogue",
         kind: "dialogue-turn",
         zh: "你好。",
         speaker: { id: "speaker", label: "小明" },
        },
       ],
       metadata: [],
       capabilities: [],
      }),
     );
     await browserExpect(page.locator('[data-edit-section="dialogue"]')).toBeVisible();
     await browserExpect(page.locator('[data-edit-segment="turn"]')).toContainText("小明");
     await page.evaluate(() =>
      window.readerHarness.facade(
       Array.from({ length: 100 }, (_, index) => ({
        id: `segment-${index}`,
        zh: "你好，中国。",
        pinyin: "nǐ hǎo, zhōng guó",
        vi: "Xin chào, Trung Quốc.",
       })),
      ),
     );
     await browserExpect(page.locator("[data-reader-segment]")).toHaveCount(100);
     await page.getByRole("button", { name: "Tùy chọn đọc & nghe", exact: true }).click();
     await page.getByRole("menuitemcheckbox", { name: "Pinyin", exact: true }).click();
     await browserExpect(page.locator('[lang="zh-Latn-pinyin"]')).toHaveCount(0);
     await page.keyboard.press("Escape");
     await page.getByRole("button", { name: "Đoạn sau", exact: true }).click();
     await browserExpect(page.locator('[data-reader-segment="segment-1"]')).toHaveAttribute(
      "data-active",
      "true",
     );
     await browserExpect(page.locator("[data-workspace-active]")).toHaveAttribute(
      "data-workspace-active",
      "segment-1",
     );
     const messages = await loadAppMessages("vi");
     const outline = page.getByRole("combobox", {
      name: messages.Reader.study.chrome.commands.openOutline,
      exact: true,
     });
     await browserExpect(outline).toHaveAttribute("aria-expanded", "false");
     expect(
      await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth),
     ).toBe(true);
    }
    await page.reload();
    await page.waitForFunction(() => Boolean(window.readerHarness));
    await page.evaluate(() =>
     window.readerHarness.facade([{ id: "source", zh: "你好。", pinyin: "nǐ hǎo" }], true),
    );
    await browserExpect(page.locator('[data-reader-segment="source"]')).toBeVisible();
    const glyph = page.getByRole("button", { name: "Đọc từ chữ 好", exact: true });
    await glyph.focus();
    await page.keyboard.press("Enter");
    expect((await page.evaluate(() => window.readerHarness.snapshot())).inputs).toEqual([
     { segmentId: "source", text: "你好。", startOffset: 1 },
    ]);
    await page.locator("[data-reader-source]").evaluate((source) => {
     const range = document.createRange();
     range.selectNodeContents(source);
     const selection = window.getSelection();
     selection?.removeAllRanges();
     selection?.addRange(range);
     source.dispatchEvent(new MouseEvent("mouseup", { bubbles: true }));
    });
    expect((await page.evaluate(() => window.readerHarness.snapshot())).lookups).toEqual([
     "你好。",
    ]);
    const touch = await browser.newPage({
     viewport: { width: 820, height: 1180 },
     hasTouch: true,
     isMobile: true,
    });
    touch.on("pageerror", (error) => errors.push(error.message));
    const locales: AppLocale[] = ["vi"];
    for (const locale of locales) {
     const messages = await loadAppMessages(locale);
     const labels = messages.Reader.study.chrome.tools;
     await touch.goto(`${url}reader-test`);
     await touch.waitForFunction(() => Boolean(window.readerHarness));
     await touch.evaluate(
      (language) =>
       window.readerHarness.facade(
        [{ id: "tap", zh: "你好。", pinyin: "nǐ hǎo", vi: "Xin chào." }],
        false,
        language,
       ),
      locale,
     );
     const toolsButton = touch.getByRole("button", { name: labels.title, exact: true });
     await toolsButton.tap();
     await browserExpect(touch.getByRole("menu")).toHaveCount(1);
     await touch
      .getByRole("menuitem", { name: `${labels.font} / ${labels.size}`, exact: true })
      .tap();
     await browserExpect(touch.getByRole("dialog")).toHaveCount(1);
     await browserExpect(
      touch.getByRole("heading", { name: labels.font, exact: true }),
     ).toBeVisible();
     await touch.getByRole("button", { name: labels.fonts.songti, exact: true }).tap();
     await browserExpect(
      touch.getByRole("button", { name: labels.fonts.songti, exact: true }),
     ).toHaveAttribute("aria-pressed", "true");
     await touch.getByRole("button", { name: labels.sizes["3xl"], exact: true }).tap();
     await touch.getByRole("button", { name: labels.revealModes.tap, exact: true }).tap();
     await touch.keyboard.press("Escape");
     await browserExpect(toolsButton).toBeFocused();
     await toolsButton.tap();
     await browserExpect(
      touch.getByRole("menuitemcheckbox", { name: labels.pinyin, exact: true }),
     ).toBeDisabled();
     await touch.keyboard.press("Escape");
     await touch.getByRole("button", { name: labels.revealNext, exact: true }).tap();
     await browserExpect(touch.locator("[data-reader-source]")).toBeHidden();
     await browserExpect(touch.locator('[lang="zh-Latn-pinyin"]')).toHaveText("nǐ hǎo");
     await touch.getByRole("button", { name: labels.revealNext, exact: true }).tap();
     await browserExpect(touch.getByText("Xin chào.", { exact: true })).toBeVisible();
     expect(
      await touch.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth),
     ).toBe(true);
    }
    await touch.close();
    await page.reload();
    await page.waitForFunction(() => Boolean(window.readerHarness));
    await page.evaluate(async () => {
     window.readerHarness.useViewport();
     await window.readerHarness.facade(
      Array.from({ length: 30 }, (_, index) => ({
       id: `viewport-${index}`,
       zh: "你好，中国。",
      })),
     );
    });
    await browserExpect(page.locator("[data-reader-segment]")).toHaveCount(30);
    await page.evaluate(() => window.readerHarness.scrollWithDefaultOptions("viewport-20"));
    expect(await page.evaluate(() => window.scrollY)).toBe(0);
    const messages = await loadAppMessages("vi");
    await page
     .getByRole("combobox", {
      name: messages.Reader.study.chrome.commands.openOutline,
      exact: true,
     })
     .click();
    await page.getByRole("option").nth(20).click();
    await browserExpect(page.locator('[data-reader-segment="viewport-20"]')).toHaveAttribute(
     "data-active",
     "true",
    );
    await browserExpect.poll(() => page.evaluate(() => window.scrollY)).toBeGreaterThan(0);
    await browserExpect(page.locator('[data-reader-segment="viewport-20"]')).toBeInViewport();
    await page.reload();
    await page.waitForFunction(() => Boolean(window.readerHarness));
    await page.evaluate(() =>
     window.readerHarness.facade(
      [{ id: "source", zh: "你好。", pinyin: "nǐ hǎo" }],
      true,
      "vi",
      true,
     ),
    );
    await browserExpect(page.locator("ruby")).toHaveCount(1);
    const annotation = page.getByRole("button", { name: "Mở ghi chú cho 你", exact: true });
    await annotation.hover();
    await browserExpect(page.getByRole("tooltip")).toBeVisible();
    await browserExpect(page.getByRole("tooltip")).toContainText("Ghi chú dòng 1");
    await browserExpect(page.getByRole("tooltip")).toContainText("Ghi chú dòng 2");
    expect((await page.evaluate(() => window.readerHarness.snapshot())).annotationActions).toEqual(
     [],
    );
    await page.keyboard.press("Escape");
    await browserExpect(page.getByRole("tooltip")).toHaveCount(0);
    await annotation.focus();
    await browserExpect(page.getByRole("tooltip")).toBeVisible();
    await page.keyboard.press("Enter");
    expect((await page.evaluate(() => window.readerHarness.snapshot())).annotationActions).toEqual([
     "annotation",
    ]);
    await page.keyboard.press("Escape");
    await browserExpect(page.getByRole("tooltip")).toHaveCount(0);
    await page.getByRole("button", { name: "Mở ghi chú cho 。", exact: true }).hover();
    await browserExpect(page.getByRole("tooltip")).toHaveCount(0);
    await annotation.click();
    await browserExpect(page.getByRole("tooltip")).toHaveCount(0);
    await page.getByRole("button", { name: "Pinyin chữ 好 cần kiểm tra", exact: true }).click();
    expect((await page.evaluate(() => window.readerHarness.snapshot())).annotationActions).toEqual([
     "annotation",
     "annotation",
    ]);
    expect((await page.evaluate(() => window.readerHarness.snapshot())).reviews).toEqual(["好"]);
    await page.locator("[data-reader-source]").evaluate((source) => {
     const range = document.createRange();
     range.selectNodeContents(source);
     window.getSelection()?.removeAllRanges();
     window.getSelection()?.addRange(range);
     source.dispatchEvent(new MouseEvent("mouseup", { bubbles: true }));
    });
    const selectedRuby = await page.evaluate(() => window.readerHarness.snapshot());
    expect(selectedRuby.annotationActions).toEqual(["annotation", "annotation", "你好。"]);
    expect(selectedRuby.lookups).toEqual([]);
    await page.getByRole("button", { name: "Đọc từ chữ 好", exact: true }).dblclick();
    const doubleClickAfterAnnotation = await page.evaluate(() => window.readerHarness.snapshot());
    expect(doubleClickAfterAnnotation.annotationActions).toEqual(selectedRuby.annotationActions);
    expect(doubleClickAfterAnnotation.lookups).toEqual([]);
    expect(doubleClickAfterAnnotation.inputs.at(-1)?.startOffset).toBe(1);
    await page.reload();
    await page.waitForFunction(() => Boolean(window.readerHarness));
    await page.evaluate(() => window.readerHarness.pair());
    await browserExpect(page.locator("[data-reader]")).toHaveCount(2);
    const firstReader = page.locator("[data-reader]").nth(0);
    const secondReader = page.locator("[data-reader]").nth(1);
    await firstReader.getByRole("button", { name: "Hiện pinyin", exact: true }).click();
    await browserExpect(firstReader.locator('[lang="zh-Latn-pinyin"]')).toHaveCount(0);
    await browserExpect(secondReader.locator('[lang="zh-Latn-pinyin"]')).toHaveText("zài jiàn");
    await firstReader
     .locator("[data-reader-toolbar]")
     .getByRole("button", { name: "Nghe bài", exact: true })
     .click();
    await secondReader
     .locator("[data-reader-toolbar]")
     .getByRole("button", { name: "Nghe bài", exact: true })
     .click();
    await browserExpect(
     firstReader.getByRole("button", { name: "Dừng đọc", exact: true }),
    ).toHaveCount(0);
    await browserExpect(
     secondReader.getByRole("button", { name: "Dừng đọc", exact: true }),
    ).toBeEnabled();
    expect(
     (await page.evaluate(() => window.readerHarness.snapshot())).inputs.map((input) => input.text),
    ).toEqual(["你好。", "再见。"]);
    expect(errors).toEqual([]);
   } finally {
    await browser.close();
   }
  } finally {
   await server.close();
  }
 },
 60_000,
);
