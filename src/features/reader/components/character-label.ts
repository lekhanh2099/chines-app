"use client";

import { useMessages, type Messages } from "next-intl";

/** Messages of the per-character actions, each with a `{character}` placeholder. */
export type CharacterLabelTemplates = Omit<
 Messages["Reader"]["document"]["text"],
 "openAnnotation"
>;

export function useCharacterLabelTemplates(): CharacterLabelTemplates {
 return useMessages().Reader.document.text;
}

/**
 * Names one character of a text. One lesson page names thousands of characters
 * on every render, and the message formatter serializes its arguments on each
 * call, so these labels fill their only placeholder directly.
 */
export function characterLabel(template: string, character: string): string {
 return template.replace("{character}", character);
}
