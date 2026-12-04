import { createHash } from "node:crypto";
import { readFileSync } from "node:fs";
import { afterEach, describe, expect, it, vi } from "vitest";
import { createTranslator } from "next-intl";

import { appLocales, type AppLocale } from "@/i18n/config";
import { loadAppMessages } from "@/i18n/messages";
import { generateMetadata, generateStaticParams } from "./layout";

vi.mock("next-intl/server", () => ({
 getTranslations: async ({ locale }: { locale: AppLocale }) =>
  createTranslator({ locale, messages: await loadAppMessages(locale), namespace: "Home.page" }),
}));
vi.mock("@/components/layout/runtime/AppToaster", () => ({ AppToaster: vi.fn() }));
vi.mock("@/components/layout/runtime/PwaServiceWorkerRetirement", () => ({
 PwaServiceWorkerRetirement: vi.fn(),
}));
vi.mock("@/components/layout/theme/ThemeProvider", () => ({ ThemeProvider: vi.fn() }));
vi.mock("@/components/providers/QueryProvider", () => ({ QueryProvider: vi.fn() }));
vi.mock("@/components/ui/overlays/tooltip", () => ({ TooltipProvider: vi.fn() }));
vi.mock("@/features/dictionary/components/VocabInspectorProvider", () => ({
 VocabInspectorProvider: vi.fn(),
}));
vi.mock("@/features/hanzihome/components/layout/AutoSyncReconnectBridge", () => ({
 AutoSyncReconnectBridge: vi.fn(),
}));
vi.mock("@/features/speech/MandarinTtsProvider", () => ({ MandarinTtsProvider: vi.fn() }));

describe("LocaleLayout static params", () => {
 afterEach(() => {
  vi.unstubAllEnvs();
 });

 it("renders locale params on demand during development", () => {
  vi.stubEnv("NODE_ENV", "development");

  expect(generateStaticParams()).toEqual([]);
 });

 it("preserves every locale for production prerendering", () => {
  vi.stubEnv("NODE_ENV", "production");

  expect(generateStaticParams()).toEqual(appLocales.map((locale) => ({ locale })));
 });

 it.each(appLocales)("uses the localized learning home as the %s tab title", async (locale) => {
  const metadata = await generateMetadata({ params: Promise.resolve({ locale }), children: null });
  const messages = await loadAppMessages(locale);
  expect(metadata.title).toBe(messages.Home.page.title);
 });

 it("refreshes browser icon URLs when the brand asset changes", async () => {
  const metadata = await generateMetadata({
   params: Promise.resolve({ locale: "vi" }),
   children: null,
  });
  const favicon = readFileSync(new URL("../../../public/favicon.svg", import.meta.url));
  const revision = createHash("sha256").update(favicon).digest("hex").slice(0, 8);
  const iconUrl = `/favicon.svg?v=${revision}`;

  expect(metadata.icons).toEqual({
   icon: [
    { url: iconUrl, type: "image/svg+xml", sizes: "any" },
    { url: "/icon/32.png", type: "image/png", sizes: "32x32" },
   ],
   shortcut: iconUrl,
   apple: { url: "/apple-icon/180.png", type: "image/png", sizes: "180x180" },
  });
 });
});
