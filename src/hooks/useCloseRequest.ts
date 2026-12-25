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
 */
export function useCloseRequest(isOpen: boolean, onClose: () => void) {
 const close = useEffectEvent(onClose);

 useEffect(() => {
  if (!isOpen || !window.CloseWatcher) return;
  const watcher = new window.CloseWatcher();
  watcher.addEventListener("close", () => close());
  return () => watcher.destroy();
 }, [isOpen]);
}
