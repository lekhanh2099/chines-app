"use client";

import { useCallback, useState, type RefCallback } from "react";

/** How far outside the visible area content counts as near, in scroll container heights. */
const NEAR_MARGIN = "100% 0px";
/** How much text turns complete per frame; about 50 ms of work on a slow phone. */
const CHARACTERS_PER_FRAME = 100;

type NearViewportObserver = {
 observer: IntersectionObserver;
 callbacks: Map<Element, () => void>;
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
 const created = { observer, callbacks };
 observersByRoot.set(root, created);
 return created;
}

/**
 * Tells whether an element has come near the visible part of the page. Once near it stays near, so
 * content that was rendered for it keeps its state. Attach the returned ref to the element that
 * stands in for the content until then.
 */
export function useNearViewport(initiallyNear: boolean) {
 const [near, setNear] = useState(initiallyNear);
 const observe = useCallback<RefCallback<HTMLElement>>((element) => {
  if (!element) return;
  if (typeof IntersectionObserver === "undefined") {
   setNear(true);
   return;
  }
  const root = element.closest("[data-app-scroll-viewport]") ?? document.documentElement;
  const { observer, callbacks } = nearViewportObserver(root);
  callbacks.set(element, () => setNear(true));
  observer.observe(element);
  return () => {
   callbacks.delete(element);
   observer.unobserve(element);
  };
 }, []);

 return { near, observe };
}
