/** One lesson audio source plays at a time across players, cue buttons and cue sequences. */
const activeStopCallbacks = new Set<() => void>();
const sharedCueAudioBySrc = new Map<string, HTMLAudioElement>();

export function registerLessonAudioStop(stop: () => void) {
 activeStopCallbacks.add(stop);
 return () => {
  activeStopCallbacks.delete(stop);
 };
}

export function pauseOtherLessonAudio(except?: () => void) {
 for (const stop of activeStopCallbacks) {
  if (stop !== except) stop();
 }
}

export function getSharedCueAudio(src: string): HTMLAudioElement | null {
 if (typeof Audio === "undefined") return null;
 const existing = sharedCueAudioBySrc.get(src);
 if (existing) return existing;
 const created = new Audio(src);
 created.preload = "auto";
 sharedCueAudioBySrc.set(src, created);
 return created;
}

export function findSharedCueAudio(src: string) {
 return sharedCueAudioBySrc.get(src);
}
