"use client";

import { useCallback, useSyncExternalStore } from "react";

/** A wide window with a mouse. A large iPad is as wide, but is written on, so it stays a tablet. */
const DESKTOP_QUERY = "(min-width: 80rem) and (hover: hover) and (pointer: fine)";
const PHONE_QUERY = "(max-width: 767px)";

const getServerSnapshot = () => false;

function useMediaQuery(query: string) {
 const subscribe = useCallback(
  (onChange: () => void) => {
   const media = window.matchMedia(query);
   media.addEventListener("change", onChange);
   return () => media.removeEventListener("change", onChange);
  },
  [query],
 );
 return useSyncExternalStore(subscribe, () => window.matchMedia(query).matches, getServerSnapshot);
}

/** Which note layout fits: desktop (labelled rows), phone (tools at the bottom), else tablet. */
export function useNoteLayout() {
 return { isDesktop: useMediaQuery(DESKTOP_QUERY), isPhone: useMediaQuery(PHONE_QUERY) };
}
