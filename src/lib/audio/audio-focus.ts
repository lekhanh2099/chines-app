/**
 * One audible source at a time across the app (main window and its Picture-in-
 * Picture document share this module). A player claims focus right before it
 * starts sound; the previous holder's `yieldFocus` is called so it goes quiet.
 */
let holder: (() => void) | null = null;

export function claimAudioFocus(yieldFocus: () => void): void {
 if (holder === yieldFocus) return;
 const previous = holder;
 holder = yieldFocus;
 previous?.();
}

/** Called by a player that stops or unmounts, so it is not asked to yield later. */
export function releaseAudioFocus(yieldFocus: () => void): void {
 if (holder === yieldFocus) holder = null;
}
