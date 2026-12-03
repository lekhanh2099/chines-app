"use client";

import { useEffect } from "react";
import { logger } from "@/lib/logger";

export function PwaServiceWorkerRetirement() {
 useEffect(() => {
  if (typeof window === "undefined" || !("serviceWorker" in navigator)) return;

  const scope = new URL("/", window.location.origin).href;
  const scriptURL = new URL("/sw.js", scope).href;

  void navigator.serviceWorker
   .getRegistration(scope)
   .then((registration) => {
    if (registration?.scope !== scope) return;
    const worker = registration.active ?? registration.waiting ?? registration.installing;
    if (worker?.scriptURL === scriptURL) return registration.update();
   })
   .catch((error) => logger.error("[PWA] Legacy service worker update failed:", error));
 }, []);

 return null;
}
