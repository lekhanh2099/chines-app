import type { CSSProperties } from "react";

export type ReaderSelectionMode = "quick" | "note" | "more";
export type HighlightColor = "yellow" | "green" | "blue" | "pink";

export const HIGHLIGHT_COLORS: ReadonlyArray<{
 color: HighlightColor;
 label: string;
 swatchStyle: CSSProperties;
}> = [
 {
  color: "yellow",
  label: "Vàng",
  swatchStyle: { backgroundColor: "var(--color-warning)" },
 },
 {
  color: "green",
  label: "Xanh lá",
  swatchStyle: { backgroundColor: "var(--color-success)" },
 },
 {
  color: "blue",
  label: "Xanh biển",
  swatchStyle: { backgroundColor: "var(--color-info)" },
 },
 {
  color: "pink",
  label: "Hồng",
  swatchStyle: { backgroundColor: "var(--color-purple)" },
 },
];

/** Replaces the item with the same id, or appends it when it is new. */
export function upsertById<T extends { id: string }>(items: readonly T[], item: T): T[] {
 const exists = items.some((current) => current.id === item.id);
 return exists
  ? items.map((current) => (current.id === item.id ? item : current))
  : [...items, item];
}

/** Drops the item with the given id. */
export function removeById<T extends { id: string }>(items: readonly T[], id: string): T[] {
 return items.filter((item) => item.id !== id);
}
