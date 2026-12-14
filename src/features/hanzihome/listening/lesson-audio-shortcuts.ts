import { useEffect, useRef } from "react";

export enum LessonAudioShortcutAction {
 TogglePlay = "toggle-play",
 SeekBack = "seek-back",
 SeekForward = "seek-forward",
 SeekBackLarge = "seek-back-large",
 SeekForwardLarge = "seek-forward-large",
 PreviousTrack = "previous-track",
 NextTrack = "next-track",
 RateDown = "rate-down",
 RateUp = "rate-up",
 Release = "release",
}

type ShortcutKeyboardEvent = Pick<
 KeyboardEvent,
 "altKey" | "code" | "ctrlKey" | "defaultPrevented" | "isComposing" | "key" | "metaKey" | "shiftKey"
>;

const SPACE_INTERACTIVE_SELECTOR =
 'button, a[href], summary, [role="button"], [role="link"], [role="tab"], [role="menuitem"], [role="menuitemcheckbox"], [role="menuitemradio"], [role="option"], [role="checkbox"], [role="switch"], [role="radio"]';

const TRANSPORT_CONTROL_SELECTOR = "[data-lesson-audio-transport]";

const ARROW_INTERACTIVE_SELECTOR =
 '[role="slider"], [role="tablist"], [role="radiogroup"], [role="menu"], [role="listbox"], [role="combobox"], [data-listening-mini]';

const OPEN_OVERLAY_SELECTOR =
 '[role="dialog"][data-state="open"], [data-slot="dialog-content"], dialog[open]';

const OPEN_POPUP_SELECTOR =
 '[role="dialog"][data-state="open"], [data-slot="dialog-content"], dialog[open], [data-slot="popover-popup"][data-open], [role="menu"][data-state="open"], [role="listbox"][data-state="open"]';

export function isEditableEventTarget(target: EventTarget | null): boolean {
 if (typeof HTMLElement === "undefined" || !(target instanceof HTMLElement)) return false;
 return (
  target.isContentEditable ||
  target instanceof HTMLInputElement ||
  target instanceof HTMLTextAreaElement ||
  target instanceof HTMLSelectElement
 );
}

export function resolveLessonAudioShortcut({
 event,
 isEditable,
 isTransportControlTarget,
 isSpaceInteractiveTarget,
 isArrowInteractiveTarget,
 hasTrackNavigation,
 hasOpenDialog,
 hasOpenPopup,
}: {
 event: ShortcutKeyboardEvent;
 isEditable: boolean;
 isTransportControlTarget: boolean;
 isSpaceInteractiveTarget: boolean;
 isArrowInteractiveTarget: boolean;
 hasTrackNavigation: boolean;
 hasOpenDialog: boolean;
 hasOpenPopup: boolean;
}): LessonAudioShortcutAction | null {
 if (event.defaultPrevented || event.isComposing) return null;
 if (event.ctrlKey || event.metaKey || event.altKey) return null;
 if (hasOpenDialog || isEditable) return null;

 if (event.key === "Escape") {
  if (hasOpenPopup) return null;
  return LessonAudioShortcutAction.Release;
 }

 if (event.code === "Space" || event.key === " ") {
  if (event.shiftKey) return null;
  if (!isTransportControlTarget && isSpaceInteractiveTarget) return null;
  return LessonAudioShortcutAction.TogglePlay;
 }

 if (event.key === "ArrowLeft" || event.key === "ArrowRight") {
  if (isArrowInteractiveTarget) return null;
  if (event.shiftKey) {
   if (hasTrackNavigation) {
    return event.key === "ArrowLeft"
     ? LessonAudioShortcutAction.PreviousTrack
     : LessonAudioShortcutAction.NextTrack;
   }
   return event.key === "ArrowLeft"
    ? LessonAudioShortcutAction.SeekBackLarge
    : LessonAudioShortcutAction.SeekForwardLarge;
  }
  return event.key === "ArrowLeft"
   ? LessonAudioShortcutAction.SeekBack
   : LessonAudioShortcutAction.SeekForward;
 }

 if (event.key === "[" || event.code === "BracketLeft") {
  return LessonAudioShortcutAction.RateDown;
 }

 if (event.key === "]" || event.code === "BracketRight") {
  return LessonAudioShortcutAction.RateUp;
 }

 return null;
}

export function resolveLessonAudioShortcutFromDomEvent({
 event,
 doc,
 hasTrackNavigation,
}: {
 event: KeyboardEvent;
 doc: Document;
 hasTrackNavigation: boolean;
}): LessonAudioShortcutAction | null {
 const targetElement =
  typeof HTMLElement !== "undefined" && event.target instanceof HTMLElement ? event.target : null;
 return resolveLessonAudioShortcut({
  event,
  isEditable: isEditableEventTarget(event.target),
  isTransportControlTarget:
   targetElement !== null && targetElement.closest(TRANSPORT_CONTROL_SELECTOR) !== null,
  isSpaceInteractiveTarget:
   targetElement !== null && targetElement.closest(SPACE_INTERACTIVE_SELECTOR) !== null,
  isArrowInteractiveTarget:
   targetElement !== null && targetElement.closest(ARROW_INTERACTIVE_SELECTOR) !== null,
  hasTrackNavigation,
  hasOpenDialog: doc.querySelector(OPEN_OVERLAY_SELECTOR) !== null,
  hasOpenPopup: doc.querySelector(OPEN_POPUP_SELECTOR) !== null,
 });
}

type LessonAudioShortcutHandlers = {
 hasTrackNavigation: boolean;
 toggle: () => void;
 seekBack: () => void;
 seekForward: () => void;
 seekBackLarge: () => void;
 seekForwardLarge: () => void;
 previousTrack: () => void;
 nextTrack: () => void;
 rateDown: () => void;
 rateUp: () => void;
 release: () => void;
};

export function useLessonAudioShortcuts({
 enabled,
 handlers,
}: {
 enabled: boolean;
 handlers: LessonAudioShortcutHandlers;
}) {
 const handlersRef = useRef(handlers);
 useEffect(() => {
  handlersRef.current = handlers;
 });

 useEffect(() => {
  if (!enabled) return;

  const handleKeyDown = (event: KeyboardEvent) => {
   const context = handlersRef.current;
   const action = resolveLessonAudioShortcutFromDomEvent({
    event,
    doc: document,
    hasTrackNavigation: context.hasTrackNavigation,
   });
   if (action === null) return;

   event.preventDefault();
   event.stopPropagation();
   switch (action) {
    case LessonAudioShortcutAction.TogglePlay:
     context.toggle();
     break;
    case LessonAudioShortcutAction.SeekBack:
     context.seekBack();
     break;
    case LessonAudioShortcutAction.SeekForward:
     context.seekForward();
     break;
    case LessonAudioShortcutAction.SeekBackLarge:
     context.seekBackLarge();
     break;
    case LessonAudioShortcutAction.SeekForwardLarge:
     context.seekForwardLarge();
     break;
    case LessonAudioShortcutAction.PreviousTrack:
     context.previousTrack();
     break;
    case LessonAudioShortcutAction.NextTrack:
     context.nextTrack();
     break;
    case LessonAudioShortcutAction.RateDown:
     context.rateDown();
     break;
    case LessonAudioShortcutAction.RateUp:
     context.rateUp();
     break;
    case LessonAudioShortcutAction.Release:
     context.release();
     break;
   }
  };

  document.addEventListener("keydown", handleKeyDown, true);
  return () => document.removeEventListener("keydown", handleKeyDown, true);
 }, [enabled]);
}
