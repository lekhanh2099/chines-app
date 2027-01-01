"use client";

import { useEffect, useRef } from "react";

import {
 getScrollContainerForTarget,
 scrollAppContentToElement,
} from "@/components/layout/scroll/app-scroll";
import { useOpensInBrowser } from "@/hooks/useOpensInBrowser";

import {
 useReaderRegistry,
 useReaderSelector,
 useReaderServices,
 useReaderStore,
} from "./reader-context";
import { readingLineOffset, readReadingPlace } from "./reading-place";

export function useReaderContentPositionSync() {
 const registry = useReaderRegistry();
 const store = useReaderStore();
 const { actions } = store;
 const { speechDisabledSectionIds } = useReaderServices();
 const documentId = useReaderSelector((state) => state.content.id);
 const ids = useReaderSelector((state) => state.content.segmentIds);
 const activeId = useReaderSelector((state) => state.navigation.activeSegmentId);
 const positionSource = useReaderSelector((state) => state.navigation.positionSource);
 const followingCommand = useRef(false);
 const cameWithPage = useRef(!useOpensInBrowser());
 useEffect(() => {
  if (!activeId || (positionSource !== "command" && positionSource !== "playback")) return;
  const element = registry.get(activeId);
  if (!element) return;
  const sectionId = store.state.content.segmentsById[activeId]?.sectionId;
  if (positionSource === "playback" && sectionId && speechDisabledSectionIds?.has(sectionId)) {
   // A recorded paragraph may span several screens. Follow its glyph after React commits it,
   // without subscribing the whole document to every character.
   const container = getScrollContainerForTarget(element);
   let frame = 0;
   const follow = () => {
    const glyph = element.querySelector<HTMLElement>("[data-reader-source] [aria-current=true]");
    if (!glyph || !glyph.getClientRects().length) return;
    const bounds = container?.getBoundingClientRect();
    const rect = glyph.getBoundingClientRect();
    const inset = readingLineOffset(bounds?.height ?? window.innerHeight);
    const visible =
     rect.top >= (bounds?.top ?? 0) &&
     rect.bottom <= (bounds?.bottom ?? window.innerHeight) - inset;
    if (visible) {
     followingCommand.current = true;
    } else if (followingCommand.current) {
     scrollAppContentToElement(glyph, {
      behavior: window.matchMedia("(prefers-reduced-motion: reduce)").matches
       ? "instant"
       : "smooth",
      block: "center",
      allowViewport: true,
     });
    }
   };
   const update = () => {
    cancelAnimationFrame(frame);
    if (store.state.playback.segmentId === activeId) frame = requestAnimationFrame(follow);
   };
   // A seek within the same paragraph changes no navigation id. Resume following even if
   // the learner had scrolled away. Media events do not bubble.
   const resume = () => {
    followingCommand.current = true;
    update();
   };
   const subscription = store.subscribe(update);
   container?.addEventListener("seeking", resume, true);
   container?.addEventListener("play", resume, true);
   resume();
   return () => {
    subscription.unsubscribe();
    cancelAnimationFrame(frame);
    container?.removeEventListener("seeking", resume, true);
    container?.removeEventListener("play", resume, true);
   };
  }
  followingCommand.current = true;
  scrollAppContentToElement(element, { behavior: "smooth", block: "center", allowViewport: true });
 }, [activeId, positionSource, registry, speechDisabledSectionIds, store]);
 useEffect(() => {
  const first = ids[0];
  const element = first ? registry.get(first) : undefined;
  if (!element) return;
  const container = getScrollContainerForTarget(element);
  const target = container ?? window;
  let frame = 0;
  const release = () => {
   followingCommand.current = false;
  };
  // Scrollbar drags hit the scroll container itself (or the root element for the window).
  const releaseOnScrollbar = (event: Event) => {
   if (event.target === (container ?? document.documentElement)) release();
  };
  const selectAtReadingLine = (segmentIds: readonly string[]) => {
   const rect = container?.getBoundingClientRect();
   const top = rect?.top ?? 0;
   const height = rect?.height ?? window.innerHeight;
   const closest = findReaderSegmentAtReadingLine({
    segmentIds,
    containerTop: top,
    containerHeight: height,
    getSegmentRect: (id) => registry.get(id)?.getBoundingClientRect() ?? null,
   });
   if (!closest) return false;
   // A paused recording keeps its glyph, but scrolling to a different section still switches
   // the dock. A paused read-aloud session retains its existing navigation lock.
   const { playback, content, navigation } = store.state;
   const section = content.segmentsById[navigation.activeSegmentId ?? ""]?.sectionId;
   if (
    playback.status === "paused" &&
    section &&
    speechDisabledSectionIds?.has(section) &&
    content.segmentsById[closest]?.sectionId !== section
   ) {
    actions.resetPlayback();
   }
   actions.selectSegment(closest, "scroll");
   return true;
  };
  const update = () => {
   cancelAnimationFrame(frame);
   frame = requestAnimationFrame(() => {
    if (!followingCommand.current) selectAtReadingLine(ids);
   });
  };
  // Before the app ran, the page moved the text to the passage it was left at, or the learner
  // scrolled. The passage can also be further down the screen, at the end of the text.
  if (cameWithPage.current && (container?.scrollTop ?? window.scrollY) > 0) {
   const place = readReadingPlace();
   const left = place.documentId === documentId ? [place.segmentId] : [];
   if (!selectAtReadingLine(left)) selectAtReadingLine(ids);
   followingCommand.current = true;
  }
  cameWithPage.current = false;
  // Such a selection, a command or playback holds until the learner scrolls on purpose. Scrolls the
  // learner did not start (scroll anchoring when content resizes, focus restoration, the
  // command's own smooth scroll ending) must not move the selection to the reading line.
  target.addEventListener("scroll", update, { passive: true });
  target.addEventListener("wheel", release, { passive: true });
  target.addEventListener("touchstart", release, { passive: true });
  target.addEventListener("pointerdown", releaseOnScrollbar, { passive: true });
  target.addEventListener("keydown", release);
  return () => {
   cancelAnimationFrame(frame);
   target.removeEventListener("scroll", update);
   target.removeEventListener("wheel", release);
   target.removeEventListener("touchstart", release);
   target.removeEventListener("pointerdown", releaseOnScrollbar);
   target.removeEventListener("keydown", release);
  };
 }, [documentId, ids, registry, actions, speechDisabledSectionIds, store]);
}

export function findReaderSegmentAtReadingLine(input: {
 segmentIds: readonly string[];
 containerTop: number;
 containerHeight: number;
 getSegmentRect: (segmentId: string) => { top: number; bottom: number } | null;
}): string | null {
 const readingLine = input.containerTop + readingLineOffset(input.containerHeight);
 let closestId: string | null = null;
 let closestDistance = Number.POSITIVE_INFINITY;

 for (const segmentId of input.segmentIds) {
  const rect = input.getSegmentRect(segmentId);
  if (
   !rect ||
   rect.bottom < input.containerTop ||
   rect.top > input.containerTop + input.containerHeight
  ) {
   continue;
  }
  const distance = Math.abs(rect.top - readingLine);
  if (distance < closestDistance) {
   closestDistance = distance;
   closestId = segmentId;
  }
 }

 return closestId;
}
