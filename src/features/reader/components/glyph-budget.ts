"use client";

import { createContext, useContext } from "react";

import { useNearViewport } from "@/components/layout/scroll/useNearViewport";

/**
 * How many more Hanzi may render with their per-character actions right away. A page that shows a
 * long text provides a budget: its first screen arrives complete, and the text after it stays plain
 * until the learner comes near it. Without a budget every text is complete from the start.
 */
const GlyphBudgetContext = createContext(Number.POSITIVE_INFINITY);

export const GlyphBudgetProvider = GlyphBudgetContext.Provider;

const hanPattern = /\p{Script=Han}/gu;

/** Hands each text of a list the budget that the texts before it leave. */
export function splitGlyphBudget(budget: number, texts: readonly string[]): number[] {
 let left = budget;
 return texts.map((text) => {
  const own = left;
  if (left > 0 && Number.isFinite(left)) {
   left = Math.max(0, left - (text.match(hanPattern)?.length ?? 0));
  }
  return own;
 });
}

export function useGlyphBudget(): number {
 return useContext(GlyphBudgetContext);
}

/** Whether a text renders its per-character actions now; `observe` goes on its plain stand-in. */
export function useDeferredGlyphs() {
 return useNearViewport(useGlyphBudget() > 0);
}
