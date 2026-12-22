import { defaultAppLocale, getLocaleFromPathname, localizePathname } from "@/i18n/config";
import { contentVersion } from "@/lib/content-version";

/** Browsers list only the first 250 loaded files by default, which a long session exceeds. */
const listedFiles = 2_000;
/** A server that is silent for longer counts as out of reach, as it does for the worker. */
const answerWaitMs = 3_000;
/** Where the installed app starts, and the main menu's way to the last lesson. */
const entryPages = ["/", "/hanzihome"];

function fullAddress(href: string) {
 const { origin, pathname } = window.location;
 const locale = getLocaleFromPathname(pathname) ?? defaultAppLocale;
 return new URL(localizePathname(href, locale), origin);
}

/**
 * Asks the service worker (public/sw.js) to keep a study page for opening without a network,
 * together with the pages that lead to it. Only name pages that the server renders without learner
 * data.
 */
export async function savePageForOffline(href: string) {
 if (!("serviceWorker" in navigator)) return;

 performance.setResourceTimingBufferSize(listedFiles);
 const { active } = await navigator.serviceWorker.ready;
 active?.postMessage({
  type: "save-pages",
  build: contentVersion,
  pages: [...new Set([href, ...entryPages])].map((page) => fullAddress(page).href),
  files: performance.getEntriesByType("resource").map((entry) => entry.name),
 });
}

/** Whether a study page can be opened now, from this device or from a server that answers. */
export async function canOpenPage(href: string) {
 const address = fullAddress(href);
 // The worker keeps one copy for every tab and grammar point of a page.
 address.searchParams.delete("tab");
 address.searchParams.delete("point");
 try {
  if (await caches.match(address.href)) return true;
  // The browser also believes to be online on a connection that reaches nothing.
  const { ok } = await fetch("/sw.js", {
   method: "HEAD",
   cache: "no-store",
   signal: AbortSignal.timeout(answerWaitMs),
  });
  return ok;
 } catch {
  return false;
 }
}
