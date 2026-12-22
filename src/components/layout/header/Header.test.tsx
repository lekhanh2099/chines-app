import type { ComponentProps } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { NextIntlClientProvider } from "next-intl";
import { afterEach, expect, it, vi } from "vitest";

import { loadAppMessages } from "@/i18n/messages";
import { readingFocusStore } from "@/stores/shell/reading-focus-store";

import { navigationItems } from "../navigation/navigation-config";
import { Header } from "./Header";

const route = vi.hoisted(() => ({ pathname: "/" }));

vi.mock("next/navigation", () => ({
 usePathname: () => route.pathname,
 useSearchParams: () => new URLSearchParams(),
}));
vi.mock("@/i18n/navigation", () => ({
 Link: ({ children, ...props }: ComponentProps<"a">) => <a {...props}>{children}</a>,
 usePathname: () => route.pathname,
 useRouter: () => ({ replace: vi.fn() }),
}));
vi.mock("./NotificationBell", () => ({ NotificationBell: () => null }));
vi.mock("../navigation/FocusModeRouteGuard", () => ({ FocusModeRouteGuard: () => null }));

afterEach(() => {
 route.pathname = "/";
 readingFocusStore.actions.setEnabled(false);
 readingFocusStore.actions.release("lesson");
});

it("offers search only while reading focus hides the sidebar that owns it", async () => {
 const messages = await loadAppMessages("vi");
 const render = () =>
  renderToStaticMarkup(
   <NextIntlClientProvider locale="vi" messages={messages} timeZone="Asia/Ho_Chi_Minh">
    <Header />
   </NextIntlClientProvider>,
  );
 const searchButton = `aria-label="${messages.Shell.header.openSearch}"`;

 expect(render()).not.toContain(searchButton);

 readingFocusStore.actions.setEnabled(true);
 readingFocusStore.actions.claim("lesson");
 expect(render()).toContain(searchButton);
});

it("titles every sidebar destination and its child pages in the header", async () => {
 const messages = await loadAppMessages("vi");
 const paths = [
  ...Object.values(navigationItems).map((item) => item.href),
  "/tts",
  "/data-quality",
  "/api-docs",
  "/humanities/poetry",
  "/humanities/history",
  "/more",
  "/more/account",
 ];

 for (const pathname of paths) {
  route.pathname = pathname;
  const markup = renderToStaticMarkup(
   <NextIntlClientProvider locale="vi" messages={messages} timeZone="Asia/Ho_Chi_Minh">
    <Header />
   </NextIntlClientProvider>,
  );
  expect(markup, pathname).toContain('aria-current="page"');
 }
});
