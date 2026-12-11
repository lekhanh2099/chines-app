"use client";

import { useCallback, useMemo, useReducer } from "react";

import type { GrammarViewModel, HanziHomeVocabItem } from "@/features/hanzihome/types";
import { getVocabDisplayMeaning, getVocabItemKey } from "@/features/hanzihome/utils/vocab-item";

export type ReviewDeckMode = "all" | "vocab" | "grammar";

type ReviewItemMap = {
 vocab: {
  type: "vocab";
  id: string;
  prompt: string;
  answer: string;
  source: HanziHomeVocabItem;
 };
 grammar: {
  type: "grammar";
  id: string;
  prompt: string;
  answer: string;
  source: GrammarViewModel;
 };
};
export type ReviewItem = ReviewItemMap[keyof ReviewItemMap];

type ReviewState = {
 index: number;
 revealed: boolean;
 completed: boolean;
};

type ReviewActionMap = {
 reveal: { type: "reveal" };
 previous: { type: "previous" };
 next: { type: "next"; itemCount: number };
 reset: { type: "reset" };
};
type ReviewAction = ReviewActionMap[keyof ReviewActionMap];

function reducer(state: ReviewState, action: ReviewAction): ReviewState {
 if (action.type === "reveal") {
  return { ...state, revealed: !state.revealed };
 }
 if (action.type === "reset") return { index: 0, revealed: false, completed: false };

 if (action.type === "previous") {
  return {
   index: Math.max(state.index - 1, 0),
   revealed: false,
   completed: false,
  };
 }

 const nextIndex = state.index + 1;

 return {
  index: nextIndex,
  revealed: false,
  completed: nextIndex >= action.itemCount,
 };
}

function seededRandom(seed: number) {
 let value = seed % 2147483647;
 if (value <= 0) value += 2147483646;

 return () => {
  value = (value * 16807) % 2147483647;
  return (value - 1) / 2147483646;
 };
}

function shuffleItems<T>(items: T[], seed: number): T[] {
 const nextItems = [...items];
 const random = seededRandom(seed);

 for (let index = nextItems.length - 1; index > 0; index -= 1) {
  const swapIndex = Math.floor(random() * (index + 1));
  const current = nextItems[index];
  nextItems[index] = nextItems[swapIndex];
  nextItems[swapIndex] = current;
 }

 return nextItems;
}

export function useVocabReviewSession(input: {
 vocab: HanziHomeVocabItem[];
 grammar: GrammarViewModel[];
 mode: ReviewDeckMode;
 shuffleSeed?: number;
}) {
 const items = useMemo<ReviewItem[]>(() => {
  const vocabItems: ReviewItem[] = input.vocab.map((item) => {
   return {
    type: "vocab",
    id: getVocabItemKey(item),
    prompt: item.hanzi,
    answer: [item.pinyin, item.meaning.hanviet, getVocabDisplayMeaning(item)]
     .filter(Boolean)
     .join(" · "),
    source: item,
   };
  });

  const grammarItems: ReviewItem[] = input.grammar.map((item) => ({
   type: "grammar",
   id: item.id,
   prompt: item.cleanTitle,
   answer: item.core || item.structuresView[0] || "Chưa có mô tả.",
   source: item,
  }));

  const deckItems = [...vocabItems, ...grammarItems].filter((item) => {
   if (input.mode === "vocab") return item.type === "vocab";
   if (input.mode === "grammar") return item.type === "grammar";
   return true;
  });

  return input.shuffleSeed ? shuffleItems(deckItems, input.shuffleSeed) : deckItems;
 }, [input.grammar, input.mode, input.shuffleSeed, input.vocab]);

 const [state, dispatch] = useReducer(reducer, {
  index: 0,
  revealed: false,
  completed: false,
 });

 const reveal = useCallback(() => dispatch({ type: "reveal" }), []);
 const next = useCallback(
  () => dispatch({ type: "next", itemCount: items.length }),
  [items.length],
 );
 const previous = useCallback(() => dispatch({ type: "previous" }), []);
 const reset = useCallback(() => dispatch({ type: "reset" }), []);

 return {
  items,
  state,
  currentItem: items[state.index] || null,
  reveal,
  previous,
  next,
  reset,
 };
}
