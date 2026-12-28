"use client";

import { useMemo, useState } from "react";

import { VocabPreviewRow } from "@/features/hanzihome/components/lesson-overview/overview/VocabPreviewRow";
import { VocabularyCardList } from "@/features/hanzihome/components/lesson-overview/overview/VocabularyCardList";
import { matchesVocabularyQuery } from "@/features/hanzihome/components/lesson-overview/overview/vocabulary-search";
import { useWordEdits } from "@/features/hanzihome/hooks/useLearningState";
import { editReaderVocabulary } from "@/features/hanzihome/vocabulary-index/learner-words";
import { VocabularyWordSheetProvider } from "@/features/hanzihome/vocabulary-index/VocabularyWordSheet";

import type { ReaderDocumentResource } from "@/features/reading/model/reading-document.schemas";

type ReaderVocabulary = ReaderDocumentResource["vocabulary"];

export function ReaderVocabularyPanel({ vocabulary }: { vocabulary: ReaderVocabulary }) {
 const [query, setQuery] = useState("");
 const edits = useWordEdits();
 const filteredVocabulary = useMemo(
  () =>
   editReaderVocabulary(vocabulary, edits).filter((item) =>
    matchesVocabularyQuery(query, [item.word, item.pinyin, item.meaning]),
   ),
  [edits, query, vocabulary],
 );

 return (
  <VocabularyWordSheetProvider words={filteredVocabulary.map((item) => item.word)}>
   <VocabularyCardList
    totalCount={vocabulary.length}
    query={query}
    onQueryChange={setQuery}
    resultCount={filteredVocabulary.length}
    actions={null}
   >
    {filteredVocabulary.map((item) => (
     <VocabPreviewRow
      key={item.id}
      hanzi={item.word}
      pinyin={item.pinyin}
      hanviet=""
      category=""
      meaning={item.meaning}
      place={item}
     />
    ))}
   </VocabularyCardList>
  </VocabularyWordSheetProvider>
 );
}
