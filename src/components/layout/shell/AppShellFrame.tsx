"use client";

import { useSelector } from "@tanstack/react-store";
import { Suspense, type ReactNode } from "react";

import { StudyResumeAgent } from "@/components/layout/shell/StudyResumeAgent";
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
    inset && "lg:bg-shell-canvas lg:py-2.5 lg:pr-2.5",
   )}
  >
   <Suspense fallback={null}>
    <StudyResumeAgent />
   </Suspense>
   {sidebar}
   <div
    className={cn(
     "flex h-dvh min-h-0 min-w-0 flex-1 flex-col overflow-hidden [reading-flow:flex-visual]",
     inset &&
      "lg:h-full lg:rounded-xl lg:border lg:border-transparent lg:bg-surface lg:shadow-tactile-shell",
    )}
   >
    {children}
   </div>
  </div>
 );
}
