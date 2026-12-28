"use client";

import { PHONE_QUERY, useMediaQuery } from "@/hooks/useMediaQuery";

/** A wide window with a mouse. A large iPad is as wide, but is written on, so it stays a tablet. */
const DESKTOP_QUERY = "(min-width: 80rem) and (hover: hover) and (pointer: fine)";

/** Which note layout fits: desktop (labelled rows), phone (tools at the bottom), else tablet. */
export function useNoteLayout() {
 return { isDesktop: useMediaQuery(DESKTOP_QUERY), isPhone: useMediaQuery(PHONE_QUERY) };
}
