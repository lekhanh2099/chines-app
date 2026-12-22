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
}: {
 block: AppScrollBlock;
 containerClientHeight: number;
 containerScrollTop: number;
 containerRect: ScrollRect;
 targetRect: ScrollRect;
}): number {
 const targetTop = containerScrollTop + targetRect.top - containerRect.top;
 const targetBottom = containerScrollTop + targetRect.bottom - containerRect.top;

 switch (block) {
  case "center":
   return Math.max(0, targetTop - (containerClientHeight - targetRect.height) / 2);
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

/**
 * A smooth scroll across skipped sections lays out each of them on the way and ends thousands of
 * pixels beside its target, so on such a page long distances are jumped.
 */
function resolveScrollBehavior(
 container: HTMLElement,
 top: number,
 requested: ScrollBehavior,
): ScrollBehavior {
 const isFar = Math.abs(top - container.scrollTop) > container.clientHeight * RENDERED_AHEAD;
 return isFar && container.querySelector(skippedSectionSelector) !== null ? "instant" : requested;
}

export function scrollAppContentToElement(
 target: HTMLElement | null,
 options: { behavior?: ScrollBehavior; block?: AppScrollBlock; allowViewport?: boolean } = {},
): void {
 if (target === null) return;
 const container = getScrollContainerForTarget(target);
 if (container === null && (!options.allowViewport || typeof window === "undefined")) return;

 renderSkippedSection(target);
 const containerRect = container?.getBoundingClientRect() ?? {
  top: 0,
  bottom: window.innerHeight,
  height: window.innerHeight,
 };
 const targetRect = target.getBoundingClientRect();
 const top = resolveAppScrollTargetTop({
  block: options.block ?? "nearest",
  containerClientHeight: container?.clientHeight ?? window.innerHeight,
  containerScrollTop: container?.scrollTop ?? window.scrollY,
  containerRect: {
   top: containerRect.top,
   bottom: containerRect.bottom,
   height: containerRect.height,
  },
  targetRect: {
   top: targetRect.top,
   bottom: targetRect.bottom,
   height: targetRect.height,
  },
 });

 const behavior = options.behavior ?? "smooth";
 if (container) {
  container.scrollTo({
   behavior: resolveScrollBehavior(container, top, behavior),
   left: 0,
   top,
  });
 } else document.scrollingElement?.scrollTo({ behavior, left: 0, top });
}
