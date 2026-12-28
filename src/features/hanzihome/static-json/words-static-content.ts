import { z } from "zod";

import { storeWordSchema, type StoreWord } from "./textbook-catalog";
import wordsSeed from "./words.json";

const _words: ReadonlyMap<string, StoreWord>[] = [];

/**
 * The shared word store: every word the app teaches, once, by its permanent id. Keep this module out
 * of the client bundle; lessons, drills and lists reach the client with their words written in.
 */
export function getStoreWords(): ReadonlyMap<string, StoreWord> {
 if (_words.length === 0) {
  _words.push(
   new Map(
    z
     .array(storeWordSchema)
     .parse(wordsSeed)
     .map((word) => [word.id, word]),
   ),
  );
 }
 const [words] = _words;
 return words;
}
