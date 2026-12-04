"use client";

import { useMemo, useState } from "react";
import { useTranslations } from "next-intl";
import { z } from "zod";
import { Button } from "@/components/ui/actions/button";
import { matchesVocabularyQuery } from "@/features/hanzihome/components/lesson-overview/overview/vocabulary-search";
import {
 VocabularyListToolbar,
 VocabularyNoResults,
 VocabularyPipActions,
} from "@/features/hanzihome/components/lesson-overview/overview/VocabularyCardList";
import { SegmentedControl } from "@/components/ui/forms/segmented-control";
import { useLearningState } from "@/features/hanzihome/hooks/useLearningState";
import type { LessonDisplayMode } from "@/features/hanzihome/components/lesson-overview/types";
import type { TextbookLesson } from "@/features/hanzihome/static-json/textbook-catalog";
import type { HanziHomeLesson } from "@/features/hanzihome/types";
import { BusinessChineseSection } from "./BusinessChineseSection";
import { TextbookVocabularyPreview } from "./TextbookVocabularyPreview";
import type { BusinessChinesePipControls } from "./useBusinessChinesePip";

const vocabStatusFilterSchema = z.enum(["all", "learning", "hard", "known"]);
type VocabStatusFilter = z.output<typeof vocabStatusFilterSchema>;

/** Owns the vocab tab search query; it persists across tab switches within the lesson. */
export function useBusinessChineseVocabSearch(vocab: TextbookLesson["vocab"]) {
 const [vocabSearchQuery, setVocabSearchQuery] = useState("");
 const [statusFilter, setStatusFilter] = useState<VocabStatusFilter>("all");
 const progress = useLearningState().state.progress.vocab;
 const filteredVocab = useMemo(() => {
  return vocab.filter(
   (word) =>
    (statusFilter === "all" || (progress?.[word.id]?.status ?? "new") === statusFilter) &&
    matchesVocabularyQuery(vocabSearchQuery, [word.hanzi, word.pinyin, word.meaning, word.hanviet]),
  );
 }, [progress, statusFilter, vocab, vocabSearchQuery]);
 return { vocabSearchQuery, setVocabSearchQuery, statusFilter, setStatusFilter, filteredVocab };
}

/** The lesson "vocab" tab: search, review/PiP launchers and the vocabulary sections. */
export function BusinessChineseVocabView({
 lesson,
 vocabSearchQuery,
 onVocabSearchQueryChange,
 statusFilter,
 onStatusFilterChange,
 filteredVocab,
 reviewVocabulary,
 displayMode,
 visibleSections,
 translations,
 canonicalVocabularyTableIds,
 pip,
 onActiveViewChange,
}: {
 lesson: TextbookLesson;
 vocabSearchQuery: string;
 onVocabSearchQueryChange: (query: string) => void;
 statusFilter: VocabStatusFilter;
 onStatusFilterChange: (filter: VocabStatusFilter) => void;
 filteredVocab: TextbookLesson["vocab"];
 reviewVocabulary: HanziHomeLesson["vocab"];
 displayMode: LessonDisplayMode;
 visibleSections: TextbookLesson["sections"];
 translations: ReadonlyMap<string, string>;
 canonicalVocabularyTableIds: readonly string[];
 pip: BusinessChinesePipControls;
 onActiveViewChange: (value: string) => void;
}) {
 const t = useTranslations("BusinessChinese");
 const tStatus = useTranslations("Vocab.cards.status");
 const { isPipOpen, isInAppFloatingOpen, pipMode, handleTogglePip } = pip;
 const examples = new Map(
  reviewVocabulary.flatMap((word) => {
   const example = word.examples[0];
   return example && (example.source_ref === "Ngữ pháp" || example.source_ref === "Bài tập")
    ? [[word.id, example]]
    : [];
  }),
 );
 const vocabularyPreview = (
  <TextbookVocabularyPreview
   vocabulary={filteredVocab}
   displayMode={displayMode}
   examples={examples}
  />
 );

 return (
  <div data-textbook-document className="grid min-w-0 gap-3">
   {lesson.vocab.length > 0 ? (
    <VocabularyListToolbar
     totalCount={lesson.vocab.length}
     query={vocabSearchQuery}
     onQueryChange={onVocabSearchQueryChange}
     resultCount={filteredVocab.length}
     filters={
      <SegmentedControl<VocabStatusFilter>
       value={statusFilter}
       items={vocabStatusFilterSchema.options.map((key) => ({
        key,
        label: tStatus(key),
       }))}
       onChange={onStatusFilterChange}
       density="toolbar"
       aria-label={tStatus("filterAria")}
       className="sm:w-auto"
      />
     }
     actions={
      <>
       <Button
        type="button"
        size="toolbar"
        aria-label={t("vocabReview.startReview")}
        onClick={() => onActiveViewChange("review")}
       >
        <span className="sm:hidden">{t("vocabReview.startReviewCompact")}</span>
        <span className="hidden sm:inline">{t("vocabReview.startReview")}</span>
       </Button>
       <VocabularyPipActions
        dictationActive={(isPipOpen || isInAppFloatingOpen) && pipMode === "dictation"}
        reviewActive={(isPipOpen || isInAppFloatingOpen) && pipMode === "vocab"}
        onToggle={handleTogglePip}
       />
      </>
     }
    />
   ) : null}

   {filteredVocab.length === 0 && (vocabSearchQuery || statusFilter !== "all") ? (
    <VocabularyNoResults query={vocabSearchQuery} />
   ) : null}

   {filteredVocab.length > 0 && canonicalVocabularyTableIds.length === 0 ? vocabularyPreview : null}

   {visibleSections.map((section) => (
    <BusinessChineseSection
     key={section.id}
     section={section}
     displayMode={displayMode}
     translations={translations}
     canonicalVocabularyTableIds={canonicalVocabularyTableIds}
     vocabularyPreview={
      section.blocks.some((block) => block.id === canonicalVocabularyTableIds[0])
       ? vocabularyPreview
       : undefined
     }
    />
   ))}
  </div>
 );
}
