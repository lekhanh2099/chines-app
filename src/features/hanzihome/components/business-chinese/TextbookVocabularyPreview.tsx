"use client";

import { useTranslations } from "next-intl";
import { Tags } from "lucide-react";
import { Card } from "@/components/ui/layout/card";
import { LessonPreviewCard } from "@/features/hanzihome/components/lesson-overview/overview/LessonPreviewCard";
import { VocabPreviewRow } from "@/features/hanzihome/components/lesson-overview/overview/VocabPreviewRow";
import { VocabularyCardGrid } from "@/features/hanzihome/components/lesson-overview/overview/VocabularyCardList";
import type { LessonDisplayMode } from "@/features/hanzihome/components/lesson-overview/types";
import type { TextbookLesson } from "@/features/hanzihome/static-json/textbook-catalog";
import type { HanziHomeVocabItem } from "@/features/hanzihome/types";
import { VocabExamplePopover } from "@/features/hanzihome/components/vocab/VocabExamplePopover";
import {
 DeferredBlock,
 GlyphBudgetProvider,
 splitGlyphBudget,
 useGlyphBudget,
} from "@/features/reader/components/glyph-budget";
import { SpeakableBusinessChineseText } from "./BusinessChineseText";
import { VOCABULARY_PREVIEW_GLYPH_BUDGET } from "./business-chinese-glyph-budget";

/** Textbook vocabulary as shared vocabulary cards with the textbook's pronunciation-aware header. */
function TextbookVocabularyCards({
 vocabulary,
 displayMode,
 examples,
}: {
 vocabulary: TextbookLesson["vocab"];
 displayMode: LessonDisplayMode;
 examples?: ReadonlyMap<string, HanziHomeVocabItem["examples"][number]>;
}) {
 const t = useTranslations("BusinessChinese");
 const glyphBudgets = splitGlyphBudget(
  useGlyphBudget(),
  vocabulary.map((word) => word.hanzi),
 );

 return vocabulary.map((word, index) => {
  const example = examples?.get(word.id);
  return (
   <GlyphBudgetProvider key={word.id} value={glyphBudgets[index] ?? 0}>
    <DeferredBlock
     standIn={(observe) => (
      <Card ref={observe} variant="vocabulary" padding="sm" className="min-h-40 min-w-0">
       <span lang="zh-CN">{word.hanzi}</span>
       {displayMode.showPinyin ? ` ${word.pinyin}` : null}
       {displayMode.showMeaning ? ` ${word.hanviet} ${word.meaning}` : null}
      </Card>
     )}
    >
     <VocabPreviewRow
      hanzi={word.hanzi}
      pinyin={word.pinyin}
      hanviet={displayMode.showMeaning ? word.hanviet : ""}
      category={word.pos}
      meaning={displayMode.showMeaning ? word.meaning : ""}
      rawMeaning={word.meaning}
      rawHanviet={word.hanviet}
      place={word}
      header={
       <SpeakableBusinessChineseText
        pronunciationId={word.id}
        text={word.hanzi}
        sourcePinyin={word.pinyin}
        place={word}
        displayMode={displayMode}
        variant="body"
       />
      }
      footerAction={
       example ? (
        <VocabExamplePopover
         hanzi={word.hanzi}
         example={example}
         showTranslation={displayMode.showMeaning}
         label={t("content.examples")}
        />
       ) : null
      }
     />
    </DeferredBlock>
   </GlyphBudgetProvider>
  );
 });
}

export function TextbookVocabularyPreview({
 vocabulary,
 onOpenVocabulary,
 displayMode,
 examples,
}: {
 vocabulary: TextbookLesson["vocab"];
 onOpenVocabulary?: () => void;
 displayMode: LessonDisplayMode;
 examples?: ReadonlyMap<string, HanziHomeVocabItem["examples"][number]>;
}) {
 const t = useTranslations("BusinessChinese");
 const previewBudget = Math.min(useGlyphBudget(), VOCABULARY_PREVIEW_GLYPH_BUDGET);

 if (!onOpenVocabulary) {
  return (
   <VocabularyCardGrid>
    <TextbookVocabularyCards
     vocabulary={vocabulary}
     displayMode={displayMode}
     examples={examples}
    />
   </VocabularyCardGrid>
  );
 }

 return (
  <LessonPreviewCard
   icon={Tags}
   eyebrow={t("vocabularyPreview.eyebrow")}
   title={t("vocabularyPreview.title", { count: vocabulary.length })}
   actionLabel={t("vocabularyPreview.open")}
   onAction={onOpenVocabulary}
  >
   <div className="grid max-h-80 gap-2 overflow-y-auto pr-1 scrollbar-soft sm:grid-cols-2">
    <GlyphBudgetProvider value={previewBudget}>
     <TextbookVocabularyCards vocabulary={vocabulary} displayMode={displayMode} />
    </GlyphBudgetProvider>
   </div>
  </LessonPreviewCard>
 );
}
