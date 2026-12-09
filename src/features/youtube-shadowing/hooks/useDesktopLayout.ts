"use client";

import { useSyncExternalStore } from "react";

const DESKTOP_MEDIA_QUERY = "(min-width: 1024px)";

function subscribeDesktopMedia(callback: () => void) {
 const query = window.matchMedia(DESKTOP_MEDIA_QUERY);
 query.addEventListener("change", callback);
 return () => query.removeEventListener("change", callback);
}

function getDesktopSnapshot() {
 return window.matchMedia(DESKTOP_MEDIA_QUERY).matches;
}

function getServerDesktopSnapshot() {
 return false;
}

/** True from the `lg` breakpoint up, where the workspace shows the script beside the video. */
export function useDesktopLayout() {
 return useSyncExternalStore(subscribeDesktopMedia, getDesktopSnapshot, getServerDesktopSnapshot);
}
