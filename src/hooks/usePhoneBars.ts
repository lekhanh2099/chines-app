"use client";

import { useSelector } from "@tanstack/react-store";

import { appShellStore } from "@/stores/shell/app-shell-store";
import { readingFocusStore, selectReadingFocusActive } from "@/stores/shell/reading-focus-store";

import { useDesktopLayout } from "./useDesktopLayout";

/** True while a phone or a tablet shows the bars of the app at the bottom of the screen. */
export function usePhoneBars() {
 const isDesktop = useDesktopLayout();
 const isContentFullscreen = useSelector(appShellStore, (state) => state.isContentFullscreen);
 const isReadingFocused = useSelector(readingFocusStore, selectReadingFocusActive);
 return !isDesktop && !isContentFullscreen && !isReadingFocused;
}
