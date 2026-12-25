"use client";

import { useSyncExternalStore } from "react";

/** The `lg` breakpoint of Tailwind. */
const DESKTOP_MEDIA_QUERY = "(min-width: 64rem)";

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

/**
 * True from the `lg` breakpoint up, where the app shows its sidebar and pages stand side by side.
 * For parts that CSS cannot choose between: a control of another size, or a part that should not
 * run at all while it is out of sight.
 */
export function useDesktopLayout() {
 return useSyncExternalStore(subscribeDesktopMedia, getDesktopSnapshot, getServerDesktopSnapshot);
}
