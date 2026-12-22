"use client";

import { useCallback, useState, type RefCallback } from "react";
import { flushSync } from "react-dom";

/** The scroll container of the app (`AppScrollViewport`). */
const viewportSelector = "[data-app-scroll-viewport]";
/** How far outside the visible area content counts as near, in scroll container heights. */
const NEAR_MARGIN = "100% 0px";
/** How much text turns complete per frame; about 50 ms of work on a slow phone. */
export const CHARACTERS_PER_FRAME = 100;

type NearViewportObserver = {
 observer: IntersectionObserver;
 callbacks: Map<Element, () => void>;
 waiting: Set<Element>;
};

const observersByRoot = new WeakMap<Element, NearViewportObserver>();

function distanceFromScreen(element: Element) {
 const { top, bottom } = element.getBoundingClientRect();
 return Math.max(top - window.innerHeight, -bottom, 0);
}

function nearViewportObserver(root: Element): NearViewportObserver {
 const existing = observersByRoot.get(root);
 if (existing) return existing;

 const callbacks = new Map<Element, () => void>();
 const waiting = new Set<Element>();
 let frame = 0;

 // Small steps, visible text first. A React transition would not do: every position update of a
 // playing recording interrupts it, so the text could stay plain for seconds.
 const showNext = () => {
  frame = 0;
  const nearestFirst = [...waiting]
   .map((element) => ({ element, distance: distanceFromScreen(element) }))
   .toSorted((left, right) => left.distance - right.distance);
  let characters = 0;
  for (const { element } of nearestFirst) {
   if (characters >= CHARACTERS_PER_FRAME) break;
   characters += element.textContent.length;
   waiting.delete(element);
   callbacks.get(element)?.();
  }
  if (waiting.size > 0) frame = requestAnimationFrame(showNext);
 };

 const observer = new IntersectionObserver(
  (entries) => {
   for (const entry of entries) {
    if (entry.isIntersecting) waiting.add(entry.target);
    else waiting.delete(entry.target);
   }
   if (waiting.size > 0 && frame === 0) frame = requestAnimationFrame(showNext);
  },
  {
   root: root === document.documentElement ? null : root,
   rootMargin: NEAR_MARGIN,
   // The same margin for scroll containers inside the page.
   scrollMargin: NEAR_MARGIN,
  },
 );
 const created = { observer, callbacks, waiting };
 observersByRoot.set(root, created);
 return created;
}

function waitingContent() {
 return observersByRoot.get(document.querySelector(viewportSelector) ?? document.documentElement);
}

function isBetween(element: Element, from: number, to: number) {
 const { top, bottom } = element.getBoundingClientRect();
 return element.getClientRects().length > 0 && bottom > from && top < to;
}

function waitsBetween(element: Element, from: number, to: number) {
 // Measuring inside a section that the browser skips would lay that section out.
 const section = element.closest(".content-auto");
 return (section === null || isBetween(section, from, to)) && isBetween(element, from, to);
}

/**
 * Whether a part of the page holds content that waits, so that its height is only an estimate.
 * Both ends are measured from the top of the window.
 */
export function hasWaitingContent(from: number, to: number) {
 const observed = waitingContent();
 return observed
  ? [...observed.callbacks.keys()].some((element) => waitsBetween(element, from, to))
  : false;
}

/**
 * Completes everything on screen at once, for a view that just opened or a jump: called before the
 * browser paints, the learner never sees a stand-in. Not for React effects, which cannot render.
 */
export function showContentOnScreen() {
 const observed = waitingContent();
 if (!observed) return;
 const { callbacks, waiting } = observed;
 const waitsOnScreen = ([element]: [Element, () => void]) =>
  waitsBetween(element, 0, window.innerHeight);
 let onScreen = [...callbacks].filter(waitsOnScreen);
 while (onScreen.length > 0) {
  for (const [element] of onScreen) {
   callbacks.delete(element);
   waiting.delete(element);
  }
  flushSync(() => onScreen.forEach(([, show]) => show()));
  // Content that turned complete can bring text that waits itself, or make room for more.
  onScreen = [...callbacks].filter(waitsOnScreen);
 }
}

/**
 * Tells whether an element has come near the visible part of the page. Once near it stays near, so
 * content that was rendered for it keeps its state. Attach the returned ref to the element that
 * stands in for the content until then. `required` content does not wait.
 */
export function useNearViewport(initiallyNear: boolean, required = false) {
 const [near, setNear] = useState(initiallyNear);
 if (required && !near) setNear(true);
 const observe = useCallback<RefCallback<HTMLElement>>((element) => {
  if (!element) return;
  if (typeof IntersectionObserver === "undefined") {
   setNear(true);
   return;
  }
  const root = element.closest(viewportSelector) ?? document.documentElement;
  const { observer, callbacks, waiting } = nearViewportObserver(root);
  callbacks.set(element, () => setNear(true));
  observer.observe(element);
  return () => {
   callbacks.delete(element);
   waiting.delete(element);
   observer.unobserve(element);
  };
 }, []);

 return { near, observe };
}
