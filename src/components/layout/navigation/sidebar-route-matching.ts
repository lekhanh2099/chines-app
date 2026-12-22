import {
 navigationItems,
 type NavigationGroupConfig,
 type NavigationItemConfig,
 type NavigationItemId,
} from "@/components/layout/navigation/navigation-config";
import { currentTextbookHref, textbookPath } from "@/lib/textbook-address";

/** Only restore local study destinations and their selection, never arbitrary pasted text or redirects. */
export function studyResumeHref(href: string) {
 const [path = "", query] = currentTextbookHref(href).split("?");
 const page = textbookPath(path);
 if (
  !(
   navigationItems.skillsHub.aliases.some((route) => route === page) ||
   [
    "/hanzihome",
    "/skills",
    "/tts",
    "/radicals",
    "/notebook",
    "/humanities",
    "/humanities/history",
    "/humanities/poetry",
   ].includes(page) ||
   /^\/(?:hsk|personal-learning)(?:\/[a-z0-9_-]+)?$/u.test(page) ||
   /^\/textbooks\/[a-z0-9_-]+$/u.test(page)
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
    "level",
    "point",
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

function matchesHref(pathname: string, href: string, match: NavigationItemConfig["match"]) {
 if (href === "/") return pathname === "/";

 if (href === "/hanzihome") {
  return pathname === "/hanzihome" || pathname.startsWith("/textbooks/");
 }

 if (href === "/hsk") {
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
  ? pathname === href || pathname.startsWith(`${href}/`)
  : pathname === href;
}

/** Destinations are identified by their path alone, so the shell never has to read the query. */
export function isActive(pathname: string, itemId: NavigationItemId) {
 const item: NavigationItemConfig = navigationItems[itemId];
 const page = textbookPath(pathname);
 return [item.href, ...(item.aliases ?? [])].some((href) =>
  matchesHref(page, href, item.match ?? "exact"),
 );
}

export function isAliasRoute(itemId: NavigationItemId, pathname: string) {
 const item: NavigationItemConfig = navigationItems[itemId];
 return (item.aliases ?? []).includes(textbookPath(pathname));
}

export function shouldBlockActiveNavigation({
 itemId,
 active,
 pathname,
 search,
 isPending,
}: {
 itemId: NavigationItemId;
 active: boolean;
 pathname: string;
 /** The query of the current address, read when the learner follows the link. */
 search: string;
 isPending: boolean;
}) {
 const item: NavigationItemConfig = navigationItems[itemId];
 return (
  (active &&
   !isAliasRoute(itemId, pathname) &&
   (itemId !== "lessons" || (pathname === item.href && search === ""))) ||
  isPending
 );
}

export function groupHasActiveRoute(group: NavigationGroupConfig, pathname: string) {
 return group.sections.some((section) =>
  section.itemIds.some((itemId) => isActive(pathname, itemId)),
 );
}
