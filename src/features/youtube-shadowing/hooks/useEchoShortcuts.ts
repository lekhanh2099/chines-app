"use client";

import { useEffect, useRef } from "react";

import { echoRatingSchema, type EchoRating } from "../model/echo-practice";

const RATING_KEYS: Readonly<Record<string, EchoRating>> = {
 "1": echoRatingSchema.enum.again,
 "2": echoRatingSchema.enum.ok,
 "3": echoRatingSchema.enum.good,
};

type EchoShortcutActions = {
 listen: () => void;
 toggleRecording: () => void;
 compare: () => void;
 toggleLoop: () => void;
 previous: () => void;
 next: () => void;
 rate: (rating: EchoRating) => void;
};

/**
 * Keyboard control for the echo loop: Space listens, R records, C compares, L loops,
 * the arrows change sentence and 1 to 3 rate. Typing in a field or a dialog is left alone.
 */
export function useEchoShortcuts(enabled: boolean, actions: EchoShortcutActions) {
 // Latest handlers for the window listener, so it is attached once per enabled state.
 const actionsRef = useRef(actions);
 useEffect(() => {
  actionsRef.current = actions;
 });

 useEffect(() => {
  if (!enabled) return;
  const onKeyDown = (event: KeyboardEvent) => {
   if (event.defaultPrevented || event.metaKey || event.ctrlKey || event.altKey) return;
   const target = event.target;
   const element = target instanceof HTMLElement ? target : undefined;
   if (element?.isContentEditable || element?.closest("input, textarea, select, [role='dialog']")) {
    return;
   }
   const current = actionsRef.current;
   const key = event.key.toLowerCase();
   const rating = RATING_KEYS[key];
   if (rating) {
    current.rate(rating);
   } else if (key === " ") {
    // A focused button already acts on Space; do not also start the video.
    if (element?.closest("button, a")) return;
    current.listen();
   } else if (key === "r") {
    current.toggleRecording();
   } else if (key === "c") {
    current.compare();
   } else if (key === "l") {
    current.toggleLoop();
   } else if (key === "arrowleft") {
    current.previous();
   } else if (key === "arrowright") {
    current.next();
   } else {
    return;
   }
   event.preventDefault();
  };
  window.addEventListener("keydown", onKeyDown);
  return () => window.removeEventListener("keydown", onKeyDown);
 }, [enabled]);
}
