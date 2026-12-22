"use client";

import { useSearchParams } from "next/navigation";
import { useEffect, useRef } from "react";

import { studyResumeHref } from "@/components/layout/navigation/sidebar-route-matching";
import { canOpenPage, savePageForOffline } from "@/components/layout/runtime/saved-pages";
import {
 forgetNextStart,
 rememberNextStart,
 startedByScript,
 startedKey,
} from "@/components/layout/shell/study-start";
import { useClientSession } from "@/components/providers/QueryProvider";
import { usePathname, useRouter } from "@/i18n/navigation";
import { recordStudyOpen, recordStudyResume } from "@/lib/storage/storage-persistence";
import { getBrowserStorage } from "@/lib/storage/versioned-storage";

/** Leaves the network and the processor to the page first, and skips pages that are only passed. */
const savePageDelayMs = 5_000;

/**
 * Remembers the open study screen, returns to it when the installed app starts at home, and keeps it
 * for opening without a network.
 */
export function StudyResumeAgent() {
 const { userId } = useClientSession();
 const pathname = usePathname();
 const search = useSearchParams().toString();
 const router = useRouter();
 const started = useRef("");
 const target = useRef("");
 useEffect(() => {
  if (!userId) return;
  const firstOpen = started.current !== userId;
  const navigation = performance.getEntriesByType("navigation")[0];
  const reload =
   typeof PerformanceNavigationTiming !== "undefined" &&
   navigation instanceof PerformanceNavigationTiming &&
   navigation.type === "reload";
  if (firstOpen) {
   started.current = userId;
   recordStudyOpen(reload);
  }
  const standalone =
   window.matchMedia("(display-mode: standalone)").matches ||
   ("standalone" in navigator && navigator.standalone === true);
  const current = studyResumeHref(`${pathname}?${search}`);
  if ((firstOpen && reload && current) || (current && current === target.current)) {
   recordStudyResume();
  }
  if (firstOpen || pathname !== "/") target.current = "";
  const storage = getBrowserStorage();
  if (!standalone || !storage) return;
  const key = `hanzihome:study-screen:v1:${userId}`;
  const resume = async (href: string) => {
   if (!href) return;
   target.current = href;
   // Any other page would end in the error page of the browser.
   const canOpen = await canOpenPage(href);
   if (target.current !== href) return;
   if (canOpen) {
    // Remembered again once it is open, so a page that fails cannot stop every later start.
    storage.removeItem(key);
    router.replace(href);
   } else target.current = "";
  };
  try {
   const startedFor = window.sessionStorage.getItem(startedKey);
   if (startedFor === startedByScript) {
    // The study page is about to replace this home page.
    if (!current) return;
    recordStudyResume();
   }
   window.sessionStorage.setItem(startedKey, userId);
   if (current) {
    storage.setItem(key, current);
    rememberNextStart(storage, current);
   } else if (pathname === "/" && !search && !window.location.hash) {
    const startsApp = firstOpen && startedFor !== userId;
    if (startsApp) void resume(studyResumeHref(storage.getItem(key) ?? ""));
    else if (!target.current) {
     storage.removeItem(key);
     forgetNextStart(storage);
    }
   }
  } catch {
   // A blocked or full store should never prevent navigating the app.
  }
 }, [pathname, router, search, userId]);

 useEffect(() => {
  const href = pathname === "/" ? pathname : studyResumeHref(`${pathname}?${search}`);
  if (!userId || !href) return;
  const timer = setTimeout(() => void savePageForOffline(href), savePageDelayMs);
  return () => clearTimeout(timer);
 }, [pathname, search, userId]);

 return null;
}
