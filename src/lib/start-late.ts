/** Leaves the network and the processor to the page first. */
const START_DELAY_MS = 3_000;

/**
 * Starts a background agent whose code is a separate download, so that no page waits for it.
 * Returns the function that ends it.
 */
export function startLate(start: (signal: AbortSignal) => Promise<void>) {
 const lifetime = new AbortController();
 const { signal } = lifetime;
 const attempt = async () => {
  try {
   await start(signal);
  } catch {
   // Without a network the code may be missing; the agent starts when the network is back.
   window.addEventListener("online", () => void attempt(), { once: true, signal });
  }
 };
 const timer = window.setTimeout(() => void attempt(), START_DELAY_MS);
 return () => {
  window.clearTimeout(timer);
  lifetime.abort();
 };
}
