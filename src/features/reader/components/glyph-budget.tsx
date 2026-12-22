"use client";

import {
 createContext,
 useContext,
 useLayoutEffect,
 useState,
 useSyncExternalStore,
 type ReactNode,
} from "react";

import {
 CHARACTERS_PER_FRAME,
 showContentOnScreen,
 useNearViewport,
} from "@/components/layout/scroll/useNearViewport";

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

/**
 * Whether a text renders its per-character actions now; `observe` goes on its plain stand-in. A
 * `required` text does not wait until the learner comes near.
 */
export function useDeferredGlyphs(required = false) {
 return useNearViewport(useGlyphBudget() > 0, required);
}

/** Whether whole blocks, not only their Hanzi, wait until the learner comes near them. */
const WaitingBlocksContext = createContext(false);

/**
 * Content that opens in the browser. Its blocks start as light stand-ins; those on screen turn
 * complete before the first paint, the others in small steps as the learner comes near them.
 */
export function WaitingBlocks({ children }: { children: ReactNode }) {
 // A microtask runs before the paint, and after the effects, which may scroll the view.
 useLayoutEffect(() => queueMicrotask(showContentOnScreen), []);
 return (
  <WaitingBlocksContext.Provider value>
   <GlyphBudgetProvider value={0}>{children}</GlyphBudgetProvider>
  </WaitingBlocksContext.Provider>
 );
}

const neverChanges = () => () => {};

/**
 * A view that is longer than the screen. The server does not know the screen, so its HTML holds
 * every block and `budget` Hanzi with their actions; a view that opens in the browser starts with
 * what is on screen.
 */
export function LongView({ budget, children }: { budget: number; children: ReactNode }) {
 const inBrowser = useSyncExternalStore(
  neverChanges,
  () => true,
  () => false,
 );
 // Hydration ends with a render in the browser, but the view opened with the server's HTML.
 const [opensInBrowser] = useState(inBrowser);
 return opensInBrowser ? (
  <WaitingBlocks>{children}</WaitingBlocks>
 ) : (
  <GlyphBudgetProvider value={budget}>{children}</GlyphBudgetProvider>
 );
}

/**
 * A block of a `LongView`. While it waits, `standIn` shows its text at the same anchors and at
 * about the same height, in an element that takes `observe` as its ref.
 */
export function DeferredBlock({
 standIn,
 children,
}: {
 standIn: (observe: ReturnType<typeof useNearViewport>["observe"]) => ReactNode;
 children: ReactNode;
}) {
 const waits = useContext(WaitingBlocksContext);
 const { near, observe } = useNearViewport(!waits);
 if (!near) return standIn(observe);
 return waits ? (
  <GlyphBudgetProvider value={CHARACTERS_PER_FRAME}>{children}</GlyphBudgetProvider>
 ) : (
  children
 );
}
