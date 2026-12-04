"use client";

import { useSelector } from "@tanstack/react-store";
import type { ReactNode } from "react";

import { cn } from "@/lib/utils";
import { appShellStore } from "@/stores/shell/app-shell-store";
import { readingFocusStore, selectReadingFocusActive } from "@/stores/shell/reading-focus-store";

export function AppShellFrame({ sidebar, children }: { sidebar: ReactNode; children: ReactNode }) {
 const isContentFullscreen = useSelector(appShellStore, (state) => state.isContentFullscreen);
 const isReadingFocused = useSelector(readingFocusStore, selectReadingFocusActive);
 const inset = !isContentFullscreen && !isReadingFocused;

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
