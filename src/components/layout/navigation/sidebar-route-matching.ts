import {
 navigationItems,
 type NavigationGroupConfig,
 type NavigationItemConfig,
 type NavigationItemId,
} from "@/components/layout/navigation/navigation-config";

/** Only restore local study destinations and their selection, never arbitrary pasted text or redirects. */
export function studyResumeHref(href: string) {
 const [path, query] = href.split("?");
 if (
  !path ||
  !(
   navigationItems.skillsHub.aliases.some((route) => route === path) ||
   [
    "/hanzihome",
    "/skills",
    "/tts",
    "/radicals",
    "/notebook",
    "/humanities",
    "/humanities/history",
    "/humanities/poetry",
   ].includes(path) ||
   /^\/(?:hsk|personal-learning)(?:\/[a-z0-9_-]+)?$/u.test(path) ||
   /^\/textbooks\/[a-z0-9_-]+$/u.test(path)
  )
 )
  return "";
 const selection = new URLSearchParams();
 for (const [key, value] of new URLSearchParams(query)) {
  if (
   [
    "book",
    "bookId",
    "courseId",
    "lesson",
    "lessonId",
    "module",
    "tab",
    "section",
    "mode",
    "document",
    "documentId",
    "readerDocumentId",
    "clipId",
    "topic",
    "resume",
    "paragraph",
    "page",
    "view",
    "id",
    "source",
    "collection",
    "v",
   ].includes(key)
  ) {
   selection.set(key, value);
  }
 }
 return selection.size ? `${path}?${selection}` : path;
}

export function matchesHref(
 pathname: string,
 searchParams: URLSearchParams,
 href: string,
 match: NavigationItemConfig["match"],
) {
 const [base, rawQuery] = href.split("?");
 if (base === undefined) return false;

 if (base === "/") return pathname === "/";

 if (rawQuery) {
  const targetParams = new URLSearchParams(rawQuery);
  if (pathname !== base) return false;
  return Array.from(targetParams.entries()).every(
   ([key, value]) => searchParams.get(key) === value,
  );
 }

 if (base === "/hanzihome") {
  return pathname === "/hanzihome" && searchParams.get("module") !== "radicals";
 }

 if (base === "/hsk") {
  return (
   pathname === "/hsk" ||
   (pathname.startsWith("/hsk/") &&
    pathname !== "/hsk/grammar" &&
    pathname !== "/hsk/han-thuong-mai" &&
    pathname !== "/hsk/nhip-cau-han-ngu" &&
    pathname !== "/hsk/doc-hieu" &&
    pathname !== "/hsk/khau-ngu-tc1")
  );
 }

 return match === "prefix"
  ? pathname === base || pathname.startsWith(`${base}/`)
  : pathname === base;
}

export function isActive(
 pathname: string,
 searchParams: URLSearchParams,
 itemId: NavigationItemId,
) {
 if (
  itemId === "lessons" &&
  [
   navigationItems.businessChinese.href,
   navigationItems.chineseBridge.href,
   navigationItems.readingComprehension.href,
   navigationItems.spokenChinese.href,
  ].includes(pathname)
 ) {
  return false;
 }
 const item: NavigationItemConfig = navigationItems[itemId];
 return [item.href, ...(item.aliases ?? [])].some((href) =>
  matchesHref(pathname, searchParams, href, item.match ?? "exact"),
 );
}

export function isAliasRoute(itemId: NavigationItemId, pathname: string) {
 const item: NavigationItemConfig = navigationItems[itemId];
 return (item.aliases ?? []).includes(pathname);
}

export function shouldBlockActiveNavigation({
 itemId,
 active,
 pathname,
 searchParams,
 isPending,
}: {
 itemId: NavigationItemId;
 active: boolean;
 pathname: string;
 searchParams: URLSearchParams;
 isPending: boolean;
}) {
 const item: NavigationItemConfig = navigationItems[itemId];
 return (
  (active &&
   !isAliasRoute(itemId, pathname) &&
   (itemId !== "lessons" || (pathname === item.href && searchParams.size === 0))) ||
  isPending
 );
}

export function groupHasActiveRoute(
 group: NavigationGroupConfig,
 pathname: string,
 searchParams: URLSearchParams,
) {
 return group.sections.some((section) =>
  section.itemIds.some((itemId) => isActive(pathname, searchParams, itemId)),
 );
}
