import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { NextIntlClientProvider } from "next-intl";
import type { ComponentProps } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it, vi } from "vitest";

import { ThemeProvider } from "@/components/layout/theme/ThemeProvider";
import type { AppLocale } from "@/i18n/config";
import { loadAppMessages } from "@/i18n/messages";

vi.mock("@/i18n/navigation", () => ({
 Link: ({
  children,
  href,
  className,
  "aria-current": ariaCurrent,
 }: Pick<ComponentProps<"a">, "children" | "href" | "className" | "aria-current">) => (
  <a href={href} className={className} aria-current={ariaCurrent}>
   {children}
  </a>
 ),
 useRouter: () => ({ push: vi.fn() }),
}));

import { resolveSettingsSection, SettingsPageContent } from "./SettingsPageContent";

const managementLocaleCases = [
 {
  locale: "vi",
  tab: "Quản trị",
  title: "Dữ liệu và tích hợp",
  dataQuality: "Chất lượng dữ liệu",
  api: "API & tích hợp",
 },
] satisfies ReadonlyArray<{
 locale: AppLocale;
 tab: string;
 title: string;
 dataQuality: string;
 api: string;
}>;

const voiceStudioLocaleCases = [
 {
  locale: "vi",
  label: "Giọng đọc",
  description: "Soạn nội dung, nghe thử, quản lý audio đã lưu và xuất MP3 trong workspace riêng.",
 },
] satisfies ReadonlyArray<{
 locale: AppLocale;
 label: string;
 description: string;
}>;

describe("resolveSettingsSection", () => {
 it("keeps supported Settings hub sections addressable", () => {
  expect(resolveSettingsSection("app", false)).toBe("app");
  expect(resolveSettingsSection("account", false)).toBe("account");
  expect(resolveSettingsSection("reading", false)).toBe("reading");
  expect(resolveSettingsSection("ai", false)).toBe("ai");
  expect(resolveSettingsSection("management", true)).toBe("management");
 });

 it("uses the app section for missing or invalid URL values", () => {
  expect(resolveSettingsSection(undefined, false)).toBe("app");
  expect(resolveSettingsSection("unknown", false)).toBe("app");
 });

 it("does not expose the management section without content capability", () => {
  expect(resolveSettingsSection("management", false)).toBe("app");
 });

 it.each(managementLocaleCases)(
  "renders the localized management destinations for $locale",
  async ({ locale, tab, title, dataQuality, api }) => {
   const messages = await loadAppMessages(locale);
   const markup = renderToStaticMarkup(
    <NextIntlClientProvider locale={locale} messages={messages} timeZone="Asia/Ho_Chi_Minh">
     <SettingsPageContent
      sectionValue="management"
      canManageContent
      readingSettings={null}
      dailyReadingSettings={null}
     />
    </NextIntlClientProvider>,
   );

   expect(markup).toContain(tab);
   expect(markup).toContain(title);
   expect(markup).toContain(dataQuality);
   expect(markup).toContain(api.replaceAll("&", "&amp;"));
   expect(markup).toContain('href="/data-quality"');
   expect(markup).toContain('href="/api-docs"');
   expect(markup).not.toContain("Settings.management.");
   expect(markup).not.toContain("Shell.navigation.items.");
  },
 );

 it.each(voiceStudioLocaleCases)(
  "renders the localized voice studio destination in Reading settings for $locale",
  async ({ locale, label, description }) => {
   const messages = await loadAppMessages(locale);
   const markup = renderToStaticMarkup(
    <NextIntlClientProvider locale={locale} messages={messages} timeZone="Asia/Ho_Chi_Minh">
     <SettingsPageContent
      sectionValue="reading"
      canManageContent={false}
      readingSettings={null}
      dailyReadingSettings={null}
     />
    </NextIntlClientProvider>,
   );

   expect(markup).toContain(label);
   expect(markup).toContain(description);
   expect(markup).toContain('href="/tts"');
   expect(markup).not.toContain("Settings.voiceStudio.");
   expect(markup).not.toContain("Shell.navigation.items.");
  },
 );
});

it("keeps the initial switch markup stable before client hydration", async () => {
 const messages = await loadAppMessages("vi");
 const markup = renderToStaticMarkup(
  <NextIntlClientProvider locale="vi" messages={messages} timeZone="Asia/Ho_Chi_Minh">
   <ThemeProvider>
    <SettingsPageContent
     sectionValue="app"
     canManageContent={false}
     readingSettings={null}
     dailyReadingSettings={null}
    />
   </ThemeProvider>
  </NextIntlClientProvider>,
 );

 expect(markup).toMatch(/<button[^>]*aria-checked="false"[^>]*id="focus-mode"/);
});

async function renderSettings(props: { sectionValue?: string; aiPanelValue?: string }) {
 const messages = await loadAppMessages("vi");
 return renderToStaticMarkup(
  <NextIntlClientProvider locale="vi" messages={messages} timeZone="Asia/Ho_Chi_Minh">
   <QueryClientProvider client={new QueryClient()}>
    <ThemeProvider>
     <SettingsPageContent
      sectionValue={props.sectionValue}
      aiPanelValue={props.aiPanelValue}
      canManageContent={false}
      readingSettings={null}
      dailyReadingSettings={<p>daily-reading-panel</p>}
     />
    </ThemeProvider>
   </QueryClientProvider>
  </NextIntlClientProvider>,
 );
}

describe("Settings navigation", () => {
 it("shows the section list on narrow screens until a section is chosen", async () => {
  const phoneList = /<nav[^>]*class="[^"]*\bmd:hidden\b[^"]*"[^>]*>([\s\S]*?)<\/nav>/;
  const index = await renderSettings({});
  expect(index.match(phoneList)?.[1]).toContain('href="/settings?section=account"');
  expect(index.match(phoneList)?.[1]).not.toContain("aria-current");

  const account = await renderSettings({ sectionValue: "account" });
  expect(account).not.toMatch(phoneList);
  expect(account).toMatch(/<a href="\/settings"[^>]*>[\s\S]*?Tất cả cài đặt/);
  expect(account).toContain("Đăng xuất thiết bị khác");
 });

 it("marks one current destination and keeps AI panel links addressable", async () => {
  const markup = await renderSettings({ sectionValue: "ai", aiPanelValue: "daily-reading" });

  expect(markup.match(/aria-current="page"/g)).toHaveLength(1);
  expect(markup).toMatch(
   /<a href="\/settings\?section=ai&amp;panel=daily-reading"[^>]*aria-current="page"/,
  );
  expect(markup).toContain("daily-reading-panel");
  expect(markup).not.toContain("section=management");
 });
});
