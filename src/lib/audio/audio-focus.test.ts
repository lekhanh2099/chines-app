import { afterEach, describe, expect, it, vi } from "vitest";

import { claimAudioFocus, releaseAudioFocus } from "./audio-focus";

describe("audio focus", () => {
 const first = vi.fn();
 const second = vi.fn();
 afterEach(() => {
  releaseAudioFocus(first);
  releaseAudioFocus(second);
  vi.clearAllMocks();
 });

 it("silences the previous player when another one starts", () => {
  claimAudioFocus(first);
  claimAudioFocus(second);
  expect(first).toHaveBeenCalledTimes(1);
  expect(second).not.toHaveBeenCalled();
 });

 it("does not silence a player that claims again", () => {
  claimAudioFocus(first);
  claimAudioFocus(first);
  expect(first).not.toHaveBeenCalled();
 });

 it("forgets a released player", () => {
  claimAudioFocus(first);
  releaseAudioFocus(first);
  claimAudioFocus(second);
  expect(first).not.toHaveBeenCalled();
 });
});
