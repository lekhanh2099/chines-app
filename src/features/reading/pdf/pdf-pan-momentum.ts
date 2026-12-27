type PanSample = { x: number; y: number; time: number };

/** Speed is measured over the last moments of the pan… */
const SAMPLE_WINDOW_MS = 120;
/** …and a finger that rested this long before lifting does not fling. */
const REST_MS = 80;
/** Share of the speed left after each millisecond, close to iOS's own scrolling. */
const DECAY_PER_MS = 0.998;
const MIN_SPEED_PX_PER_MS = 0.05;
/** Longest frame counted, so a stalled page does not jump when it resumes. */
const MAX_FRAME_MS = 32;

/** The speed of a pan when the finger lifts at `time`, in pixels per millisecond. */
export function panReleaseVelocity(samples: readonly PanSample[], time: number) {
 const first = samples[0];
 const last = samples.at(-1);
 const elapsed = first && last ? last.time - first.time : 0;
 if (!first || !last || elapsed <= 0 || time - last.time > REST_MS) return { x: 0, y: 0 };
 return { x: (last.x - first.x) / elapsed, y: (last.y - first.y) / elapsed };
}

/**
 * Keeps the page gliding after a finger pans it while a pen tool is active:
 * the ink layer takes every touch then, so the browser's own scrolling (and
 * its momentum) is off.
 */
export function createPdfPanMomentum() {
 let samples: PanSample[] = [];
 let frame = 0;
 let scroll = (_x: number, _y: number) => {};

 return {
  track(scrollArea: Element, sample: PanSample) {
   scroll = (x, y) => scrollArea.scrollBy({ left: x, top: y, behavior: "instant" });
   samples = [...samples.filter(({ time }) => sample.time - time <= SAMPLE_WINDOW_MS), sample];
  },
  release(time: number) {
   const velocity = panReleaseVelocity(samples, time);
   samples = [];
   let last = performance.now();
   const glide = (now: number) => {
    const elapsed = Math.min(MAX_FRAME_MS, Math.max(0, now - last));
    last = now;
    scroll(-velocity.x * elapsed, -velocity.y * elapsed);
    const decay = DECAY_PER_MS ** elapsed;
    velocity.x *= decay;
    velocity.y *= decay;
    frame =
     Math.hypot(velocity.x, velocity.y) > MIN_SPEED_PX_PER_MS ? requestAnimationFrame(glide) : 0;
   };
   if (Math.hypot(velocity.x, velocity.y) > MIN_SPEED_PX_PER_MS) {
    frame = requestAnimationFrame(glide);
   }
  },
  stop() {
   cancelAnimationFrame(frame);
   frame = 0;
   samples = [];
  },
 };
}
