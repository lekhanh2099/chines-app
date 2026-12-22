import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

const artwork = { inserted: vi.fn() };

function stubPage({ reducedMotion = false } = {}) {
 const dialog = {
  open: false,
  showModal() {
   this.open = true;
  },
  getAnimations: vi.fn(() => [{ finished: Promise.resolve() }]),
 };
 vi.stubGlobal("document", {
  querySelector: (selector: string) =>
   selector.includes("[data-account-artwork]") ? { replaceChildren: artwork.inserted } : dialog,
  importNode: (node: { source: string }) => node,
 });
 vi.stubGlobal("window", { matchMedia: () => ({ matches: reducedMotion }) });
 vi.stubGlobal(
  "DOMParser",
  class {
   parseFromString(source: string) {
    return { documentElement: { source } };
   }
  },
 );
 return dialog;
}

describe("account transition", () => {
 beforeEach(() => {
  vi.resetModules();
  artwork.inserted.mockClear();
 });

 afterEach(() => {
  vi.useRealTimers();
  vi.unstubAllGlobals();
 });

 it("downloads the artwork once and puts it in the dialog", async () => {
  stubPage();
  const fetchArtwork = vi.fn(async () => new Response("<svg/>"));
  vi.stubGlobal("fetch", fetchArtwork);
  const { openAccountTransition, preloadAccountTransition } = await import("./account-transition");

  await preloadAccountTransition();
  openAccountTransition();
  await preloadAccountTransition();

  expect(fetchArtwork).toHaveBeenCalledExactlyOnceWith("/zhuo-account.svg");
  expect(artwork.inserted).toHaveBeenCalledExactlyOnceWith({ source: "<svg/>" });
 });

 it("retries after a failed download", async () => {
  stubPage();
  const fetchArtwork = vi
   .fn<() => Promise<Response>>()
   .mockResolvedValueOnce(new Response(null, { status: 503 }))
   .mockResolvedValueOnce(new Response("<svg/>"));
  vi.stubGlobal("fetch", fetchArtwork);
  const { preloadAccountTransition } = await import("./account-transition");

  await preloadAccountTransition();
  expect(artwork.inserted).not.toHaveBeenCalled();
  await preloadAccountTransition();
  expect(artwork.inserted).toHaveBeenCalledOnce();
 });

 it("does not cover the page when the learner prefers less motion", async () => {
  const dialog = stubPage({ reducedMotion: true });
  const fetchArtwork = vi.fn();
  vi.stubGlobal("fetch", fetchArtwork);
  const { openAccountTransition } = await import("./account-transition");

  expect(openAccountTransition()).toBeNull();
  expect(dialog.open).toBe(false);
  expect(fetchArtwork).not.toHaveBeenCalled();
 });

 it("continues without artwork that never arrives", async () => {
  vi.useFakeTimers();
  stubPage();
  vi.stubGlobal(
   "fetch",
   vi.fn(() => new Promise(() => undefined)),
  );
  const { finishAccountTransition, openAccountTransition } = await import("./account-transition");
  const dialog = openAccountTransition();
  if (!dialog) throw new Error("The transition did not open");
  const finished = vi.fn();
  void finishAccountTransition(dialog).then(finished);

  await vi.advanceTimersByTimeAsync(1_000);
  expect(finished).not.toHaveBeenCalled();
  await vi.advanceTimersByTimeAsync(1_000);
  expect(finished).toHaveBeenCalledOnce();
 });
});
