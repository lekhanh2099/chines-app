"use client";

import { useCallback, useEffect, useRef, useState, type RefCallback } from "react";
import { flushSync } from "react-dom";

import {
 clampPdfZoom,
 nextPdfZoom,
 PDF_LIVE_WIDTH,
 pdfPageWidthRem,
 previousPdfZoom,
} from "@/features/reading/pdf/pdf-viewer-utils";
import { createPdfPenTouchGuard } from "@/features/reading/pdf/pdf-ink-pointer-gate";

type Point = { x: number; y: number };

function touchDistance(touches: TouchList) {
 const first = touches[0];
 const second = touches[1];
 if (!first || !second) return 0;
 return Math.hypot(second.clientX - first.clientX, second.clientY - first.clientY);
}

function touchCenter(touches: TouchList, fallback: Point): Point {
 const first = touches[0];
 const second = touches[1];
 if (!first || !second) return fallback;
 return { x: (first.clientX + second.clientX) / 2, y: (first.clientY + second.clientY) / 2 };
}

/** Two fingers scroll until the distance between them changes by this much, then they zoom. */
const PINCH_SLOP_PX = 12;
/** The largest wheel step counted, so one notch of a mouse wheel is a small zoom. */
const WHEEL_MAX_STEP = 25;
const WHEEL_ZOOM_PER_STEP = 0.01;
/** A wheel zoom is over this long after its last event. */
const WHEEL_SETTLE_MS = 160;

/** The page at a point of the screen, and where on that page the point is (0–1). */
function pageAnchor(scrollArea: HTMLElement, point: Point) {
 const pages = Array.from(scrollArea.querySelectorAll<HTMLElement>("[data-pdf-page]"));
 const page = pages.findLast((item) => item.getBoundingClientRect().top <= point.y) ?? pages[0];
 if (!page) return undefined;
 const rect = page.getBoundingClientRect();
 const rootFontSize = Number.parseFloat(getComputedStyle(document.documentElement).fontSize);
 return {
  page,
  x: (point.x - rect.left) / rect.width,
  y: (point.y - rect.top) / rect.height,
  /** The zoom the page is shown at now, also while it is fitted to the width. */
  zoom: clampPdfZoom((rect.width / (pdfPageWidthRem(100) * rootFontSize)) * 100),
 };
}

/** Scrolls so the anchored spot of the page is at `point` again after its size changed. */
function scrollAnchorTo(
 scrollArea: HTMLElement,
 anchor: NonNullable<ReturnType<typeof pageAnchor>>,
 point: Point,
) {
 const rect = anchor.page.getBoundingClientRect();
 scrollArea.scrollBy({
  left: rect.left + anchor.x * rect.width - point.x,
  top: rect.top + anchor.y * rect.height - point.y,
  behavior: "instant",
 });
}

/**
 * Owns zoom, fit-to-width, fullscreen and pinch/wheel gestures for one PDF page viewer.
 *
 * Gestures are native, non-passive listeners on the scroll area (`scrollAreaRef`):
 * React registers wheel and touchmove as passive, so its `preventDefault()` is
 * ignored and Ctrl+wheel, trackpad pinch or a two-finger pinch would zoom the
 * whole browser page together with the PDF.
 *
 * The spot under the fingers or the cursor stays there while zooming. During
 * the gesture only a CSS variable on the scroll area changes; React renders
 * once when it starts and once when it ends.
 */
export function usePdfPageViewport({
 expandInPage = false,
}: {
 /** Expand by covering the app (header, toolbars) inside the page instead of browser fullscreen. */
 expandInPage?: boolean;
} = {}) {
 const viewerRef = useRef<HTMLElement>(null);
 const [scrollArea, setScrollArea] = useState<HTMLDivElement>();
 const [zoom, setZoom] = useState(100);
 const [fitToContainer, setFitToContainer] = useState(true);
 const [isFullscreen, setIsFullscreen] = useState(false);

 useEffect(() => {
  const syncFullscreen = () => setIsFullscreen(document.fullscreenElement === viewerRef.current);
  document.addEventListener("fullscreenchange", syncFullscreen);
  return () => document.removeEventListener("fullscreenchange", syncFullscreen);
 }, []);

 useEffect(() => {
  if (!scrollArea) return;
  let anchor: ReturnType<typeof pageAnchor>;
  let liveZoom = 100;
  let lastPoint: Point = { x: 0, y: 0 };
  let pinchDistance = 0;
  let wheelTimer: ReturnType<typeof setTimeout>;

  const beginZoom = (point: Point) => {
   anchor = pageAnchor(scrollArea, point);
   if (!anchor) return;
   liveZoom = anchor.zoom;
   flushSync(() => {
    setFitToContainer(false);
    setZoom(liveZoom);
   });
  };
  const zoomBy = (factor: number, point: Point) => {
   if (!anchor) return;
   liveZoom = clampPdfZoom(liveZoom * factor);
   lastPoint = point;
   scrollArea.style.setProperty(PDF_LIVE_WIDTH, `${pdfPageWidthRem(liveZoom)}rem`);
   scrollAnchorTo(scrollArea, anchor, point);
  };
  const endZoom = () => {
   clearTimeout(wheelTimer);
   if (!anchor) return;
   flushSync(() => setZoom(liveZoom));
   scrollArea.style.removeProperty(PDF_LIVE_WIDTH);
   scrollAnchorTo(scrollArea, anchor, lastPoint);
   anchor = undefined;
  };

  // Ctrl+wheel is also what a trackpad pinch sends in Chromium and Firefox.
  const onWheel = (event: WheelEvent) => {
   if (!event.ctrlKey) return;
   event.preventDefault();
   const point = { x: event.clientX, y: event.clientY };
   if (!anchor) beginZoom(point);
   const step = Math.max(-WHEEL_MAX_STEP, Math.min(WHEEL_MAX_STEP, event.deltaY));
   zoomBy(Math.exp(-step * WHEEL_ZOOM_PER_STEP), point);
   clearTimeout(wheelTimer);
   wheelTimer = setTimeout(endZoom, WHEEL_SETTLE_MS);
  };
  const penGuard = createPdfPenTouchGuard();
  const onPenDown = (event: PointerEvent) => {
   if (event.pointerType !== "pen") return;
   penGuard.penLanded(event.timeStamp);
   // Two contacts of a palm may already have started a scroll or zoom.
   pinchDistance = 0;
   endZoom();
  };
  const onPenUp = (event: PointerEvent) => {
   if (event.pointerType === "pen") penGuard.penLifted(event.timeStamp);
  };
  const onTouchStart = (event: TouchEvent) => {
   penGuard.touchLanded(event.timeStamp, event.touches.length === event.changedTouches.length);
   if (event.touches.length !== 2 || penGuard.isWriting()) return;
   endZoom();
   pinchDistance = touchDistance(event.touches);
   lastPoint = touchCenter(event.touches, lastPoint);
  };
  const onTouchMove = (event: TouchEvent) => {
   if (event.touches.length < 2 || pinchDistance === 0) return;
   event.preventDefault();
   const distance = touchDistance(event.touches);
   const center = touchCenter(event.touches, lastPoint);
   if (anchor) zoomBy(distance / pinchDistance, center);
   else {
    scrollArea.scrollBy({
     left: lastPoint.x - center.x,
     top: lastPoint.y - center.y,
     behavior: "instant",
    });
    lastPoint = center;
    if (Math.abs(distance - pinchDistance) < PINCH_SLOP_PX) return;
    beginZoom(center);
   }
   pinchDistance = distance;
  };
  const onTouchEnd = (event: TouchEvent) => {
   if (event.touches.length >= 2 && !penGuard.isWriting()) {
    pinchDistance = touchDistance(event.touches);
    return;
   }
   pinchDistance = 0;
   endZoom();
  };
  // Safari also turns a pinch into gesture events that zoom the page; the
  // touch handlers above already zoom the PDF, so these are only cancelled.
  const cancelPageZoom = (event: Event) => event.preventDefault();

  const active = { passive: false };
  scrollArea.addEventListener("wheel", onWheel, active);
  scrollArea.addEventListener("pointerdown", onPenDown, true);
  scrollArea.addEventListener("pointerup", onPenUp, true);
  scrollArea.addEventListener("pointercancel", onPenUp, true);
  scrollArea.addEventListener("touchstart", onTouchStart, { passive: true });
  scrollArea.addEventListener("touchmove", onTouchMove, active);
  scrollArea.addEventListener("touchend", onTouchEnd);
  scrollArea.addEventListener("touchcancel", onTouchEnd);
  scrollArea.addEventListener("gesturestart", cancelPageZoom, active);
  scrollArea.addEventListener("gesturechange", cancelPageZoom, active);
  return () => {
   clearTimeout(wheelTimer);
   scrollArea.removeEventListener("wheel", onWheel);
   scrollArea.removeEventListener("pointerdown", onPenDown, true);
   scrollArea.removeEventListener("pointerup", onPenUp, true);
   scrollArea.removeEventListener("pointercancel", onPenUp, true);
   scrollArea.removeEventListener("touchstart", onTouchStart);
   scrollArea.removeEventListener("touchmove", onTouchMove);
   scrollArea.removeEventListener("touchend", onTouchEnd);
   scrollArea.removeEventListener("touchcancel", onTouchEnd);
   scrollArea.removeEventListener("gesturestart", cancelPageZoom);
   scrollArea.removeEventListener("gesturechange", cancelPageZoom);
  };
 }, [scrollArea]);

 useEffect(() => {
  if (!expandInPage || !isFullscreen) return;
  const closeOnEscape = (event: KeyboardEvent) => {
   // An open menu or popover takes the first Escape and marks it handled.
   if (event.key === "Escape" && !event.defaultPrevented) setIsFullscreen(false);
  };
  window.addEventListener("keydown", closeOnEscape);
  return () => window.removeEventListener("keydown", closeOnEscape);
 }, [expandInPage, isFullscreen]);

 const toggleFullscreen = async () => {
  if (expandInPage) {
   setIsFullscreen((current) => !current);
   return;
  }
  const element = viewerRef.current;
  if (!element) return;
  if (document.fullscreenElement === element) {
   await document.exitFullscreen();
   return;
  }
  if (document.fullscreenEnabled) {
   try {
    await element.requestFullscreen();
    return;
   } catch {
    setIsFullscreen(true);
    return;
   }
  }
  setIsFullscreen((current) => !current);
 };

 /** One zoom step around the middle of the view, starting from the size shown now. */
 const stepZoom = (step: typeof nextPdfZoom) => {
  if (!scrollArea) return;
  const view = scrollArea.getBoundingClientRect();
  const middle = { x: view.left + view.width / 2, y: view.top + view.height / 2 };
  const anchor = pageAnchor(scrollArea, middle);
  if (!anchor) return;
  flushSync(() => {
   setFitToContainer(false);
   setZoom(step(anchor.zoom));
  });
  scrollAnchorTo(scrollArea, anchor, middle);
 };

 /** Callback ref for the element that scrolls the page; gestures attach to it. */
 const scrollAreaRef: RefCallback<HTMLDivElement> = useCallback((element) => {
  setScrollArea(element ?? undefined);
 }, []);

 return {
  viewerRef,
  scrollAreaRef,
  zoom,
  zoomIn: () => stepZoom(nextPdfZoom),
  zoomOut: () => stepZoom(previousPdfZoom),
  fitToContainer,
  setFitToContainer,
  isFullscreen,
  toggleFullscreen,
 };
}
