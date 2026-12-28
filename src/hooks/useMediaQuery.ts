"use client";

import { useCallback, useSyncExternalStore } from "react";

/** Phone widths, below the `md` breakpoint. */
export const PHONE_QUERY = "(max-width: 767px)";

const getServerSnapshot = () => false;

/** Whether the window matches a media query. Style with breakpoints; this is for text and logic. */
export function useMediaQuery(query: string) {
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
