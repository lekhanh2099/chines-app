import { useCallback, useEffect, useEffectEvent, useLayoutEffect, useRef, useState } from "react";

/** How far down the line that is read stands, as a part of the height. */
const READING_HEIGHT = 0.28;

/** Puts a line where the eye rests, and one that would not fit below that further up. */
function scrollToLine(region: HTMLElement, behavior: ScrollBehavior) {
 const line = region.querySelector<HTMLElement>("[data-current=true]");
 const room = region.clientHeight;
 const isStill = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
 region.scrollTo({
  top: line
   ? line.offsetTop - Math.min(room * READING_HEIGHT, Math.max(0, (room - line.offsetHeight) / 2))
   : 0,
  behavior: isStill ? "instant" : behavior,
 });
}

/**
 * Keeps the line that is read in sight. A learner who scrolls away from it is left alone, until they
 * scroll back to it or ask for it. The region has to be positioned, and to mark the line with
 * `data-current`.
 */
export function useFollowedLine(currentIndex: number) {
 const regionRef = useRef<HTMLDivElement>(null);
 const movedByHand = useRef(false);
 const isHeld = useRef(false);
 const [isAway, setIsAway] = useState(false);

 const stayWithLine = useEffectEvent((behavior: ScrollBehavior) => {
  if (!regionRef.current || isAway || isHeld.current) return;
  movedByHand.current = false;
  scrollToLine(regionRef.current, behavior);
 });

 // At first, and when the text or the room for it changes its size: another font, pinyin, a turned
 // phone.
 useLayoutEffect(() => {
  const region = regionRef.current;
  if (!region) return;
  const observer = new ResizeObserver(() => stayWithLine("instant"));
  for (const element of [region, ...region.children]) observer.observe(element);
  return () => observer.disconnect();
 }, []);

 useEffect(() => {
  stayWithLine("smooth");
  const region = regionRef.current;
  const line = region?.querySelector("[data-current=true]");
  if (!line) return;
  const observer = new IntersectionObserver(
   (entries) => setIsAway(movedByHand.current && !entries.at(-1)?.isIntersecting),
   { root: region },
  );
  observer.observe(line);
  return () => observer.disconnect();
 }, [currentIndex]);

 /** Goes along with the lines again, from the next one on. */
 const release = useCallback(() => {
  movedByHand.current = false;
  setIsAway(false);
 }, []);
 const markMove = () => {
  movedByHand.current = true;
 };
 const hold = ({ touches }: { touches: { length: number } }) => {
  isHeld.current = touches.length > 0;
 };

 return {
  isAway,
  release,
  /** Goes back to the line that is read. */
  follow: () => {
   release();
   if (regionRef.current) scrollToLine(regionRef.current, "smooth");
  },
  regionProps: {
   ref: regionRef,
   onWheel: markMove,
   onKeyDown: markMove,
   onTouchStart: hold,
   onTouchMove: markMove,
   onTouchEnd: hold,
   onTouchCancel: hold,
   onPointerDown: (event: { target: EventTarget; currentTarget: EventTarget }) => {
    // Only the scrollbar and the empty room are the region itself.
    if (event.target === event.currentTarget) markMove();
   },
  },
 };
}
