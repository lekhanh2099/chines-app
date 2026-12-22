"use client";

import { useMemo, useState } from "react";
import { Layers } from "lucide-react";
import { useTranslations } from "next-intl";
import { Button } from "@/components/ui/actions/button";
import { matchesVocabularyQuery } from "@/features/hanzihome/components/lesson-overview/overview/vocabulary-search";
import {
 VocabularyListToolbar,
 VocabularyNoResults,
 VocabularyPipActions,
} from "@/features/hanzihome/components/lesson-overview/overview/VocabularyCardList";
import type { LessonDisplayMode } from "@/features/hanzihome/components/lesson-overview/types";
import type { TextbookLesson } from "@/features/hanzihome/static-json/textbook-catalog";
import type { HanziHomeLesson } from "@/features/hanzihome/types";
import {
 GlyphBudgetProvider,
 splitGlyphBudget,
 useGlyphBudget,
} from "@/features/reader/components/glyph-budget";
import { BusinessChineseSection } from "./BusinessChineseSection";
import { TextbookVocabularyPreview } from "./TextbookVocabularyPreview";
import { businessChineseSectionText } from "./business-chinese-glyph-budget";
import type { BusinessChinesePipControls } from "./useBusinessChinesePip";

/** Owns the vocab tab search query; it persists across tab switches within the lesson. */
export function useBusinessChineseVocabSearch(vocab: TextbookLesson["vocab"]) {
 const [vocabSearchQuery, setVocabSearchQuery] = useState("");
 const filteredVocab = useMemo(() => {
  return vocab.filter((word) =>
   matchesVocabularyQuery(vocabSearchQuery, [word.hanzi, word.pinyin, word.meaning, word.hanviet]),
  );
 }, [vocab, vocabSearchQuery]);
 return { vocabSearchQuery, setVocabSearchQuery, filteredVocab };
}

/** The lesson "vocab" tab: search, review/PiP launchers and the vocabulary sections. */
export function BusinessChineseVocabView({
 lesson,
 vocabSearchQuery,
 onVocabSearchQueryChange,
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
 const { isPipOpen, isInAppFloatingOpen, pipMode, handleTogglePip } = pip;
 const examples = new Map(
  reviewVocabulary.flatMap((word) => {
   const example = word.examples[0];
   return example && (example.source_ref === "Ngữ pháp" || example.source_ref === "Bài tập")
    ? [[word.id, example]]
    : [];
  }),
 );
 const glyphBudget = useGlyphBudget();
 const [, ...sectionBudgets] = splitGlyphBudget(glyphBudget, [
  filteredVocab.map((word) => word.hanzi).join(""),
  ...visibleSections.map((section) =>
   businessChineseSectionText(section, canonicalVocabularyTableIds),
  ),
 ]);
 const vocabularyPreview = (
  <GlyphBudgetProvider value={glyphBudget}>
   <TextbookVocabularyPreview
    vocabulary={filteredVocab}
    displayMode={displayMode}
    examples={examples}
   />
  </GlyphBudgetProvider>
 );

 return (
  <div data-textbook-document className="grid min-w-0 gap-3">
   {lesson.vocab.length > 0 ? (
    <VocabularyListToolbar
     totalCount={lesson.vocab.length}
     query={vocabSearchQuery}
     onQueryChange={onVocabSearchQueryChange}
     resultCount={filteredVocab.length}
     actions={
      <>
       <Button
        type="button"
        size="toolbar"
        className="gap-0 @xs/vocab:gap-1.5"
        aria-label={t("vocabReview.startReview")}
        onClick={() => onActiveViewChange("review")}
       >
        <Layers data-icon="inline-start" className="size-0 @xs/vocab:size-4" />
        <span className="@2xl/vocab:hidden">{t("vocabReview.startReviewCompact")}</span>
        <span className="hidden @2xl/vocab:inline">{t("vocabReview.startReview")}</span>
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

   {filteredVocab.length === 0 && vocabSearchQuery ? (
    <VocabularyNoResults query={vocabSearchQuery} />
   ) : null}

   {filteredVocab.length > 0 && canonicalVocabularyTableIds.length === 0 ? vocabularyPreview : null}

   {visibleSections.map((section, index) => (
    <GlyphBudgetProvider key={section.id} value={sectionBudgets[index] ?? 0}>
     <BusinessChineseSection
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
    </GlyphBudgetProvider>
   ))}
  </div>
 );
}
