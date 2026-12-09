"use client";

import { useSyncExternalStore } from "react";

const WIDE_MEDIA_QUERY = "(min-width: 1536px)";

function subscribeWideMedia(callback: () => void) {
 const query = window.matchMedia(WIDE_MEDIA_QUERY);
 query.addEventListener("change", callback);
 return () => query.removeEventListener("change", callback);
}

function getWideSnapshot() {
 return window.matchMedia(WIDE_MEDIA_QUERY).matches;
}

function getServerWideSnapshot() {
 return false;
}

/** True from the `2xl` breakpoint up, where the page header has room for every mode. */
export function useWideScreen() {
 return useSyncExternalStore(subscribeWideMedia, getWideSnapshot, getServerWideSnapshot);
}
