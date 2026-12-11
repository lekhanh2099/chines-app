"use client";

import { useEffect } from "react";

type ListeningHotkeyHandlers = {
 enabled?: boolean;
 onConfirm?: () => void;
 onSeekBack?: () => void;
 onSeekForward?: () => void;
 onRateUp?: () => void;
 onRateDown?: () => void;
 onNext: () => void;
 onPlayToggle: () => void;
 onPrevious: () => void;
 onRepeat: () => void;
 onStop?: () => void;
 onToggleLoop?: () => void;
};

type ListeningHotkeyHandlerValues = {
 onConfirm: (() => void) | undefined;
 onSeekBack?: () => void;
 onSeekForward?: () => void;
 onRateUp?: () => void;
 onRateDown?: () => void;
 onNext: () => void;
 onPlayToggle: () => void;
 onPrevious: () => void;
 onRepeat: () => void;
 onStop: (() => void) | undefined;
 onToggleLoop: (() => void) | undefined;
};

export function createListeningHotkeyHandlers({
 onConfirm,
 onNext,
 onPlayToggle,
 onPrevious,
 onRepeat,
 onStop,
 onToggleLoop,
 onSeekBack,
 onSeekForward,
 onRateUp,
 onRateDown,
}: ListeningHotkeyHandlerValues): ListeningHotkeyHandlers {
 return {
  onNext,
  onPlayToggle,
  onPrevious,
  onRepeat,
  ...(onConfirm === undefined ? {} : { onConfirm }),
  ...(onSeekBack === undefined ? {} : { onSeekBack }),
  ...(onSeekForward === undefined ? {} : { onSeekForward }),
  ...(onRateUp === undefined ? {} : { onRateUp }),
  ...(onRateDown === undefined ? {} : { onRateDown }),
  ...(onStop === undefined ? {} : { onStop }),
  ...(onToggleLoop === undefined ? {} : { onToggleLoop }),
 };
}

export enum ListeningShortcutAction {
 Confirm = "confirm",
 Next = "next",
 PlayToggle = "play-toggle",
 Previous = "previous",
 Repeat = "repeat",
 Stop = "stop",
 ToggleLoop = "toggle-loop",
 SeekBack = "seek-back",
 SeekForward = "seek-forward",
 RateUp = "rate-up",
 RateDown = "rate-down",
}

type ListeningShortcutEvent = Pick<
 KeyboardEvent,
 "altKey" | "code" | "ctrlKey" | "key" | "metaKey" | "shiftKey"
>;

function isEditableTarget(target: EventTarget | null): boolean {
 if (!(target instanceof HTMLElement)) return false;
 return (
  target.isContentEditable ||
  target instanceof HTMLInputElement ||
  target instanceof HTMLTextAreaElement ||
  target instanceof HTMLSelectElement
 );
}

function resolveNumberShortcutValue(value: string): ListeningShortcutAction | null {
 switch (value) {
  case "Digit1":
  case "Numpad1":
  case "1":
   return ListeningShortcutAction.Previous;
  case "Digit2":
  case "Numpad2":
  case "2":
   return ListeningShortcutAction.PlayToggle;
  case "Digit3":
  case "Numpad3":
  case "3":
   return ListeningShortcutAction.Repeat;
  case "Digit4":
  case "Numpad4":
  case "4":
   return ListeningShortcutAction.Next;
  case "Digit5":
  case "Numpad5":
  case "5":
   return ListeningShortcutAction.ToggleLoop;
  case "Digit6":
  case "Numpad6":
  case "6":
   return ListeningShortcutAction.Confirm;
  default:
   return null;
 }
}

function resolveNumberShortcut(event: ListeningShortcutEvent): ListeningShortcutAction | null {
 return resolveNumberShortcutValue(event.code) ?? resolveNumberShortcutValue(event.key);
}

export function resolveListeningShortcut(
 event: ListeningShortcutEvent,
 editable: boolean,
): ListeningShortcutAction | null {
 const modifier = event.ctrlKey || event.metaKey;
 if (modifier && event.key === "Enter") return ListeningShortcutAction.Confirm;
 if (
  modifier &&
  (event.key === "ArrowRight" || event.key === "]" || event.code === "BracketRight")
 ) {
  return ListeningShortcutAction.Next;
 }
 if (modifier && (event.key === "ArrowLeft" || event.key === "[" || event.code === "BracketLeft")) {
  return ListeningShortcutAction.Previous;
 }
 if (
  (modifier || event.altKey) &&
  (event.key.toLocaleLowerCase("en") === "r" || event.code === "KeyR")
 ) {
  return ListeningShortcutAction.Repeat;
 }
 if ((modifier || event.altKey) && (event.code === "Space" || event.key === " ")) {
  return ListeningShortcutAction.PlayToggle;
 }
 // Option/Alt combinations work like a video player and never reach the IME.
 if (event.altKey && !modifier) {
  if (event.key === "ArrowLeft") return ListeningShortcutAction.SeekBack;
  if (event.key === "ArrowRight") return ListeningShortcutAction.SeekForward;
  if (event.key === "ArrowUp") return ListeningShortcutAction.RateUp;
  if (event.key === "ArrowDown") return ListeningShortcutAction.RateDown;
  if (event.code === "KeyL") return ListeningShortcutAction.ToggleLoop;
 }
 if (event.key === "Escape") return ListeningShortcutAction.Stop;

 // While editing in an input/textarea, all plain keys (including numbers 1-6, Space, letters)
 // must be passed through so the user can type numbers (e.g. 1989年, 10月, 30日)
 // and use IME candidate selection without shortcut collisions.
 if (editable && !event.altKey) return null;

 const numberShortcut = resolveNumberShortcut(event);
 if (numberShortcut !== null) return numberShortcut;

 if (event.code === "Space" || event.key === " ") return ListeningShortcutAction.PlayToggle;
 if (event.key === "ArrowLeft") return ListeningShortcutAction.Previous;
 if (event.key === "ArrowRight") return ListeningShortcutAction.Next;
 if (event.key.toLocaleLowerCase("en") === "r") return ListeningShortcutAction.Repeat;
 if (event.key.toLocaleLowerCase("en") === "l") return ListeningShortcutAction.ToggleLoop;
 return null;
}

export function runListeningShortcutAction(
 action: ListeningShortcutAction,
 handlers: ListeningHotkeyHandlers,
): boolean {
 switch (action) {
  case ListeningShortcutAction.Confirm:
   if (handlers.onConfirm === undefined) return false;
   handlers.onConfirm();
   return true;
  case ListeningShortcutAction.Next:
   handlers.onNext();
   return true;
  case ListeningShortcutAction.PlayToggle:
   handlers.onPlayToggle();
   return true;
  case ListeningShortcutAction.Previous:
   handlers.onPrevious();
   return true;
  case ListeningShortcutAction.Repeat:
   handlers.onRepeat();
   return true;
  case ListeningShortcutAction.Stop:
   if (handlers.onStop === undefined) return false;
   handlers.onStop();
   return true;
  case ListeningShortcutAction.ToggleLoop:
   if (handlers.onToggleLoop === undefined) return false;
   handlers.onToggleLoop();
   return true;
  case ListeningShortcutAction.SeekBack:
   if (handlers.onSeekBack === undefined) return false;
   handlers.onSeekBack();
   return true;
  case ListeningShortcutAction.SeekForward:
   if (handlers.onSeekForward === undefined) return false;
   handlers.onSeekForward();
   return true;
  case ListeningShortcutAction.RateUp:
   if (handlers.onRateUp === undefined) return false;
   handlers.onRateUp();
   return true;
  case ListeningShortcutAction.RateDown:
   if (handlers.onRateDown === undefined) return false;
   handlers.onRateDown();
   return true;
 }
}

export function useListeningHotkeys({
 enabled = true,
 onConfirm,
 onNext,
 onPlayToggle,
 onPrevious,
 onRepeat,
 onStop,
 onToggleLoop,
 onSeekBack,
 onSeekForward,
 onRateUp,
 onRateDown,
}: ListeningHotkeyHandlers): void {
 useEffect(() => {
  if (!enabled) return;

  let controlDownTime = 0;
  let controlComboUsed = false;
  let isControlActive = false;

  const handleKeyDown = (event: KeyboardEvent) => {
   if (event.key === "Control") {
    isControlActive = true;
    controlDownTime = event.timeStamp;
    controlComboUsed = false;
   } else if (isControlActive) {
    controlComboUsed = true;
   }

   if (event.defaultPrevented || event.isComposing || isEditableTarget(event.target)) return;
   const action = resolveListeningShortcut(event, false);
   if (action === null) return;
   const handled = runListeningShortcutAction(
    action,
    createListeningHotkeyHandlers({
     onConfirm,
     onNext,
     onPlayToggle,
     onPrevious,
     onRepeat,
     onStop,
     onToggleLoop,
     onSeekBack,
     onSeekForward,
     onRateUp,
     onRateDown,
    }),
   );
   if (!handled) return;
   event.preventDefault();
  };

  const handleKeyUp = (event: KeyboardEvent) => {
   if (event.defaultPrevented) return;
   if (event.key === "Control" && isControlActive) {
    const isTap = !controlComboUsed && event.timeStamp - controlDownTime < 600;
    isControlActive = false;
    if (isTap && !isEditableTarget(event.target)) {
     onPlayToggle();
     event.preventDefault();
    }
   }
  };

  document.addEventListener("keydown", handleKeyDown, true);
  document.addEventListener("keyup", handleKeyUp, true);
  return () => {
   document.removeEventListener("keydown", handleKeyDown, true);
   document.removeEventListener("keyup", handleKeyUp, true);
  };
 }, [
  enabled,
  onConfirm,
  onNext,
  onPlayToggle,
  onPrevious,
  onRepeat,
  onStop,
  onToggleLoop,
  onSeekBack,
  onSeekForward,
  onRateUp,
  onRateDown,
 ]);
}
