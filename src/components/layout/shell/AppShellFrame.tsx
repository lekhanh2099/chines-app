"use client";

import { useSelector } from "@tanstack/react-store";
import { useSearchParams } from "next/navigation";
import { useEffect, useRef, type ReactNode } from "react";

import { studyResumeHref } from "@/components/layout/navigation/sidebar-route-matching";
import { useClientSession } from "@/components/providers/QueryProvider";
import { usePathname, useRouter } from "@/i18n/navigation";
import { recordStudyOpen, recordStudyResume } from "@/lib/storage/storage-persistence";
import { getBrowserStorage } from "@/lib/storage/versioned-storage";
import { cn } from "@/lib/utils";
import { appShellStore } from "@/stores/shell/app-shell-store";
import { readingFocusStore, selectReadingFocusActive } from "@/stores/shell/reading-focus-store";

export function AppShellFrame({ sidebar, children }: { sidebar: ReactNode; children: ReactNode }) {
 const isContentFullscreen = useSelector(appShellStore, (state) => state.isContentFullscreen);
 const isReadingFocused = useSelector(readingFocusStore, selectReadingFocusActive);
 const inset = !isContentFullscreen && !isReadingFocused;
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
   target.current = "";
   recordStudyOpen(reload);
  }
  const standalone =
   window.matchMedia("(display-mode: standalone)").matches ||
   ("standalone" in navigator && navigator.standalone === true);
  const current = studyResumeHref(`${pathname}?${search}`);
  if ((firstOpen && reload && current) || (current && current === target.current)) {
   target.current = "";
   recordStudyResume();
  }
  if (!standalone) return;
  const storage = getBrowserStorage();
  const key = `hanzihome:study-screen:v1:${userId}`;
  try {
   if (current) storage?.setItem(key, current);
   else if (pathname === "/" && !search && !window.location.hash) {
    if (firstOpen) {
     target.current = studyResumeHref(storage?.getItem(key) ?? "");
     if (target.current) router.replace(target.current);
    } else if (!target.current) storage?.removeItem(key);
   }
  } catch {
   // A blocked or full store should never prevent navigating the app.
  }
 }, [pathname, router, search, userId]);

 return (
  <div
   className={cn(
    "app-shell flex h-dvh w-full min-w-0 items-stretch overflow-hidden bg-background text-foreground",
    inset && "tactile:lg:bg-shell-canvas tactile:lg:py-2.5 tactile:lg:pr-2.5",
   )}
  >
   {sidebar}
   <div
    className={cn(
     "flex h-dvh min-h-0 min-w-0 flex-1 flex-col overflow-hidden",
     inset &&
      "tactile:lg:h-full tactile:lg:rounded-xl tactile:lg:border tactile:lg:border-transparent tactile:lg:bg-surface tactile:lg:shadow-tactile-shell",
    )}
   >
    {children}
   </div>
  </div>
 );
}
