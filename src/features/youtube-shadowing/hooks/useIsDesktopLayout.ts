"use client";

import { useSyncExternalStore } from "react";

/** The width at which the workspace shows the practice column beside the script column. */
const DESKTOP_MEDIA_QUERY = "(min-width: 1024px)";

function subscribeDesktopMedia(callback: () => void) {
 if (typeof window === "undefined") return () => {};
 const query = window.matchMedia(DESKTOP_MEDIA_QUERY);
 query.addEventListener("change", callback);
 return () => query.removeEventListener("change", callback);
}

function getDesktopSnapshot() {
 if (typeof window === "undefined") return false;
 return window.matchMedia(DESKTOP_MEDIA_QUERY).matches;
}

function getServerDesktopSnapshot() {
 return false;
}

export function useIsDesktopLayout() {
 return useSyncExternalStore(subscribeDesktopMedia, getDesktopSnapshot, getServerDesktopSnapshot);
}
