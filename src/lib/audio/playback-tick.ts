/** Ten reports a second keep a progress bar smooth without redrawing on every frame. */
const POSITION_STEP_MS = 100;
/** Keeps retries short but bounded while the audio clock trails the timer near a boundary. */
const MIN_STEP_MS = 10;

/**
 * How long a player can sleep before a playing recording needs attention: until
 * the next position report, or sooner when playback reaches `boundarySec` first.
 * A timer replaces a frame loop, so the span also ends on time while its page is
 * hidden behind the Picture-in-Picture window.
 */
export function playbackTickDelay(
 currentSec: number,
 boundarySec: number,
 playbackRate: number,
): number {
 const untilBoundaryMs = ((boundarySec - currentSec) * 1000) / playbackRate;
 return Math.min(POSITION_STEP_MS, Math.max(MIN_STEP_MS, untilBoundaryMs));
}
