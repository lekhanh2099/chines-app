"use client";

import { useEffect } from "react";

import { logger } from "@/lib/logger";

async function startServiceWorker() {
 const scope = new URL("/", window.location.origin).href;
 const scriptURL = new URL("/sw.js", scope).href;

 if (process.env.NODE_ENV !== "development") {
  await navigator.serviceWorker.register(scriptURL, { scope, updateViaCache: "none" });
  return;
 }

 // A production build tried at this address must not answer for the development server.
 const registration = await navigator.serviceWorker.getRegistration(scope);
 const worker = registration?.active ?? registration?.waiting ?? registration?.installing;
 if (registration?.scope === scope && worker?.scriptURL === scriptURL) {
  await registration.unregister();
 }
}

/** Registers the worker in public/sw.js, which lets the app open without a network. */
export function PwaServiceWorker() {
 useEffect(() => {
  if (!("serviceWorker" in navigator)) return;

  const start = () => {
   void startServiceWorker().catch((error) => logger.error("[PWA] Service worker failed:", error));
  };
  if (document.readyState === "complete") {
   start();
   return;
  }
  window.addEventListener("load", start, { once: true });
  return () => window.removeEventListener("load", start);
 }, []);

 return null;
}
