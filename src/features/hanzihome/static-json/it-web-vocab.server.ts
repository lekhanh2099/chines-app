import "server-only";

import { z } from "zod";

import {
 itWebCorpusSchema,
 itWebGroupSchema,
 itWebWordDetailsSchema,
 type ItWebVocabCorpus,
} from "./it-web-vocab";
import itWebVocabSeed from "./it-web-vocab.json";
import { placeWords } from "./lesson-words";
import { wordReferenceSchema } from "./textbook-source";
import { getStoreWords } from "./words-static-content";

const itWebCorpusSourceSchema = itWebCorpusSchema.extend({
 groups: z.array(
  itWebGroupSchema.extend({
   items: z.array(wordReferenceSchema.extend(itWebWordDetailsSchema.shape)),
  }),
 ),
});

const _itWebCorpus: ItWebVocabCorpus[] = [];

/** The IT word list with the shared words written in. */
export function getItWebVocabCorpus(): ItWebVocabCorpus {
 if (_itWebCorpus.length === 0) {
  const corpus = itWebCorpusSourceSchema.parse(itWebVocabSeed);
  const store = getStoreWords();
  _itWebCorpus.push({
   ...corpus,
   groups: corpus.groups.map((group) => ({
    ...group,
    items: group.items.map(({ word, otherWords, ...item }) => ({
     ...item,
     ...placeWords({ word, otherWords }, store),
    })),
   })),
  });
 }
 const [corpus] = _itWebCorpus;
 return corpus;
}
