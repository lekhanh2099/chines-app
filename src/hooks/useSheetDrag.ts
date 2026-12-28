"use client";

import { useRef, type PointerEvent as ReactPointerEvent } from "react";

const SHEET_CLOSE_DISTANCE = 80;

/** Lets a downward drag on the handle of a bottom sheet pull the sheet along and close it. */
export function useSheetDrag(onClose: () => void) {
 const contentRef = useRef<HTMLDivElement>(null);
 const dragStart = useRef<{ y: number; active: boolean }>({ y: 0, active: false });

 const startDrag = (event: ReactPointerEvent<HTMLDivElement>) => {
  if (event.target instanceof Element && event.target.closest("button")) return;
  dragStart.current = { y: event.clientY, active: true };
  event.currentTarget.setPointerCapture(event.pointerId);
 };
 const drag = (event: ReactPointerEvent<HTMLDivElement>) => {
  if (!dragStart.current.active || !contentRef.current) return;
  const distance = Math.max(0, event.clientY - dragStart.current.y);
  contentRef.current.style.transform = `translateY(${distance}px)`;
 };
 const endDrag = (event: ReactPointerEvent<HTMLDivElement>) => {
  if (!dragStart.current.active) return;
  dragStart.current.active = false;
  const putBack = () => {
   if (contentRef.current) contentRef.current.style.transform = "";
  };
  if (event.type === "pointerup" && event.clientY - dragStart.current.y > SHEET_CLOSE_DISTANCE) {
   onClose();
   // The owner may keep the sheet open, such as to ask about text that is not saved.
   requestAnimationFrame(() => {
    if (contentRef.current?.dataset.state === "open") putBack();
   });
   return;
  }
  putBack();
 };

 return {
  contentRef,
  dragHandlers: {
   onPointerDown: startDrag,
   onPointerMove: drag,
   onPointerUp: endDrag,
   onPointerCancel: endDrag,
  },
 };
}
