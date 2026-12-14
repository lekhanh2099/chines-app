import { describe, expect, it } from "vitest";

import { LessonAudioShortcutAction, resolveLessonAudioShortcut } from "./lesson-audio-shortcuts";

function keyEvent(
 key: string,
 code: string,
 overrides: Partial<
  Pick<
   KeyboardEvent,
   "altKey" | "ctrlKey" | "defaultPrevented" | "isComposing" | "metaKey" | "shiftKey"
  >
 > = {},
) {
 return {
  key,
  code,
  altKey: false,
  ctrlKey: false,
  defaultPrevented: false,
  isComposing: false,
  metaKey: false,
  shiftKey: false,
  ...overrides,
 };
}

const defaultFlags = {
 isEditable: false,
 isTransportControlTarget: false,
 isSpaceInteractiveTarget: false,
 isArrowInteractiveTarget: false,
 hasTrackNavigation: false,
 hasOpenDialog: false,
 hasOpenPopup: false,
};

describe("resolveLessonAudioShortcut", () => {
 it("maps Space, arrows, brackets and Escape for active audio playback", () => {
  expect(resolveLessonAudioShortcut({ ...defaultFlags, event: keyEvent(" ", "Space") })).toBe(
   LessonAudioShortcutAction.TogglePlay,
  );
  expect(
   resolveLessonAudioShortcut({ ...defaultFlags, event: keyEvent("ArrowLeft", "ArrowLeft") }),
  ).toBe(LessonAudioShortcutAction.SeekBack);
  expect(
   resolveLessonAudioShortcut({ ...defaultFlags, event: keyEvent("ArrowRight", "ArrowRight") }),
  ).toBe(LessonAudioShortcutAction.SeekForward);
  expect(
   resolveLessonAudioShortcut({
    ...defaultFlags,
    event: keyEvent("ArrowLeft", "ArrowLeft", { shiftKey: true }),
   }),
  ).toBe(LessonAudioShortcutAction.SeekBackLarge);
  expect(
   resolveLessonAudioShortcut({
    ...defaultFlags,
    event: keyEvent("ArrowRight", "ArrowRight", { shiftKey: true }),
   }),
  ).toBe(LessonAudioShortcutAction.SeekForwardLarge);
  expect(resolveLessonAudioShortcut({ ...defaultFlags, event: keyEvent("[", "BracketLeft") })).toBe(
   LessonAudioShortcutAction.RateDown,
  );
  expect(
   resolveLessonAudioShortcut({ ...defaultFlags, event: keyEvent("]", "BracketRight") }),
  ).toBe(LessonAudioShortcutAction.RateUp);
  expect(resolveLessonAudioShortcut({ ...defaultFlags, event: keyEvent("Escape", "Escape") })).toBe(
   LessonAudioShortcutAction.Release,
  );
 });

 it("switches Shift+ArrowLeft and Shift+ArrowRight to track navigation when multiple tracks exist", () => {
  expect(
   resolveLessonAudioShortcut({
    ...defaultFlags,
    hasTrackNavigation: true,
    event: keyEvent("ArrowLeft", "ArrowLeft", { shiftKey: true }),
   }),
  ).toBe(LessonAudioShortcutAction.PreviousTrack);
  expect(
   resolveLessonAudioShortcut({
    ...defaultFlags,
    hasTrackNavigation: true,
    event: keyEvent("ArrowRight", "ArrowRight", { shiftKey: true }),
   }),
  ).toBe(LessonAudioShortcutAction.NextTrack);
 });

 it("ignores editable targets, modifier shortcuts, composing input, prevented events and open dialogs", () => {
  expect(
   resolveLessonAudioShortcut({
    ...defaultFlags,
    isEditable: true,
    event: keyEvent(" ", "Space"),
   }),
  ).toBeNull();

  expect(
   resolveLessonAudioShortcut({
    ...defaultFlags,
    isEditable: true,
    event: keyEvent("ArrowRight", "ArrowRight"),
   }),
  ).toBeNull();

  expect(
   resolveLessonAudioShortcut({
    ...defaultFlags,
    event: keyEvent(" ", "Space", { ctrlKey: true }),
   }),
  ).toBeNull();

  expect(
   resolveLessonAudioShortcut({
    ...defaultFlags,
    event: keyEvent("ArrowRight", "ArrowRight", { metaKey: true }),
   }),
  ).toBeNull();

  expect(
   resolveLessonAudioShortcut({
    ...defaultFlags,
    event: keyEvent(" ", "Space", { isComposing: true }),
   }),
  ).toBeNull();

  expect(
   resolveLessonAudioShortcut({
    ...defaultFlags,
    event: keyEvent("ArrowLeft", "ArrowLeft", { defaultPrevented: true }),
   }),
  ).toBeNull();

  expect(
   resolveLessonAudioShortcut({
    ...defaultFlags,
    hasOpenDialog: true,
    hasOpenPopup: true,
    event: keyEvent(" ", "Space"),
   }),
  ).toBeNull();
 });

 it("preserves native Space on unrelated interactive controls while intercepting Space on player transport buttons", () => {
  expect(
   resolveLessonAudioShortcut({
    ...defaultFlags,
    isSpaceInteractiveTarget: true,
    event: keyEvent(" ", "Space"),
   }),
  ).toBeNull();

  expect(
   resolveLessonAudioShortcut({
    ...defaultFlags,
    isSpaceInteractiveTarget: true,
    isTransportControlTarget: true,
    event: keyEvent(" ", "Space"),
   }),
  ).toBe(LessonAudioShortcutAction.TogglePlay);
 });

 it("preserves arrow keys inside sliders, tablists and the draggable mini dock", () => {
  expect(
   resolveLessonAudioShortcut({
    ...defaultFlags,
    isArrowInteractiveTarget: true,
    event: keyEvent("ArrowLeft", "ArrowLeft"),
   }),
  ).toBeNull();

  expect(
   resolveLessonAudioShortcut({
    ...defaultFlags,
    isArrowInteractiveTarget: true,
    event: keyEvent("ArrowRight", "ArrowRight"),
   }),
  ).toBeNull();
 });

 it("lets Escape close open popups before releasing audio shortcuts", () => {
  expect(
   resolveLessonAudioShortcut({
    ...defaultFlags,
    hasOpenPopup: true,
    event: keyEvent("Escape", "Escape"),
   }),
  ).toBeNull();
 });
});
