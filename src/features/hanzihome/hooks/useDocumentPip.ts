"use client";

import { useCallback, useEffect, useRef, useState, useSyncExternalStore } from "react";

declare global {
 interface Window {
  documentPictureInPicture?: {
   requestWindow(options?: {
    width?: number;
    height?: number;
    disallowReturnToOpener?: boolean;
   }): Promise<Window>;
   readonly window: Window | null;
   addEventListener(type: string, listener: (ev: Event) => void): void;
   removeEventListener(type: string, listener: (ev: Event) => void): void;
  };
 }
}

export function isDocumentPipSupported(): boolean {
 return (
  typeof window !== "undefined" &&
  typeof window.documentPictureInPicture?.requestWindow === "function"
 );
}

export function syncDocumentStylesToPipWindow(targetDoc: Document): void {
 const styleElements = document.querySelectorAll<HTMLStyleElement | HTMLLinkElement>(
  "style, link[rel='stylesheet']",
 );
 for (const element of styleElements) {
  targetDoc.head.appendChild(element.cloneNode(true));
 }
 targetDoc.documentElement.className = document.documentElement.className;
 for (const key in document.documentElement.dataset) {
  const value = document.documentElement.dataset[key];
  if (typeof value === "string") {
   targetDoc.documentElement.dataset[key] = value;
  }
 }
 if (document.body.className) {
  targetDoc.body.className = document.body.className;
 }

 const resetStyle = targetDoc.createElement("style");
 resetStyle.id = "pip-reset-styles";
 resetStyle.textContent = `
  html, body {
   margin: 0 !important;
   padding: 0 !important;
   width: 100vw !important;
   height: 100vh !important;
   overflow: hidden !important;
   box-sizing: border-box !important;
   background: var(--bg-primary, var(--surface-canvas, #ffffff)) !important;
   -webkit-font-smoothing: antialiased;
  }
  * {
   box-sizing: border-box !important;
  }
 `;
 targetDoc.head.appendChild(resetStyle);
}

export type UseDocumentPipReturn = {
 readonly isSupported: boolean;
 readonly isOpen: boolean;
 readonly pipWindow: Window | null;
 readonly openPip: (options?: { width?: number; height?: number }) => Promise<Window | null>;
 readonly closePip: () => void;
};

function emptySubscribe() {
 return () => {};
}

export function useDocumentPip(): UseDocumentPipReturn {
 const [isOpen, setIsOpen] = useState(false);
 const [pipWindow, setPipWindow] = useState<Window | null>(null);
 const pipWindowRef = useRef<Window | null>(null);
 const isSupported = useSyncExternalStore(emptySubscribe, isDocumentPipSupported, () => false);

 const closePip = useCallback(() => {
  const current = pipWindowRef.current;
  if (current) {
   current.close();
   pipWindowRef.current = null;
  }
  setPipWindow(null);
  setIsOpen(false);
 }, []);

 const openPip = useCallback(
  async (options?: { width?: number; height?: number }): Promise<Window | null> => {
   if (!isDocumentPipSupported() || !window.documentPictureInPicture) {
    return null;
   }

   try {
    const win = await window.documentPictureInPicture.requestWindow({
     width: options?.width ?? 390,
     height: options?.height ?? 300,
     disallowReturnToOpener: false,
    });

    syncDocumentStylesToPipWindow(win.document);

    const handlePageHide = () => {
     if (pipWindowRef.current !== win) return;
     pipWindowRef.current = null;
     setPipWindow(null);
     setIsOpen(false);
    };

    win.addEventListener("pagehide", handlePageHide, { once: true });

    pipWindowRef.current = win;
    setPipWindow(win);
    setIsOpen(true);
    return win;
   } catch {
    return null;
   }
  },
  [],
 );

 useEffect(() => {
  if (!pipWindow) return;

  const source = document.documentElement;
  const target = pipWindow.document.documentElement;
  const attributes = ["class", "data-theme", "data-palette", "data-ui-style"];
  const syncTheme = () => {
   for (const attribute of attributes) {
    const value = source.getAttribute(attribute);
    if (value === null) target.removeAttribute(attribute);
    else target.setAttribute(attribute, value);
   }
  };
  const observer = new MutationObserver(syncTheme);
  observer.observe(source, { attributes: true, attributeFilter: attributes });
  syncTheme();

  return () => observer.disconnect();
 }, [pipWindow]);

 useEffect(() => {
  return () => {
   const current = pipWindowRef.current;
   if (current) {
    current.close();
    pipWindowRef.current = null;
   }
  };
 }, []);

 return {
  isSupported,
  isOpen,
  pipWindow,
  openPip,
  closePip,
 };
}
