"use client";

import { useTranslations } from "next-intl";
import { Tags } from "lucide-react";
import { Card } from "@/components/ui/layout/card";
import { Typography } from "@/components/ui/display/typography";
import {
 HanziText,
 TranslationText,
} from "@/features/hanzihome/components/lesson-overview/hanzi-typography";
import { LessonPreviewCard } from "@/features/hanzihome/components/lesson-overview/overview/LessonPreviewCard";
import { VocabStatusControl } from "@/features/hanzihome/components/lesson-overview/overview/VocabStatusControl";
import { VocabPreviewRow } from "@/features/hanzihome/components/lesson-overview/overview/VocabPreviewRow";
import { VocabularyCardGrid } from "@/features/hanzihome/components/lesson-overview/overview/VocabularyCardList";
import type { LessonDisplayMode } from "@/features/hanzihome/components/lesson-overview/types";
import type { TextbookLesson } from "@/features/hanzihome/static-json/textbook-catalog";
import type { HanziHomeVocabItem } from "@/features/hanzihome/types";
import { MandarinSpeakButton } from "@/features/hanzihome/listening/MandarinSpeakButton";
import { renderHighlightedVocabText } from "@/features/hanzihome/components/vocab-detail/renderHighlightedVocabText";
import { SpeakableBusinessChineseText } from "./BusinessChineseText";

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
 return vocabulary.map((word) => {
  const example = examples?.get(word.id);
  return (
   <VocabPreviewRow
    key={word.id}
    hanzi={word.hanzi}
    pinyin={word.pinyin}
    hanviet={displayMode.showMeaning ? word.hanviet : ""}
    category={word.pos}
    meaning={displayMode.showMeaning ? word.meaning : ""}
    rawMeaning={word.meaning}
    rawHanviet={word.hanviet}
    header={
     <SpeakableBusinessChineseText
      pronunciationId={word.id}
      text={word.hanzi}
      sourcePinyin={word.pinyin}
      displayMode={displayMode}
      variant="body"
     />
    }
   >
    {example ? (
     <Card variant="default" padding="sm" className="grid min-w-0 gap-1">
      <div className="flex items-center justify-between gap-2">
       <Typography variant="bodySmall" tone="muted">
        {example.source_ref}
       </Typography>
       <MandarinSpeakButton text={example.zh} />
      </div>
      <HanziText as="p" size="inherit" variant="body" leading="relaxed" wrapping="preWrap">
       {renderHighlightedVocabText(example.zh, word.hanzi)}
      </HanziText>
      {displayMode.showMeaning && example.vi ? (
       <TranslationText variant="body">{example.vi}</TranslationText>
      ) : null}
     </Card>
    ) : null}
    <VocabStatusControl progressId={word.id} hanzi={word.hanzi} />
   </VocabPreviewRow>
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
    <TextbookVocabularyCards vocabulary={vocabulary} displayMode={displayMode} />
   </div>
  </LessonPreviewCard>
 );
}
