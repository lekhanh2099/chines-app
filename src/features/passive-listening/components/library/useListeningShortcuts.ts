import { useEffect, useState } from "react";

import {
 LessonAudioShortcutAction,
 resolveLessonAudioShortcutFromDomEvent,
} from "@/features/hanzihome/listening/lesson-audio-shortcuts";

import { listeningPlayer } from "../../runtime/listening-player";
import { LISTENING_RATES, listeningPlayerStore } from "../../runtime/listening-player-store";

const SEEK_STEP_SEC = 5;

function seekBy(seconds: number) {
 listeningPlayer.seekTo(listeningPlayerStore.state.positionSec + seconds);
}

function stepRate(step: number) {
 const rate = LISTENING_RATES[LISTENING_RATES.indexOf(listeningPlayerStore.state.rate) + step];
 if (rate !== undefined) listeningPlayer.setRate(rate);
}

const commands: Partial<Record<LessonAudioShortcutAction, () => void>> = {
 [LessonAudioShortcutAction.TogglePlay]: () => listeningPlayer.toggle(),
 [LessonAudioShortcutAction.SeekBack]: () => seekBy(-SEEK_STEP_SEC),
 [LessonAudioShortcutAction.SeekForward]: () => seekBy(SEEK_STEP_SEC),
 [LessonAudioShortcutAction.PreviousTrack]: () => listeningPlayer.previous(),
 [LessonAudioShortcutAction.NextTrack]: () => listeningPlayer.next(),
 [LessonAudioShortcutAction.RateDown]: () => stepRate(-1),
 [LessonAudioShortcutAction.RateUp]: () => stepRate(1),
};

/**
 * The keys of the lesson player for the playlist. `useLessonAudioShortcuts` itself also takes
 * Escape, which has nothing to do here and has to reach the rest of the app.
 *
 * A click leaves the focus on a button, and Space would press that button again. The result goes on
 * the root of the page: there Space plays and pauses, until Tab shows that the focus means something.
 */
export function useListeningShortcuts(enabled: boolean) {
 const [movesFocus, setMovesFocus] = useState(false);

 useEffect(() => {
  if (!enabled) return;
  const handleKeyDown = (event: KeyboardEvent) => {
   if (event.key === "Tab") setMovesFocus(true);
   const action = resolveLessonAudioShortcutFromDomEvent({
    event,
    doc: document,
    hasTrackNavigation: true,
   });
   const command = action === null ? undefined : commands[action];
   if (!command) return;
   event.preventDefault();
   event.stopPropagation();
   command();
  };
  const handlePointerDown = () => setMovesFocus(false);
  document.addEventListener("keydown", handleKeyDown, true);
  document.addEventListener("pointerdown", handlePointerDown, true);
  return () => {
   document.removeEventListener("keydown", handleKeyDown, true);
   document.removeEventListener("pointerdown", handlePointerDown, true);
  };
 }, [enabled]);

 return { "data-lesson-audio-transport": enabled && !movesFocus ? "" : undefined };
}
