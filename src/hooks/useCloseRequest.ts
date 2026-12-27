"use client";

import { useEffect, useEffectEvent } from "react";

declare global {
 interface Window {
  /** Chromium and Firefox have it, Safari does not. The DOM types do not know it yet. */
  CloseWatcher?: new () => EventTarget & { destroy: () => void };
 }
}

/**
 * Lets the back button or the back gesture of an Android phone close what lies over the page,
 * where it would otherwise leave the page below. Browsers without `CloseWatcher` still do that.
 * A request may also only go one step back inside what is open: the next one is heard as well.
 */
export function useCloseRequest(isOpen: boolean, onClose: () => void) {
 const close = useEffectEvent(onClose);

 useEffect(() => {
  const Watcher = window.CloseWatcher;
  if (!isOpen || !Watcher) return;
  const watch = () => {
   const next = new Watcher();
   next.addEventListener("close", () => {
    // A watcher is spent after one request.
    watcher = watch();
    close();
   });
   return next;
  };
  let watcher = watch();
  return () => watcher.destroy();
 }, [isOpen]);
}
