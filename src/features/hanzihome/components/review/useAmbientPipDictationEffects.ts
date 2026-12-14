"use client";

import { useEffect, useRef } from "react";
import {
 DEFAULT_VIETNAMESE_VOICE,
 prefetchMandarinAudio,
} from "@/features/hanzihome/hooks/useFastMandarinSpeech";
import {
 createListeningHotkeyHandlers,
 resolveListeningShortcut,
 runListeningShortcutAction,
} from "@/features/hanzihome/listening/useListeningHotkeys";
import { getVocabDisplayMeaning } from "@/features/hanzihome/utils/vocab-item";
import type { AmbientPipDictationSession } from "./useAmbientPipDictationSession";

type PipShortcutEvent = Pick<
 KeyboardEvent,
 "altKey" | "code" | "ctrlKey" | "key" | "metaKey" | "shiftKey"
>;

export type PipDictationShortcutContext = {
 dictationMode: AmbientPipDictationSession["dictationMode"];
 handleCheck: AmbientPipDictationSession["handleCheck"];
 handleEditAgain: AmbientPipDictationSession["handleEditAgain"];
 handleNext: AmbientPipDictationSession["handleNext"];
 handlePrev: AmbientPipDictationSession["handlePrev"];
 handleSeekBack: AmbientPipDictationSession["handleSeekBack"];
 handleSeekForward: AmbientPipDictationSession["handleSeekForward"];
 handleStepRate: AmbientPipDictationSession["handleStepRate"];
 handleToggleHint: AmbientPipDictationSession["handleToggleHint"];
 handleToggleLoop: AmbientPipDictationSession["handleToggleLoop"];
 handleTogglePlayback: AmbientPipDictationSession["handleTogglePlayback"];
 hasRecording: boolean;
 isChecked: boolean;
 isPlaying: boolean;
 playCurrentAudio: AmbientPipDictationSession["playCurrentAudio"];
 stop: AmbientPipDictationSession["stop"];
};

/** Executes one PiP dictation keydown shortcut and returns true when handled. */
export function runPipDictationShortcut(
 event: PipShortcutEvent,
 isInteractive: boolean,
 context: PipDictationShortcutContext,
): boolean {
 if (
  event.altKey &&
  !event.ctrlKey &&
  !event.metaKey &&
  (event.code === "KeyH" || event.key.toLocaleLowerCase("en") === "h")
 ) {
  context.handleToggleHint();
  return true;
 }

 if (
  !isInteractive &&
  event.key === "Enter" &&
  !event.ctrlKey &&
  !event.metaKey &&
  !event.altKey &&
  !event.shiftKey
 ) {
  if (context.isChecked) {
   context.handleNext();
  } else {
   context.handleCheck();
  }
  return true;
 }

 const action = resolveListeningShortcut(event, isInteractive);
 if (action === null) return false;

 return runListeningShortcutAction(
  action,
  createListeningHotkeyHandlers({
   onConfirm: () => {
    if (context.isChecked) context.handleNext();
    else context.handleCheck();
   },
   onNext: context.handleNext,
   onPlayToggle: context.handleTogglePlayback,
   onPrevious: context.handlePrev,
   onRepeat: context.playCurrentAudio,
   onSeekBack: context.hasRecording ? context.handleSeekBack : undefined,
   onSeekForward: context.hasRecording ? context.handleSeekForward : undefined,
   onRateUp: () => context.handleStepRate(1),
   onRateDown: () => context.handleStepRate(-1),
   onToggleLoop: context.dictationMode === "meaning-to-zh" ? undefined : context.handleToggleLoop,
   onStop: context.isChecked
    ? context.handleEditAgain
    : context.isPlaying
      ? context.stop
      : undefined,
  }),
 );
}

/**
 * Window-level dictation shortcuts scoped to the card's own document (both main
 * window and Document Picture-in-Picture), plus input focus restoration.
 */
export function useAmbientPipDictationKeyboard({
 currentIndex,
 dictationMode,
 handleCheck,
 handleEditAgain,
 handleNext,
 handlePrev,
 handleSeekBack,
 handleSeekForward,
 handleStepRate,
 handleToggleHint,
 handleToggleLoop,
 handleTogglePlayback,
 hasRecording,
 inputRef,
 isChecked,
 isCompleted,
 isPlaying,
 playCurrentAudio,
 stop,
}: AmbientPipDictationSession) {
 const rootRef = useRef<HTMLDivElement>(null);

 useEffect(() => {
  const targetWindow = rootRef.current?.ownerDocument.defaultView;
  if (!targetWindow) return;

  let controlDownTime = 0;
  let controlComboUsed = false;
  let isControlActive = false;

  const isTargetInsideCard = (target: EventTarget | null): boolean => {
   const root = rootRef.current;
   if (!root || !(target instanceof targetWindow.Node)) return true;
   return target === root.ownerDocument.body || root.contains(target);
  };

  const handleWindowKeyDown = (event: KeyboardEvent) => {
   if (event.key === "Control") {
    if (!event.repeat && isTargetInsideCard(event.target)) {
     isControlActive = true;
     controlDownTime = event.timeStamp;
     controlComboUsed = false;
    }
    return;
   }
   if (isControlActive) {
    controlComboUsed = true;
   }

   if (event.defaultPrevented || event.isComposing || isCompleted) return;
   if (!isTargetInsideCard(event.target)) return;

   const isEditable =
    event.target instanceof targetWindow.HTMLInputElement ||
    event.target instanceof targetWindow.HTMLTextAreaElement ||
    event.target instanceof targetWindow.HTMLSelectElement ||
    (event.target instanceof targetWindow.HTMLElement && event.target.isContentEditable);
   const isInteractive =
    isEditable ||
    event.target instanceof targetWindow.HTMLButtonElement ||
    event.target instanceof targetWindow.HTMLAnchorElement;

   const handled = runPipDictationShortcut(event, isInteractive, {
    dictationMode,
    handleCheck,
    handleEditAgain,
    handleNext,
    handlePrev,
    handleSeekBack,
    handleSeekForward,
    handleStepRate,
    handleToggleHint,
    handleToggleLoop,
    handleTogglePlayback,
    hasRecording,
    isChecked,
    isPlaying,
    playCurrentAudio,
    stop,
   });
   if (handled) {
    event.preventDefault();
   }
  };

  const handleWindowKeyUp = (event: KeyboardEvent) => {
   if (event.key !== "Control" || !isControlActive) return;
   const isTap = !controlComboUsed && event.timeStamp - controlDownTime < 600;
   isControlActive = false;
   if (
    isTap &&
    !event.defaultPrevented &&
    !event.isComposing &&
    !isCompleted &&
    isTargetInsideCard(event.target)
   ) {
    event.preventDefault();
    handleTogglePlayback();
   }
  };

  targetWindow.addEventListener("keydown", handleWindowKeyDown);
  targetWindow.addEventListener("keyup", handleWindowKeyUp);
  return () => {
   targetWindow.removeEventListener("keydown", handleWindowKeyDown);
   targetWindow.removeEventListener("keyup", handleWindowKeyUp);
  };
 }, [
  dictationMode,
  handleCheck,
  handleEditAgain,
  handleNext,
  handlePrev,
  handleSeekBack,
  handleSeekForward,
  handleStepRate,
  handleToggleHint,
  handleToggleLoop,
  handleTogglePlayback,
  hasRecording,
  isChecked,
  isCompleted,
  isPlaying,
  playCurrentAudio,
  stop,
 ]);

 // Keep input focused without scrolling when card changes or editing resumes
 useEffect(() => {
  if (
   !isCompleted &&
   inputRef.current &&
   inputRef.current.ownerDocument.activeElement !== inputRef.current
  ) {
   inputRef.current.focus({ preventScroll: true });
  }
 }, [currentIndex, isCompleted, inputRef]);

 return rootRef;
}

/** Auto-speaks each new word, prefetches the next two, and stops speech on unmount. */
export function useAmbientPipDictationSpeech({
 isAutoSpeak,
 currentItem,
 isCompleted,
 dictationMode,
 playCurrentAudio,
 speechRate,
 currentIndex,
 activeItems,
 totalCount,
 cancelAutoNext,
 stop,
}: AmbientPipDictationSession) {
 const playCurrentAudioRef = useRef(playCurrentAudio);
 useEffect(() => {
  playCurrentAudioRef.current = playCurrentAudio;
 }, [playCurrentAudio]);

 // Speak audio on word load (rate changes adjust playback smoothly without restarting)
 useEffect(() => {
  if (isAutoSpeak && currentItem && !isCompleted && dictationMode !== "meaning-to-zh") {
   playCurrentAudioRef.current();
  }
 }, [currentIndex, currentItem, dictationMode, isAutoSpeak, isCompleted]);

 // Background prefetch upcoming audio
 useEffect(() => {
  if (totalCount === 0 || isCompleted) return;
  const upcoming = activeItems.slice(currentIndex + 1, currentIndex + 3);
  if (dictationMode === "vi-to-zh") {
   const viTexts = upcoming.map((it) => getVocabDisplayMeaning(it)).filter(Boolean);
   prefetchMandarinAudio(viTexts, DEFAULT_VIETNAMESE_VOICE, speechRate);
  } else {
   const zhTexts = upcoming
    .filter((it) => it.recording === undefined)
    .map((it) => it.hanzi)
    .filter(Boolean);
   prefetchMandarinAudio(zhTexts, undefined, speechRate);
  }
 }, [currentIndex, activeItems, totalCount, isCompleted, speechRate, dictationMode]);

 useEffect(() => {
  return () => {
   cancelAutoNext();
   stop();
  };
 }, [cancelAutoNext, stop]);
}
