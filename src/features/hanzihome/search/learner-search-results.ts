import { editPlacedWord } from "@/features/hanzihome/vocabulary-index/learner-words";
import {
 buildStoreLists,
 type LearnerStoreWords,
 type StoreListItem,
} from "@/features/hanzihome/vocabulary-index/store-lists";
import { vocabularyWordHref } from "@/features/hanzihome/vocabulary-index/vocabulary-index";

import type { HanziHomeSearchResponse, HanziHomeSearchResult } from "./types";

/** So many of the learner's words lead the results; the store page has all of them. */
const LEADING_WORDS = 10;

function wordResult({ id, entry }: StoreListItem): HanziHomeSearchResult[] {
 const { hanzi, pinyin, hanViet, occurrences } = entry;
 return occurrences.slice(0, 1).map((place) => ({
  item: {
   id: `store-word:${id}`,
   kind: "vocab",
   title: hanzi,
   subtitle: place.source.label,
   href: vocabularyWordHref(hanzi),
   word: {
    id: place.id,
    wordId: entry.id,
    hanzi,
    traditional: "",
    pinyin,
    hanviet: hanViet,
    meaning: place.meaning,
   },
  },
  score: 0,
 }));
}

/**
 * An answer of the server with the learner's part of the shared store. The server knows the words
 * as the content has them, so those that the learner added, or that only match as they wrote them,
 * are found here.
 */
export function addLearnerWords(
 answer: HanziHomeSearchResponse,
 learner: LearnerStoreWords,
): HanziHomeSearchResponse {
 const { all } = buildStoreLists({
  ...learner,
  query: answer.query,
  page: 1,
  storeItems: [],
  storeTotal: 0,
 });
 const isWordTab = answer.category === "all" || answer.category === "vocab";
 const { counts } = answer;
 return {
  ...answer,
  results: [
   ...(isWordTab ? all.items.slice(0, LEADING_WORDS).flatMap(wordResult) : []),
   ...answer.results.map(({ item, ...result }) => ({
    ...result,
    item: item.word ? { ...item, word: editPlacedWord(item.word, learner.edits) } : item,
   })),
  ],
  counts: { ...counts, all: counts.all + all.total, vocab: counts.vocab + all.total },
 };
}
