import { silentClipSrc } from "./vocab-recording";

/** One element for the whole visit, like the one of the player. */
const keeper: { audio?: HTMLAudioElement } = {};

/**
 * Repeats silence beside the player for as long as it is on. Chrome on Android gives up the
 * notification, and with it the right to sound behind a locked screen, when no element plays for a
 * moment: at the end of a recording, until the next one is loaded. Android does not let it start
 * again from there, so the list would end after one track.
 */
export function keepMediaSession() {
 if (!/android/iu.test(navigator.userAgent)) return;
 if (!keeper.audio) {
  keeper.audio = new Audio(silentClipSrc());
  keeper.audio.loop = true;
 }
 // Refused, the list still plays, only without this help.
 keeper.audio.play().catch(() => {});
}

/** Without a sound of the player, the phone must see it as paused. */
export function releaseMediaSession() {
 keeper.audio?.pause();
}
