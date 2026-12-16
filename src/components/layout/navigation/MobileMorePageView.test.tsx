import type { ComponentProps } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { NextIntlClientProvider } from "next-intl";
import { describe, expect, it, vi } from "vitest";

import { ThemeProvider } from "@/components/layout/theme/ThemeProvider";
import { loadAppMessages } from "@/i18n/messages";

import { MobileAccountPageView } from "./MobileAccountPageView";
import { MobileMorePageView } from "./MobileMorePageView";

vi.mock("@/i18n/navigation", () => ({
 Link: ({ children, ...props }: ComponentProps<"a">) => <a {...props}>{children}</a>,
}));

describe("MobileMorePageView", () => {
 it("renders grouped non-primary destinations, account entry and utility actions without duplicating bottom tabs", async () => {
  const messages = await loadAppMessages("vi");
  const markup = renderToStaticMarkup(
   <NextIntlClientProvider locale="vi" messages={messages} timeZone="Asia/Ho_Chi_Minh">
    <ThemeProvider>
     <MobileMorePageView canManageContent={false} />
    </ThemeProvider>
   </NextIntlClientProvider>,
  );

  expect(markup).toContain(`>${messages.Shell.morePage.title}</h1>`);
  expect(markup).toContain('href="/more/account"');
  expect(markup).toContain(
   messages.Shell.morePage.sections.studyAndReference.replaceAll("&", "&amp;"),
  );
  expect(markup).toContain(messages.Shell.morePage.sections.personal);

  for (const href of [
   "/radicals",
   "/inspector",
   "/hsk",
   "/hsk/grammar",
   "/humanities",
   "/personal-learning",
   "/notebook",
   "/settings?section=app",
  ]) {
   expect(markup).toContain(`href="${href}"`);
  }

  expect(markup).not.toContain('href="/hsk/han-thuong-mai"');
  expect(markup).not.toContain('href="/hsk/nhip-cau-han-ngu"');
  expect(markup).not.toContain('href="/hsk/doc-hieu"');
  expect(markup).not.toContain('href="/hsk/khau-ngu-tc1"');

  expect(markup).not.toContain('href="/"');
  expect(markup).not.toContain('href="/hanzihome"');
  expect(markup).not.toContain('href="/skills"');
  expect(markup).not.toContain('href="/notes"');
  expect(markup).not.toContain('href="/html-artifacts"');
  expect(markup).toContain(messages.Shell.morePage.actions.search);
  expect(markup).toContain(messages.Shell.header.darkThemeShort);
  expect(markup).toContain(messages.Shell.header.focusModeShort);
  expect(markup).toContain(messages.Common.actions.signOut);
  expect(markup).not.toContain("Shell.morePage.");
 });

 it("exposes HTML artifacts only when the learner has content management capability", async () => {
  const messages = await loadAppMessages("vi");
  const markup = renderToStaticMarkup(
   <NextIntlClientProvider locale="vi" messages={messages} timeZone="Asia/Ho_Chi_Minh">
    <ThemeProvider>
     <MobileMorePageView canManageContent />
    </ThemeProvider>
   </NextIntlClientProvider>,
  );

  expect(markup).toContain('href="/html-artifacts"');
  expect(markup).toContain(messages.Shell.navigation.items.htmlArtifacts);
 });
});

describe("MobileAccountPageView", () => {
 it("renders account details, back link to /more, settings shortcut and session controls", async () => {
  const messages = await loadAppMessages("vi");
  const markup = renderToStaticMarkup(
   <NextIntlClientProvider locale="vi" messages={messages} timeZone="Asia/Ho_Chi_Minh">
    <MobileAccountPageView />
   </NextIntlClientProvider>,
  );

  expect(markup).toContain(`>${messages.Shell.morePage.account.title}</h1>`);
  expect(markup).toContain('href="/more"');
  expect(markup).toContain('href="/settings?section=app"');
  expect(markup).toContain(messages.Shell.morePage.account.sessionsTitle);
  expect(markup).toContain(messages.Shell.morePage.account.thisDeviceBadge);
  expect(markup).toContain(messages.Common.actions.signOutOthers);
  expect(markup).toContain(messages.Common.actions.signOut);
  expect(markup).not.toContain("Shell.morePage.");
 });
});
