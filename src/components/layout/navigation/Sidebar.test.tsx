import type { ComponentProps } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { NextIntlClientProvider } from "next-intl";
import { afterEach, describe, expect, it, vi } from "vitest";

import type { AppLocale } from "@/i18n/config";
import { loadAppMessages } from "@/i18n/messages";
import { ThemeProvider } from "@/components/layout/theme/ThemeProvider";
import * as themeProvider from "@/components/layout/theme/ThemeProvider";
import { TooltipProvider } from "@/components/ui/overlays/tooltip";
import { readingFocusStore } from "@/stores/shell/reading-focus-store";
import { sidebarStore } from "@/stores/shell/sidebar-store";

import { AppLogoMark } from "./AppLogoMark";
import { BrandWordmark } from "./BrandWordmark";
import { filterNavigationGroupsForContentCapability, navigationItems } from "./navigation-config";
import { MobileBottomNavigation, shouldBlockActiveNavigation, Sidebar } from "./Sidebar";

vi.mock("next/navigation", () => ({
 useSearchParams: () => currentSearchParams,
}));

let currentPathname = "/skills";
let currentSearchParams = new URLSearchParams();

vi.mock("@/i18n/navigation", () => ({
 Link: ({ children, ...props }: ComponentProps<"a">) => <a {...props}>{children}</a>,
 usePathname: () => currentPathname,
}));

const localeCases = [
 {
  locale: "vi",
  personalGroup: "Cá nhân",
  moreCluster: "Thêm",
  dataQuality: "Chất lượng dữ liệu",
  apiDocs: "API & tích hợp",
  tts: "Giọng đọc",
 },
] satisfies ReadonlyArray<{
 locale: AppLocale;
 personalGroup: string;
 moreCluster: string;
 dataQuality: string;
 apiDocs: string;
 tts: string;
}>;

describe("Sidebar translations", () => {
 afterEach(() => {
  sidebarStore.actions.setCollapsed(false);
  currentPathname = "/skills";
  currentSearchParams = new URLSearchParams();
 });

 it.each(localeCases)(
  "renders configured navigation labels for $locale instead of message keys",
  async ({ locale, personalGroup, moreCluster, dataQuality, apiDocs, tts }) => {
   const messages = await loadAppMessages(locale);
   const markup = renderToStaticMarkup(
    <NextIntlClientProvider locale={locale} messages={messages} timeZone="Asia/Ho_Chi_Minh">
     <ThemeProvider>
      <Sidebar canManageContent />
     </ThemeProvider>
    </NextIntlClientProvider>,
   );

   expect(markup).toContain(personalGroup);
   expect(markup).toContain(moreCluster);
   expect(markup).toContain('src="/zhuo-app.svg"');
   expect(markup).toContain(`aria-label="${messages.Shell.navigation.items.home}"`);
   expect(markup).not.toContain('class="brand-mark');
   expect(markup).not.toContain('id="sidebar-section-textbooks"');
   expect(markup).not.toContain(dataQuality);
   expect(markup).not.toContain(apiDocs);
   expect(markup).not.toContain(tts);
   expect(markup).not.toContain("Shell.navigation.");

   for (const group of filterNavigationGroupsForContentCapability(true)) {
    const firstItem = group.sections.flatMap((section) => section.itemIds)[0];
    if (firstItem === undefined) throw new Error(`Empty navigation group: ${group.id}`);
    currentPathname = navigationItems[firstItem].href;
    const groupMarkup = renderToStaticMarkup(
     <NextIntlClientProvider locale={locale} messages={messages} timeZone="Asia/Ho_Chi_Minh">
      <ThemeProvider>
       <Sidebar canManageContent />
      </ThemeProvider>
     </NextIntlClientProvider>,
    );
    if (group.id !== "learning")
     expect(groupMarkup).toMatch(
      new RegExp(
       `<button(?=[^>]*aria-expanded="true")(?=[^>]*aria-controls="sidebar-group-${group.id}")`,
      ),
     );
    expect(groupMarkup).toContain(`id="sidebar-group-${group.id}"`);
    for (const section of group.sections) {
     expect(groupMarkup).toContain(`id="sidebar-section-${section.id}"`);
     for (const itemId of section.itemIds) {
      const href = navigationItems[itemId].href;
      expect(groupMarkup.split(`href="${href}"`)).toHaveLength(itemId === "home" ? 3 : 2);
     }
    }
   }
  },
 );

 it("keeps every learner route while hiding only the content-managed HTML route", async () => {
  const messages = await loadAppMessages("vi");
  const markup = renderToStaticMarkup(
   <NextIntlClientProvider locale="vi" messages={messages} timeZone="Asia/Ho_Chi_Minh">
    <ThemeProvider>
     <Sidebar canManageContent={false} />
    </ThemeProvider>
   </NextIntlClientProvider>,
  );
  const groups = filterNavigationGroupsForContentCapability(false);
  const destinationIds = groups.flatMap((group) =>
   group.sections.flatMap((section) => section.itemIds),
  );

  expect(destinationIds).not.toContain("htmlArtifacts");
  expect(markup).not.toContain(messages.Shell.navigation.items.htmlArtifacts);
  for (const group of groups) {
   const firstItem = group.sections.flatMap((section) => section.itemIds)[0];
   if (firstItem === undefined) throw new Error(`Empty navigation group: ${group.id}`);
   currentPathname = navigationItems[firstItem].href;
   const groupMarkup = renderToStaticMarkup(
    <NextIntlClientProvider locale="vi" messages={messages} timeZone="Asia/Ho_Chi_Minh">
     <ThemeProvider>
      <Sidebar canManageContent={false} />
     </ThemeProvider>
    </NextIntlClientProvider>,
   );
   expect(groupMarkup).not.toContain(messages.Shell.navigation.items.htmlArtifacts);
   for (const section of group.sections) {
    for (const itemId of section.itemIds) {
     const href = navigationItems[itemId].href;
     expect(groupMarkup.split(`href="${href}"`)).toHaveLength(itemId === "home" ? 3 : 2);
    }
   }
  }
 });

 it("keeps a named home link and the expand toggle in the collapsed rail", async () => {
  sidebarStore.actions.setCollapsed(true);
  const messages = await loadAppMessages("vi");
  const markup = renderToStaticMarkup(
   <NextIntlClientProvider locale="vi" messages={messages} timeZone="Asia/Ho_Chi_Minh">
    <ThemeProvider>
     <Sidebar canManageContent={false} />
    </ThemeProvider>
   </NextIntlClientProvider>,
  );

  expect(markup).toContain(`href="/" aria-label="${messages.Shell.navigation.items.home}"`);
  expect(markup).toContain('src="/zhuo-app.svg"');
  expect(markup).not.toContain('src="/favicon.svg"');
  expect(markup).not.toContain(">LK</div>");
  expect(markup).toContain(
   `aria-label="Mở ${messages.Shell.navigation.sidebarLabel.toLowerCase()}"`,
  );
  expect(markup).toMatch(/<button(?=[^>]*data-variant="ghost")(?=[^>]*aria-label="Mở )/);
  expect(markup).toMatch(/<a(?=[^>]*data-variant="navigationRail")(?=[^>]*aria-current="page")/);
  expect(markup).toContain(`aria-label="${messages.Shell.navigation.sections.hskReading}"`);
  expect(markup).toContain(`aria-label="${messages.Shell.navigation.sections.learningMore}"`);
  expect(markup).toContain(`aria-label="${messages.Shell.navigation.groups.personal}"`);
  // Prevent layout-thrashing width transitions and header height jumps on collapse.
  const asideTag = markup.match(/<aside[^>]*>/)?.[0] ?? "";
  expect(asideTag).not.toContain("transition-all");
  expect(markup).toContain("flex h-14 shrink-0 items-center border-b border-border-subtle");
 });

 it.each([
  "/hsk/han-thuong-mai",
  "/hsk/nhip-cau-han-ngu",
  "/hsk/doc-hieu",
  "/hsk/khau-ngu-tc1",
  "/textbooks/hanyu-q2-shang",
 ])("activates the unified lessons entry for %s", async (pathname) => {
  currentPathname = pathname;
  const messages = await loadAppMessages("vi");
  const markup = renderToStaticMarkup(
   <NextIntlClientProvider locale="vi" messages={messages} timeZone="Asia/Ho_Chi_Minh">
    <ThemeProvider>
     <Sidebar canManageContent={false} />
    </ThemeProvider>
   </NextIntlClientProvider>,
  );
  const activeLinks = markup.match(/<a[^>]*aria-current="page"[^>]*>/g) ?? [];

  expect(activeLinks).toHaveLength(1);
  expect(activeLinks[0]).toContain('href="/hanzihome"');
  expect(activeLinks[0]).not.toContain('href="/hsk"');
  expect(markup).not.toContain('id="sidebar-section-textbooks"');
  expect(markup).toMatch(
   /<button(?=[^>]*aria-expanded="false")(?=[^>]*aria-controls="sidebar-section-hsk-reading")/,
  );
  expect(markup).not.toContain(messages.Shell.search.quickAccess);
  currentPathname = "/skills";
 });

 it.each(["/hsk/han-thuong-mai", "/hsk/nhip-cau-han-ngu", "/hsk/doc-hieu", "/hsk/khau-ngu-tc1"])(
  "keeps the mobile lesson entry active for %s",
  async (pathname) => {
   currentPathname = pathname;
   const messages = await loadAppMessages("vi");
   const markup = renderToStaticMarkup(
    <NextIntlClientProvider locale="vi" messages={messages} timeZone="Asia/Ho_Chi_Minh">
     <ThemeProvider>
      <MobileBottomNavigation />
     </ThemeProvider>
    </NextIntlClientProvider>,
   );
   const activeLinks = markup.match(/<a[^>]*aria-current="page"[^>]*>/g) ?? [];

   expect(activeLinks).toHaveLength(1);
   expect(activeLinks[0]).toContain('href="/hanzihome"');
   currentPathname = "/skills";
  },
 );

 it.each(localeCases)("shows five labeled mobile destinations for $locale", async ({ locale }) => {
  currentPathname = "/";
  const messages = await loadAppMessages(locale);
  const markup = renderToStaticMarkup(
   <NextIntlClientProvider locale={locale} messages={messages} timeZone="Asia/Ho_Chi_Minh">
    <ThemeProvider>
     <MobileBottomNavigation />
    </ThemeProvider>
   </NextIntlClientProvider>,
  );

  for (const label of Object.values(messages.Shell.navigation.mobileItems)) {
   expect(markup).toContain(`>${label}</span>`);
  }
  expect(markup).toContain(`>${messages.Shell.navigation.more}</span>`);
  expect(markup).toContain('href="/more"');
  expect(markup).toContain("h-[calc(var(--bottom-nav-height)+env(safe-area-inset-bottom))]");
  expect(markup.match(/data-size="icon"/g)).toHaveLength(5);
  expect(markup.match(/aria-current="page"/g)).toHaveLength(1);
  expect(markup.match(/data-variant="navigationRail"/g)).toHaveLength(5);
  expect(markup).not.toContain("app-active-item");
 });

 it("marks the More bottom link as current on /more and active on secondary routes", async () => {
  const messages = await loadAppMessages("vi");

  currentPathname = "/more";
  const moreMarkup = renderToStaticMarkup(
   <NextIntlClientProvider locale="vi" messages={messages} timeZone="Asia/Ho_Chi_Minh">
    <ThemeProvider>
     <MobileBottomNavigation />
    </ThemeProvider>
   </NextIntlClientProvider>,
  );
  const moreCurrentLinks = moreMarkup.match(/<a[^>]*aria-current="page"[^>]*>/g) ?? [];
  expect(moreCurrentLinks).toHaveLength(1);
  expect(moreCurrentLinks[0]).toContain('href="/more"');

  currentPathname = "/more/account";
  const accountMarkup = renderToStaticMarkup(
   <NextIntlClientProvider locale="vi" messages={messages} timeZone="Asia/Ho_Chi_Minh">
    <ThemeProvider>
     <MobileBottomNavigation />
    </ThemeProvider>
   </NextIntlClientProvider>,
  );
  expect(accountMarkup.match(/<a[^>]*aria-current="page"[^>]*>/g) ?? []).toHaveLength(0);
  expect(accountMarkup).toMatch(/<a(?=[^>]*href="\/more")(?=[^>]*data-active="true")/);

  currentPathname = "/skills";
 });

 it("keeps the lesson library active inside a catalog lesson workspace", async () => {
  currentPathname = "/hanzihome";
  currentSearchParams = new URLSearchParams("courseId=hanyu&bookId=book-1&lesson=2&module=grammar");
  const messages = await loadAppMessages("vi");
  const markup = renderToStaticMarkup(
   <NextIntlClientProvider locale="vi" messages={messages} timeZone="Asia/Ho_Chi_Minh">
    <ThemeProvider>
     <Sidebar canManageContent={false} />
    </ThemeProvider>
   </NextIntlClientProvider>,
  );
  const activeLinks = markup.match(/<a[^>]*aria-current="page"[^>]*>/g) ?? [];

  expect(activeLinks).toHaveLength(1);
  expect(activeLinks[0]).toContain('href="/hanzihome"');
  currentPathname = "/skills";
  currentSearchParams = new URLSearchParams();
 });

 it.each([
  ["/skills", ""],
  ["/shadowing", "v=oLHfnK9IVZs"],
  ["/speaking-drills", "topic=topic-1"],
  ["/daily-reading", "document=doc-1"],
  ["/conversation", ""],
  ["/dictation", ""],
 ])("keeps the skills hub active on desktop and mobile for %s?%s", async (pathname, query) => {
  currentPathname = pathname;
  currentSearchParams = new URLSearchParams(query);
  const messages = await loadAppMessages("vi");
  const sidebarMarkup = renderToStaticMarkup(
   <NextIntlClientProvider locale="vi" messages={messages} timeZone="Asia/Ho_Chi_Minh">
    <ThemeProvider>
     <Sidebar canManageContent={false} />
    </ThemeProvider>
   </NextIntlClientProvider>,
  );
  const mobileMarkup = renderToStaticMarkup(
   <NextIntlClientProvider locale="vi" messages={messages} timeZone="Asia/Ho_Chi_Minh">
    <ThemeProvider>
     <MobileBottomNavigation />
    </ThemeProvider>
   </NextIntlClientProvider>,
  );

  const activeDesktopLinks = sidebarMarkup.match(/<a[^>]*aria-current="page"[^>]*>/g) ?? [];
  const activeMobileLinks = mobileMarkup.match(/<a[^>]*aria-current="page"[^>]*>/g) ?? [];

  expect(activeDesktopLinks).toHaveLength(1);
  expect(activeDesktopLinks[0]).toContain('href="/skills"');
  expect(activeMobileLinks).toHaveLength(1);
  expect(activeMobileLinks[0]).toContain('href="/skills"');
  currentPathname = "/skills";
  currentSearchParams = new URLSearchParams();
 });

 it("allows clicking active skillsHub only from an alias route, preserving other prefix routes", () => {
  expect(
   shouldBlockActiveNavigation({
    itemId: "skillsHub",
    active: true,
    pathname: "/shadowing",
    searchParams: new URLSearchParams(),
    isPending: false,
   }),
  ).toBe(false);

  expect(
   shouldBlockActiveNavigation({
    itemId: "notes",
    active: true,
    pathname: "/notes/abc",
    searchParams: new URLSearchParams(),
    isPending: false,
   }),
  ).toBe(true);

  expect(
   shouldBlockActiveNavigation({
    itemId: "skillsHub",
    active: true,
    pathname: "/skills",
    searchParams: new URLSearchParams(),
    isPending: false,
   }),
  ).toBe(true);
 });

 it.each(["/hsk", "/hsk/grammar"])("preserves the HSK selection on %s", async (pathname) => {
  currentPathname = pathname;
  const messages = await loadAppMessages("vi");
  const markup = renderToStaticMarkup(
   <NextIntlClientProvider locale="vi" messages={messages} timeZone="Asia/Ho_Chi_Minh">
    <ThemeProvider>
     <Sidebar canManageContent={false} />
    </ThemeProvider>
   </NextIntlClientProvider>,
  );
  const activeLinks = markup.match(/<a[^>]*aria-current="page"[^>]*>/g) ?? [];

  expect(activeLinks).toHaveLength(1);
  expect(activeLinks[0]).toContain(`href="${pathname}"`);
  currentPathname = "/skills";
 });

 it.each([
  { pathname: "/notes", expanded: false, iconTone: "text-foreground-muted" },
  { pathname: "/hsk/grammar", expanded: true, iconTone: "text-primary" },
 ])("marks the HSK disclosure icon for its route on $pathname", async (testCase) => {
  currentPathname = testCase.pathname;
  const messages = await loadAppMessages("vi");
  const markup = renderToStaticMarkup(
   <NextIntlClientProvider locale="vi" messages={messages} timeZone="Asia/Ho_Chi_Minh">
    <ThemeProvider>
     <Sidebar canManageContent={false} />
    </ThemeProvider>
   </NextIntlClientProvider>,
  );
  const disclosure = markup.match(
   /<button(?=[^>]*aria-controls="sidebar-section-hsk-reading")[^>]*>.*?<\/button>/,
  )?.[0];

  expect(disclosure).toContain(`aria-expanded="${testCase.expanded}"`);
  expect(disclosure?.match(/<svg[^>]*>/)?.[0]).toContain(testCase.iconTone);
 });

 it("shows a flat active leaf and unfilled group triggers without a profile dock", async () => {
  const messages = await loadAppMessages("vi");
  const markup = renderToStaticMarkup(
   <NextIntlClientProvider locale="vi" messages={messages} timeZone="Asia/Ho_Chi_Minh">
    <ThemeProvider>
     <Sidebar canManageContent={false} />
    </ThemeProvider>
   </NextIntlClientProvider>,
  );
  const activeLink = markup.match(/<a(?=[^>]*aria-current="page")[^>]*>.*?<\/a>/)?.[0] ?? "";

  expect(markup).not.toMatch(
   /<button(?=[^>]*data-variant="navigationRail")(?=[^>]*aria-controls="sidebar-group-learning")/,
  );
  expect(markup).toContain('id="sidebar-section-hsk-reading"');
  expect(activeLink).toContain('href="/skills"');
  expect(activeLink).toContain("h-9");
  expect(activeLink).toContain("min-h-9");
  expect(activeLink).not.toContain("min-h-12");
  expect(activeLink).toContain('data-variant="navigationRail"');
  expect(activeLink).toContain("aria-[current=page]:bg-surface-muted");
  expect(activeLink).toContain("aria-[current=page]:not-data-[size=icon]:before:w-0.5");
  expect(activeLink).toContain("border-transparent");
  expect(activeLink).not.toContain("shadow-xs");
  expect(activeLink).not.toMatch(/class="[^"]*size-1\.5 rounded-full bg-primary/);
  expect(markup).not.toContain("Lê Khánh");
  expect(markup).not.toContain("HSK 4");
  expect(markup).not.toContain("5 ngày");
 });
});

describe("Tactile sidebar", () => {
 afterEach(() => {
  vi.restoreAllMocks();
  sidebarStore.actions.setCollapsed(false);
  currentPathname = "/skills";
 });

 it.each([false, true])("renders one navigation rail with collapsed = %s", async (collapsed) => {
  currentPathname = "/notes";
  sidebarStore.actions.setCollapsed(collapsed);
  const readTheme = themeProvider.useTheme;
  vi
   .spyOn(themeProvider, "useTheme")
   .mockImplementation(() => ({ ...readTheme(), uiStyle: "tactile" }));
  const messages = await loadAppMessages("vi");
  const markup = renderToStaticMarkup(
   <NextIntlClientProvider locale="vi" messages={messages} timeZone="Asia/Ho_Chi_Minh">
    <ThemeProvider>
     <TooltipProvider>
      <Sidebar canManageContent={false} />
     </TooltipProvider>
    </ThemeProvider>
   </NextIntlClientProvider>,
  );

  expect(markup.includes(`aria-label="${messages.Shell.navigation.aria.dock}"`)).toBe(collapsed);
  expect(markup.includes(`aria-label="${messages.Shell.navigation.aria.main}"`)).toBe(!collapsed);
  const homeLinks = markup.match(/<a(?=[^>]*href="\/")[^>]*>[\s\S]*?<\/a>/g) ?? [];
  expect(homeLinks).toHaveLength(collapsed ? 1 : 2);
  expect(homeLinks[0]).toContain(`aria-label="${messages.Shell.navigation.items.home}"`);
  if (collapsed) {
   expect(markup).not.toContain('src="/zhuo-app.svg"');
  } else {
   expect(homeLinks[0]).toContain('src="/zhuo-app.svg"');
   expect(markup.match(/src="\/zhuo-app\.svg"/g)).toHaveLength(1);
  }
  const toggleLabel = collapsed
   ? messages.Shell.navigation.expandContext
   : messages.Shell.navigation.collapseContext;
  expect(markup.split(`aria-label="${toggleLabel}"`)).toHaveLength(2);
  expect(markup).not.toContain(`aria-label="Thu gọn ${messages.Shell.navigation.sidebarLabel}"`);
  expect(markup.split(`aria-label="${messages.Shell.header.openSearch}"`)).toHaveLength(2);
  expect(markup.indexOf("data-sidebar-toggle")).toBeLessThan(markup.indexOf("<nav"));
  expect(markup.indexOf(`aria-label="${messages.Shell.header.openSearch}"`)).toBeLessThan(
   markup.indexOf("<nav"),
  );
  expect(markup).toContain(`aria-label="${messages.Shell.navigation.items.settings}"`);
  expect(markup).toContain('aria-haspopup="dialog"');
  expect(markup.match(/href="\/notes"/g)).toHaveLength(1);
  expect(markup.includes('id="sidebar-section-learning-more"')).toBe(!collapsed);
  expect(markup.match(/data-sidebar-toggle=/g)).toHaveLength(1);
  expect(markup.includes(`>${messages.Shell.navigation.items.notes}</span>`)).toBe(!collapsed);
  expect(markup.includes(`>${messages.Shell.navigation.items.settings}</span>`)).toBe(!collapsed);
  expect(markup).not.toContain("transition-all");
  expect(markup.includes('id="app-context-sidebar"')).toBe(!collapsed);
  const current = markup.match(/<a[^>]*aria-current="page"[^>]*>/g) ?? [];
  expect(current).toHaveLength(1);
  expect(current[0]).toContain('href="/notes"');
  expect(current[0]).toContain(`data-variant="${collapsed ? "railDock" : "tactileNav"}"`);
  if (collapsed) {
   expect(markup).toContain(messages.Shell.navigation.expandContext);
   expect(markup).toContain(`aria-label="${messages.Shell.navigation.sections.hskReading}"`);
   expect(markup).toContain(`aria-label="${messages.Shell.navigation.sections.learningMore}"`);
   expect(markup).toContain(`aria-label="${messages.Shell.navigation.groups.personal}"`);
   expect(markup).not.toContain('id="sidebar-section-textbooks"');
  }
 });
});

describe("琢 brand", () => {
 it("renders a home link named for its destination", async () => {
  const messages = await loadAppMessages("vi");
  const markup = renderToStaticMarkup(
   <NextIntlClientProvider locale="vi" messages={messages} timeZone="Asia/Ho_Chi_Minh">
    <BrandWordmark />
   </NextIntlClientProvider>,
  );

  expect(markup).toContain('href="/"');
  expect(markup).toContain(`aria-label="${messages.Shell.navigation.items.home}"`);
  expect(markup).not.toContain("HanziHome");
 });

 it.each([<BrandWordmark key="wordmark" />, <AppLogoMark key="mark" />])(
  "renders the detailed transparent artwork rather than the browser-tab icon",
  async (brand) => {
   const messages = await loadAppMessages("vi");
   const markup = renderToStaticMarkup(
    <NextIntlClientProvider locale="vi" messages={messages} timeZone="Asia/Ho_Chi_Minh">
     {brand}
    </NextIntlClientProvider>,
   );

   expect(markup).toContain('src="/zhuo-app.svg"');
   expect(markup).toContain('flood-color="var(--theme-primary)"');
   expect(markup).toContain("filter:url(#zhuo-palette-");
   expect(markup).not.toContain("bg-primary");
   expect(markup).not.toContain("/favicon.svg");
  },
 );
});

describe("reading focus", () => {
 afterEach(() => {
  readingFocusStore.actions.setEnabled(false);
  readingFocusStore.actions.release("lesson");
 });

 it("hides shell navigation only while a lesson workspace owns reading focus", async () => {
  const messages = await loadAppMessages("vi");
  const render = () =>
   renderToStaticMarkup(
    <NextIntlClientProvider locale="vi" messages={messages} timeZone="Asia/Ho_Chi_Minh">
     <ThemeProvider>
      <Sidebar canManageContent />
      <MobileBottomNavigation />
     </ThemeProvider>
    </NextIntlClientProvider>,
   );

  readingFocusStore.actions.setEnabled(true);
  expect(render()).toContain("nova-shell-sidebar");

  readingFocusStore.actions.claim("lesson");
  const focused = render();
  expect(focused).not.toContain("nova-shell-sidebar");
  expect(focused).not.toContain(messages.Shell.navigation.aria.quick);

  readingFocusStore.actions.release("lesson");
  expect(render()).toContain("nova-shell-sidebar");
 });
});
