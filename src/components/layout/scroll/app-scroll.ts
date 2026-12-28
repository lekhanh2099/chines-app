import { hasWaitingContent, showContentOnScreen } from "./useNearViewport";

type AppScrollBlock = "start" | "center" | "end" | "nearest";

type ScrollRect = {
 top: number;
 bottom: number;
 height: number;
};

export function resolveAppScrollTargetTop({
 block,
 containerClientHeight,
 containerScrollTop,
 containerRect,
 targetRect,
 topInset = 0,
}: {
 block: AppScrollBlock;
 containerClientHeight: number;
 containerScrollTop: number;
 containerRect: ScrollRect;
 targetRect: ScrollRect;
 /** Height of what covers the top of the container, such as a sticky bar. */
 topInset?: number;
}): number {
 const targetTop = containerScrollTop + targetRect.top - containerRect.top - topInset;
 const targetBottom = containerScrollTop + targetRect.bottom - containerRect.top;

 switch (block) {
  case "center":
   return Math.max(0, targetTop - (containerClientHeight - topInset - targetRect.height) / 2);
  case "end":
   return Math.max(0, targetBottom - containerClientHeight);
  case "nearest": {
   const visibleTop = containerScrollTop;
   const visibleBottom = containerScrollTop + containerClientHeight;
   if (targetTop >= visibleTop && targetBottom <= visibleBottom) return containerScrollTop;
   if (targetTop < visibleTop) return Math.max(0, targetTop);
   return Math.max(0, targetBottom - containerClientHeight);
  }
  case "start":
  default:
   return Math.max(0, targetTop);
 }
}

export function getAppScrollContainer(): HTMLElement | null {
 if (typeof document === "undefined") return null;
 return document.querySelector<HTMLElement>("[data-app-scroll-viewport]");
}

function isScrollable(element: HTMLElement): boolean {
 if (typeof window === "undefined") return false;
 const overflowY = window.getComputedStyle(element).overflowY;
 return (
  (overflowY === "auto" || overflowY === "scroll" || overflowY === "overlay") &&
  element.scrollHeight > element.clientHeight
 );
}

export function getScrollContainerForTarget(target: HTMLElement | null): HTMLElement | null {
 if (target === null) return null;
 const appContainer = getAppScrollContainer();
 let current = target.parentElement;

 while (current && current !== appContainer) {
  if (isScrollable(current)) return current;
  current = current.parentElement;
 }

 if (appContainer?.contains(target)) return appContainer;
 return null;
}

/** Sections with this class (globals.css) have an estimated height until they come near the screen. */
const skippedSectionSelector = ".content-auto";
/** How far ahead the browser lays such sections out, in container heights. */
const RENDERED_AHEAD = 1.5;

/**
 * Lays out the section that holds the target, so that the target has its real position and the
 * browser holds on to it while the sections around it are laid out.
 */
function renderSkippedSection(target: HTMLElement): void {
 const section = target.closest<HTMLElement>(skippedSectionSelector);
 if (section === null) return;
 section.style.contentVisibility = "visible";
 // By the second frame it is on screen, where its class keeps it rendered.
 window.requestAnimationFrame(() =>
  window.requestAnimationFrame(() => section.style.removeProperty("content-visibility")),
 );
}

function measureScroll(
 target: HTMLElement,
 container: HTMLElement | null,
 block: AppScrollBlock,
 topInset: number,
) {
 const containerRect = container?.getBoundingClientRect() ?? {
  top: 0,
  bottom: window.innerHeight,
  height: window.innerHeight,
 };
 const targetRect = target.getBoundingClientRect();
 const containerScrollTop = container?.scrollTop ?? window.scrollY;
 const top = resolveAppScrollTargetTop({
  block,
  containerClientHeight: container?.clientHeight ?? window.innerHeight,
  containerScrollTop,
  containerRect,
  targetRect,
  topInset,
 });
 return { top, distance: top - containerScrollTop, containerRect, targetRect };
}

/**
 * Whether content on the way to the target, or right above it, still has an estimated height. A
 * smooth scroll would lay out or complete everything it passes and end beside its target, which
 * moves meanwhile.
 */
function passesEstimatedHeights(
 container: HTMLElement,
 { distance, containerRect, targetRect }: ReturnType<typeof measureScroll>,
): boolean {
 const isFar = Math.abs(distance) > containerRect.height * RENDERED_AHEAD;
 if (isFar && container.querySelector(skippedSectionSelector) !== null) return true;
 // Content turns complete up to one container height ahead (`useNearViewport`).
 return hasWaitingContent(
  containerRect.top + Math.min(0, distance) - containerRect.height,
  Math.max(containerRect.top, targetRect.top),
 );
}

export function scrollAppContentToElement(
 target: HTMLElement | null,
 {
  behavior = "smooth",
  block = "nearest",
  allowViewport = false,
  topInset = 0,
 }: {
  behavior?: ScrollBehavior;
  block?: AppScrollBlock;
  allowViewport?: boolean;
  topInset?: number;
 } = {},
): void {
 if (target === null) return;
 const container = getScrollContainerForTarget(target);
 if (container === null && (!allowViewport || typeof window === "undefined")) return;

 renderSkippedSection(target);
 const scroll = measureScroll(target, container, block, topInset);
 if (container === null) {
  document.scrollingElement?.scrollTo({ behavior, left: 0, top: scroll.top });
  return;
 }
 if (!passesEstimatedHeights(container, scroll)) {
  container.scrollTo({ behavior, left: 0, top: scroll.top });
  return;
 }
 container.scrollTo({ behavior: "instant", left: 0, top: scroll.top });
 // Still before the paint, but after a React effect that may have asked for this scroll: what is on
 // screen now turns complete, and the target takes its place again.
 queueMicrotask(() => {
  showContentOnScreen();
  if (!target.isConnected) return;
  container.scrollTo({
   behavior: "instant",
   left: 0,
   top: measureScroll(target, container, block, topInset).top,
  });
 });
}
